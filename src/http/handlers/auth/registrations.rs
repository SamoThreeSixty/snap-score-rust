use laravel::auth::{Auth, EmailVerification};
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::{ValidRequest, invalid};

use crate::http::handlers::dashboard;
use crate::models::User;
use crate::social::GoogleLogin;

#[laravel::input(fills = User)]
#[validate(anyone)]
pub struct Register {
    #[validate(required, max_length(255))]
    name: String,
    #[transform(uppercase)]
    #[validate(
        bail,
        required,
        regex(r"\A[A-Z0-9]{3}\z").message("Your arcade tag must be 3 letters or numbers."),
        unique(User::username),
        label = "arcade tag"
    )]
    username: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(255), unique(User::email))]
    email: String,
    #[validate(required, password, confirmed)]
    password: Password,
}

pub async fn create(google: Inject<GoogleLogin>) -> Page {
    inertia::render("Auth/Register", props! { google_login => google.available })
}

pub async fn store(
    auth: Auth<User>,
    verification: EmailVerification<User>,
    form: ValidRequest<Register>,
) -> laravel::Result<Redirect> {
    let (form, request) = form.into_parts();
    let key = format!("register:ip|{}", request.ip());

    if rate_limit::attempt(&key, Limit::per_minute(5)).await?.is_err() {
        invalid!(email => "Too many registration attempts. Please try again later.");
    }

    let user = create!(User { ..form }).await?;

    auth.login(&user).await?;
    verification.send_link(&user).await?;

    Ok(redirect!(dashboard::show))
}
