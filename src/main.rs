use axum::Router;
use axum::body::Body;
use axum::extract::DefaultBodyLimit;
use axum::http::StatusCode;
use axum::middleware;
use axum::response::{IntoResponse, Response};
use clap::Parser;
use http_body_util::BodyExt;
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use tower_http::limit::RequestBodyLimitLayer;
use tower_http::{compression::CompressionLayer, trace::TraceLayer};
use tracing::{error, info, warn};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

mod api;
mod web;

#[derive(Parser)]
#[command(name = "cirro-dash")]
#[command(about = "A dashboard and analysis tool for Cirro")]
struct Cli {
    /// IP address to bind to
    #[arg(short, long, default_value_t = IpAddr::V4(Ipv4Addr::new(127, 0, 0, 1)), env = "CIRRO_DASH_IP")]
    ip: IpAddr,

    /// Port to listen on
    #[arg(short, long, default_value_t = 3000, env = "CIRRO_DASH_PORT")]
    port: u16,
}

/// Middleware that intercepts 4xx responses from extractor rejections and logs
/// the rejection reason so failures (e.g. JSON deserialization errors, body-size
/// limit hits) are visible in server logs.
async fn log_rejections(req: axum::extract::Request, next: middleware::Next) -> Response {
    let method = req.method().clone();
    let uri = req.uri().clone();

    let response = next.run(req).await;
    let status = response.status();

    if status.is_client_error() {
        // Buffer the body so we can log it and still return it to the client
        let (parts, body) = response.into_parts();
        match body.collect().await {
            Ok(collected) => {
                let bytes = collected.to_bytes();
                let body_text = String::from_utf8_lossy(&bytes);
                warn!(
                    status = %status,
                    method = %method,
                    uri = %uri,
                    body = %body_text,
                    "Client error response"
                );
                Response::from_parts(parts, Body::from(bytes))
            }
            Err(e) => {
                warn!(
                    status = %status,
                    method = %method,
                    uri = %uri,
                    error = %e,
                    "Client error response (failed to read body)"
                );
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Failed to read response body",
                )
                    .into_response()
            }
        }
    } else {
        response
    }
}

#[tokio::main]
async fn main() {
    let cli = Cli::parse();

    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "cirro_dash=info,tower_http=debug,axum::routing=trace".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    info!("Starting CirroDash server...");
    info!(version = env!("CARGO_PKG_VERSION"), "Application version");

    let api_router = api::router();
    let web_router = web::router();

    let app = Router::new()
        .nest("/api", api_router)
        .merge(web_router)
        .layer(middleware::from_fn(log_rejections))
        .layer(DefaultBodyLimit::disable())
        .layer(RequestBodyLimitLayer::new(50 * 1024 * 1024)) // 50 MB limit for API requests
        .layer(CompressionLayer::new())
        .layer(TraceLayer::new_for_http());

    let addr = SocketAddr::new(cli.ip, cli.port);
    info!("Binding server to {}", addr);
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .unwrap_or_else(|e| {
            error!("Failed to bind to {}: {}", addr, e);
            std::process::exit(1);
        });

    info!("🚀 CirroDash server started successfully!");
    info!("📊 Dashboard available at: http://{}", addr);
    info!("🔌 API endpoints available at: http://{}/api", addr);
    info!("Press Ctrl+C to stop the server");

    if let Err(e) = axum::serve(listener, app).await {
        error!("Server error: {}", e);
        std::process::exit(1);
    }
}
