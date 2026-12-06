use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::{ValidRequest, invalid};

use crate::http::handlers::dashboard;
use crate::models::User;
use crate::social::GoogleLogin;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
    #[serde(default)]
    remember: bool,
}

#[laravel::auth::page(login)]
pub async fn create(google: Inject<GoogleLogin>) -> Page {
    inertia::render("Auth/Login", props! { google_login => google.available })
}

pub async fn store(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let ip = login.request().ip();
    let limits = [
        (format!("login:{}|{ip}", login.email), Limit::per_minute(5)),
        (format!("login:ip|{ip}"), Limit::per_minute(10)),
    ];

    for (key, limit) in &limits {
        if let Err(throttled) = rate_limit::check(key, *limit).await? {
            let seconds = throttled.retry_after().as_secs().max(1);

            invalid!(email => format!("Too many login attempts. Please try again in {seconds} seconds."));
        }
    }

    let Some(user) = auth.validate(&login.email, &login.password).await? else {
        for (key, limit) in &limits {
            rate_limit::hit(key, *limit).await?;
        }

        invalid!(email => "These credentials do not match our records.");
    };

    for (key, _) in &limits {
        rate_limit::clear(key).await?;
    }

    auth.login(&user).remember(login.remember).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}

pub async fn destroy(auth: Auth<User>) -> laravel::Result<Redirect> {
    auth.logout().await?;

    Ok(Redirect::to("/"))
}
