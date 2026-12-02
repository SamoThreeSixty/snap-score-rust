use laravel::prelude::*;

use crate::http::handlers::{auth, dashboard};

pub async fn show(request: Request) -> laravel::Result<Redirect> {
    if request.authenticated().await? {
        return Ok(redirect!(dashboard::show));
    }

    Ok(redirect!(auth::sessions::create))
}
