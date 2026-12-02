use laravel::console::{Console, command};
use laravel::model::{create, update};

use crate::models::User;

const MIN_PASSWORD_LENGTH: usize = 8;

/// Create a new admin user or promote an existing user to admin.
#[command("user:admin")]
pub async fn create_admin_user(
    /// The admin email.
    email: Option<String>,
    /// The admin display name.
    #[arg(long)]
    name: Option<String>,
    /// The admin password.
    #[arg(long)]
    password: Option<String>,
    console: &mut Console,
) -> laravel::Result<u8> {
    let email = match email {
        Some(email) => email,
        None => console.ask("Admin email").required(true).await?,
    }
    .to_lowercase();

    if let Some(mut user) = User::first_where(User::email.eq(&email)).await? {
        update!(user { is_admin: true }).await?;
        console.success(format!("Promoted {email} to admin."));

        return Ok(0);
    }

    let name = match name {
        Some(name) => name,
        None => console.ask("Admin name").required(true).await?,
    };

    let password = match password {
        Some(password) if is_long_enough(&password) => password,
        given => {
            if given.is_some() {
                console.error("Password must be at least 8 characters.");
            }

            console
                .password("Admin password")
                .required(true)
                .validate(|password: &String| {
                    if is_long_enough(password) {
                        Ok(())
                    } else {
                        Err("Password must be at least 8 characters.")
                    }
                })
                .await?
        }
    };

    let Some(username) = available_username(&name, &email).await? else {
        console.error("Every arcade tag for that name is taken. Try another name.");

        return Ok(1);
    };

    create!(User {
        name: name,
        username: username,
        email: &email,
        password: password.as_str(),
        is_admin: true,
        email_verified_at: laravel::now(),
    })
    .await?;

    console.success(format!("Created admin user {email}."));

    Ok(0)
}

fn is_long_enough(password: &str) -> bool {
    password.chars().count() >= MIN_PASSWORD_LENGTH
}

async fn available_username(name: &str, email: &str) -> laravel::Result<Option<String>> {
    let base = [name, email.split('@').next().unwrap_or_default(), "ADM"]
        .into_iter()
        .map(tag_letters)
        .find(|letters| !letters.is_empty())
        .unwrap_or_default();

    let preferred = format!("{base:X<3}");
    let one_digit = (0..=9).map(|suffix| format!("{base:.2}{suffix}"));
    let two_digits = (0..=99).map(|suffix| format!("{base:.1}{suffix:02}"));

    for candidate in std::iter::once(preferred).chain(one_digit).chain(two_digits) {
        // A one-letter name can't fill three characters with a single digit...
        if candidate.len() == 3 && User::first_where(User::username.eq(&candidate)).await?.is_none() {
            return Ok(Some(candidate));
        }
    }

    Ok(None)
}

fn tag_letters(text: &str) -> String {
    text.chars()
        .filter(char::is_ascii_alphanumeric)
        .take(3)
        .collect::<String>()
        .to_uppercase()
}
