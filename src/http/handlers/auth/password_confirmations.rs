use laravel::hash::Password;
use laravel::inertia::{self, Page};
use laravel::prelude::*;

use crate::http::handlers::dashboard;

#[laravel::input]
#[validate(authenticated)]
pub struct ConfirmPassword {
    #[validate(required, current_password)]
    #[allow(dead_code)]
    password: Password,
}

pub async fn create() -> Page {
    inertia::render("Auth/ConfirmPassword", ())
}

pub async fn store(session: Session, Valid(_): Valid<ConfirmPassword>) -> Redirect {
    session.put("auth.password_confirmed_at", laravel::now().timestamp().as_second());

    Redirect::intended(dashboard::show, ())
}
