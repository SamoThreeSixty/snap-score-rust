use laravel::console::{Console, command};
use laravel::model::update;

use crate::models::User;

/// Force reset a user's password, bypassing the app's form checks.
#[command("user:reset-password")]
pub async fn reset_user_password(
    /// The user's email.
    email: String,
    /// The new password. Prompts for it if omitted.
    password: Option<String>,
    console: &mut Console,
) -> laravel::Result<u8> {
    let email = email.to_lowercase();

    let Some(mut user) = User::first_where(User::email.eq(&email)).await? else {
        console.error(format!("User {email} was not found."));

        return Ok(1);
    };

    let password = match password {
        Some(password) => password,
        None => console.password("New password").required(true).await?,
    };

    update!(user {
        password: password.as_str()
    })
    .await?;

    console.success(format!("Password reset for {email}."));

    Ok(0)
}
