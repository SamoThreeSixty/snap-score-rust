pub mod location_machines;
pub mod locations;
pub mod machines;
pub mod manufacturers;
pub mod panel;
pub mod score_approvals;
pub mod scores;

use laravel::prelude::*;

use crate::models::User;

async fn is_admin(request: &Request) -> laravel::Result<bool> {
    Ok(request.user::<User>().await?.is_some_and(|user| user.is_admin))
}

fn max_year() -> i16 {
    laravel::now().year() + 1
}
