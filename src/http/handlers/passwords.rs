use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::models::User;

#[laravel::input]
#[validate(authenticated, form = "update_password")]
pub struct UpdatePassword {
    current_password: Option<Password>,
    #[validate(required, password, confirmed)]
    password: Password,
}

pub async fn update(
    auth: Auth<User>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<UpdatePassword>,
) -> laravel::Result<Redirect> {
    if !confirms_password(&auth, &user, form.current_password.as_ref()).await? {
        invalid!(current_password => "The password is incorrect.");
    }

    auth.update_password(&form.password).await?;

    Ok(Redirect::back().with("status", "Password updated."))
}

/// Users who signed up with Google have no password to confirm, so they skip the check.
pub async fn confirms_password(auth: &Auth<User>, user: &User, given: Option<&Password>) -> laravel::Result<bool> {
    if !user.has_password() {
        return Ok(true);
    }

    match given {
        Some(password) => auth.check_password(password).await,
        None => Ok(false),
    }
}
