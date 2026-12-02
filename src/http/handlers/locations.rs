use laravel::inertia::{self, Page, props};
use serde_json::json;

use crate::models::Location;

pub async fn index() -> laravel::Result<Page> {
    let mut locations = Vec::new();

    for location in Location::query()
        .with(Location::cover_image)
        .with_count(Location::registered_machines)
        .order_by(Location::name)
        .order_by(Location::id)
        .get()
        .await?
    {
        locations.push(json!({
            "id": location.id,
            "name": location.name,
            "address": location.address,
            "image_url": location.cover_url().await?,
            "machines_count": location.registered_machines.count(),
        }));
    }

    Ok(inertia::render("Locations/Select", props! { locations }))
}
