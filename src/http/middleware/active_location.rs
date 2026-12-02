use laravel::http::{Next, middleware};
use laravel::prelude::*;

use crate::http::handlers::{active_location, locations};
use crate::models::Location;

#[middleware]
pub async fn ensure_location_selected(session: Session, request: Request, next: Next) -> laravel::Result<Response> {
    if let Some(id) = session.get::<i64>(active_location::ID)
        && Location::find(id).await?.is_some()
    {
        return Ok(next.run(request).await);
    }

    session.forget(active_location::ID);
    session.forget(active_location::NAME);

    Ok(redirect!(locations::index).into_response())
}
