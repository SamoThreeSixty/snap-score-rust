use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::active_location;
use crate::models::User;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user = request.user::<User>().await?.map(|user| {
            json!({
                "name": user.name,
                "username": user.username,
                "email": user.email,
                "is_admin": user.is_admin,
                "has_password": user.has_password(),
            })
        });
        let session = request.session().ok();

        Ok(props! {
            name => laravel::config().app.name.clone(),
            auth => json!({ "user": user }),
            active_location => session.and_then(|session| session.get::<String>(active_location::NAME)),
            status => session.and_then(|session| session.get::<String>("status")),
            error_status => session.and_then(|session| session.get::<String>("error_status")),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
