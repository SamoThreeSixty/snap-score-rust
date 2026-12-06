use laravel::auth::{Auth, EmailVerification};
use laravel::hash::Password;
use laravel::inertia::{self, Page};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;

use crate::actions::media;
use crate::http::handlers::passwords;
use crate::models::{Score, User};

#[laravel::input(fills = User)]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length(255))]
    name: String,
    #[transform(uppercase)]
    #[validate(
        bail,
        required,
        regex(r"\A[A-Z0-9]{3}\z").message("Your arcade tag must be 3 letters or numbers."),
        unique(User::username, ignore = user),
        label = "arcade tag"
    )]
    username: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(255), unique(User::email, ignore = user))]
    email: String,
}

#[laravel::input]
#[validate(authenticated, form = "delete_user")]
pub struct DeleteAccount {
    password: Option<Password>,
}

pub async fn show() -> Page {
    inertia::render("Profile", ())
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    verification: EmailVerification<User>,
    Valid(form): Valid<UpdateProfile>,
) -> laravel::Result<Redirect> {
    let email_changed = form.email != user.email;
    let mut changes = user.update().fill(form);

    if email_changed {
        changes = changes.email_verified_at(None::<Timestamp>);
    }

    changes.await?;

    if email_changed {
        verification.send_link(&user).await?;
    }

    Ok(Redirect::back().with("status", "Profile saved."))
}

pub async fn destroy(
    auth: Auth<User>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<DeleteAccount>,
) -> laravel::Result<Redirect> {
    if !passwords::confirms_password(&auth, &user, form.password.as_ref()).await? {
        invalid!(password => "The password is incorrect.");
    }

    let proofs = media::for_scores(user.scores().pluck(Score::id).await?).await?;

    auth.logout().await?;
    user.delete().await?;
    media::discard(proofs).await?;

    Ok(Redirect::to("/"))
}
