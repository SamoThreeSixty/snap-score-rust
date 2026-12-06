use laravel::auth::Auth;
use laravel::auth::social::{self, Provider};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::http::handlers::auth::sessions;
use crate::http::handlers::dashboard;
use crate::models::User;

pub async fn redirect(Params(provider): Params<Provider>) -> laravel::Result<Redirect> {
    social::redirect(provider)
}

pub async fn callback(Params(provider): Params<Provider>, auth: Auth<User>) -> laravel::Result<Redirect> {
    let profile = match social::user(provider).await {
        Ok(profile) => profile,
        Err(social::Error::Denied) => return Ok(redirect!(sessions::create)),
        Err(error) => return Err(error.into()),
    };

    let user = match find_or_create_user(&profile).await? {
        Ok(user) => user,
        Err(message) => return Ok(redirect!(sessions::create).with("error_status", message)),
    };

    auth.login(&user).remember(true).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}

async fn find_or_create_user(profile: &social::User) -> laravel::Result<Result<User, &'static str>> {
    let linked = User::first_where(User::provider.eq(&profile.provider) & User::provider_id.eq(&profile.id)).await?;

    if let Some(user) = linked {
        return Ok(Ok(user));
    }

    let Some(email) = profile.verified_email() else {
        return Ok(Err("We couldn't confirm your email address with Google."));
    };
    let email = email.to_lowercase();

    if let Some(mut user) = User::first_where(User::email.eq(&email)).await? {
        // An unverified address on an account another Google login owns proves nothing: its owner
        // can type any address into their profile, and merging would hand them this person's account.
        if user.email_verified_at.is_none() && user.provider.is_some() {
            return Ok(Err(
                "That email address is waiting to be confirmed on another account, so it can't sign in with Google.",
            ));
        }

        // Someone may have registered this address without owning it, so their password can't survive the link.
        if user.email_verified_at.is_none() {
            update!(user {
                password: None,
                email_verified_at: laravel::now()
            })
            .await?;
        }

        if user.provider.is_none() {
            update!(user {
                provider: &profile.provider,
                provider_id: &profile.id
            })
            .await?;
        }

        return Ok(Ok(user));
    }

    let name = profile.name.as_deref().unwrap_or(&email);

    let Some(username) = User::available_username(name, &email).await? else {
        return Ok(Err(
            "Every arcade tag for your name is taken. Please register with a password instead.",
        ));
    };

    let user = create!(User {
        name: name,
        username: username,
        email: &email,
        email_verified_at: laravel::now(),
        provider: &profile.provider,
        provider_id: &profile.id,
    })
    .await?;

    Ok(Ok(user))
}
