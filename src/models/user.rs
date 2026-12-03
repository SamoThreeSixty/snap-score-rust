use laravel::auth::social::Provider;
use laravel::auth::{Authenticatable, MustVerifyEmail, RememberToken};
use laravel::hash::PasswordHash;
use laravel::mail::Address;
use laravel::model::{Faker, HasMany, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::Score;

#[model]
#[derive(Authenticatable, MustVerifyEmail)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub username: String,
    pub email: String,
    #[default]
    pub is_admin: bool,
    pub email_verified_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: Option<PasswordHash>,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    pub provider: Option<Provider>,
    pub provider_id: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub scores: HasMany<Score>,
    #[has_many(foreign_key = "validated_by")]
    pub validated_scores: HasMany<Score>,
}

impl User {
    /// Picks a free 3-character arcade tag from the person's name, falling back to their email.
    pub async fn available_username(name: &str, email: &str) -> laravel::Result<Option<String>> {
        let base = [name, email.split('@').next().unwrap_or_default(), "PLR"]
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

    pub fn has_password(&self) -> bool {
        self.password.is_some()
    }
}

fn tag_letters(text: &str) -> String {
    text.chars()
        .filter(char::is_ascii_alphanumeric)
        .take(3)
        .collect::<String>()
        .to_uppercase()
}

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            name: fake.name(),
            username: fake.unique().alphanumeric(3).to_uppercase(),
            email: fake.unique().email(),
            is_admin: false,
            email_verified_at: laravel::now(),
            password: "password",
        })
    }

    pub fn admin(self) -> Self {
        self.state(|user, _| user.is_admin(true))
    }

    pub fn google(self) -> Self {
        self.state(|user, fake| {
            user.password(None::<PasswordHash>)
                .provider(Provider::GOOGLE)
                .provider_id(fake.unique().alphanumeric(21))
        })
    }

    pub fn unverified(self) -> Self {
        self.state(|user, _| user.email_verified_at(None::<Timestamp>))
    }
}
