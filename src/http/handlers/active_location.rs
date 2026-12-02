use laravel::prelude::*;

use crate::http::handlers::dashboard;
use crate::models::Location;

pub const ID: &str = "active_location_id";
pub const NAME: &str = "active_location_name";

pub async fn store(location: Location, session: Session) -> Redirect {
    session.put(ID, location.id);
    session.put(NAME, &location.name);

    redirect!(dashboard::show)
}
