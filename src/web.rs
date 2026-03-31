use axum::{
    Router,
    body::Body,
    http::{Response, StatusCode, Uri, header},
    response::IntoResponse,
    routing::get,
};
use mime_guess::MimeGuess;
use tracing::{debug, info, warn};

pub fn router() -> Router {
    Router::new()
        .route("/", get(serve_root))
        .route("/{*path}", get(serve))
}

// Serve index.html for root path
async fn serve_root() -> impl IntoResponse {
    debug!("Serving root path with index.html");
    match try_file("index.html").await {
        Ok(resp) => resp,
        Err(_) => {
            warn!("index.html not found for root path");
            (StatusCode::INTERNAL_SERVER_ERROR, "Missing index.html").into_response()
        }
    }
}

async fn serve(uri: Uri) -> impl IntoResponse {
    let path = uri.path().trim_start_matches('/').to_string();
    debug!("Serving path: '{}'", path);

    // 1) Try to serve the exact file first
    if let Ok(resp) = try_file(&path).await {
        info!("Served static file: {}", path);
        return resp;
    }

    // 2) If it looks like a file request (has extension), return 404
    if path.contains('.') {
        warn!("File not found: {}", path);
        return (StatusCode::NOT_FOUND, "File not found").into_response();
    }

    // 3) SPA fallback - serve index.html for any non-file routes
    info!("SPA fallback for path '{}' -> serving index.html", path);
    match try_file("index.html").await {
        Ok(resp) => resp,
        Err(_) => {
            warn!("index.html not found for SPA fallback");
            (StatusCode::INTERNAL_SERVER_ERROR, "Missing index.html").into_response()
        }
    }
}

async fn try_file(path: &str) -> Result<Response<Body>, ()> {
    let bytes = load_bytes(path).await.ok_or(())?;

    let mime = MimeGuess::from_path(path).first_or_octet_stream();
    let mut resp = Response::new(Body::from(bytes));
    *resp.status_mut() = StatusCode::OK;

    // Content-Type
    resp.headers_mut().insert(
        header::CONTENT_TYPE,
        header::HeaderValue::from_str(mime.as_ref()).map_err(|_| ())?,
    );

    // Cache-Control
    resp.headers_mut()
        .insert(header::CACHE_CONTROL, cache_control_for(path));

    // (Optional) prevent MIME sniffing (nice default)
    resp.headers_mut().insert(
        header::X_CONTENT_TYPE_OPTIONS,
        header::HeaderValue::from_static("nosniff"),
    );

    Ok(resp)
}

fn cache_control_for(path: &str) -> header::HeaderValue {
    let is_index = path == "index.html";

    if cfg!(debug_assertions) {
        // DEV: never cache to avoid stale assets during local iteration
        if is_index {
            header::HeaderValue::from_static("no-cache")
        } else {
            header::HeaderValue::from_static("no-store")
        }
    } else {
        // RELEASE: cache static assets hard; keep index fresh
        if is_index {
            header::HeaderValue::from_static("no-cache")
        } else {
            header::HeaderValue::from_static("public, max-age=31536000, immutable")
        }
    }
}

async fn load_bytes(path: &str) -> Option<Vec<u8>> {
    debug!("Loading asset: {}", path);
    embedded::get(path)
}

mod embedded {
    use rust_embed::RustEmbed;

    #[derive(RustEmbed)]
    #[folder = "web/dist/"]
    struct Assets;

    pub fn get(path: &str) -> Option<Vec<u8>> {
        Assets::get(path).map(|f| f.data.to_vec())
    }
}
