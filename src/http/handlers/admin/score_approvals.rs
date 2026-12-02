use laravel::prelude::*;

use crate::actions;
use crate::http::handlers::admin::scores;
use crate::models::{Score, User};

pub async fn store(score: Score, Authenticated(admin): Authenticated<User>) -> laravel::Result<Redirect> {
    actions::scores::approve(score, &admin).await?;

    Ok(redirect!(scores::index).with("status", "Score approved."))
}
