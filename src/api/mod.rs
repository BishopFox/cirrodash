use axum::Router;

pub mod analysis;

pub fn router() -> Router {
    Router::new().nest("/analysis", analysis::router::analysis_router())
}
