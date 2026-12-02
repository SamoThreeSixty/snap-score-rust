use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::ValidatesRequest;
use serde_json::{Value, json};

use crate::actions::media;
use crate::http::handlers::admin::{is_admin, panel};
use crate::models::{Location, LocationMachine, Machine, Media, MediaCollection};

#[laravel::input(fills = Location)]
pub struct LocationForm {
    #[validate(required, max_length(255))]
    name: String,
    description: Option<String>,
    #[validate(required, max_length(255))]
    address: String,
    #[validate(max_length(255))]
    city: Option<String>,
    #[validate(max_length(255))]
    country: Option<String>,
    notes: Option<String>,
    #[fill(skip)]
    #[validate(image, max_kilobytes(5120))]
    image: Option<UploadedFile>,
    #[fill(skip)]
    #[serde(default)]
    remove_image: bool,
}

impl ValidatesRequest for LocationForm {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        is_admin(request).await
    }
}

pub async fn show(mut location: Location) -> laravel::Result<Page> {
    location
        .load((
            Location::cover_image,
            Location::registered_machines
                .query(|mappings| {
                    mappings
                        .order_by(LocationMachine::created_at.desc())
                        .order_by(LocationMachine::id.desc())
                })
                .with(LocationMachine::machine.with(Machine::manufacturer)),
        ))
        .await?;

    let image_url = location.cover_url().await?;
    let all_machines: Vec<Value> = Machine::query()
        .order_by(Machine::name)
        .order_by(Machine::id)
        .get()
        .await?
        .iter()
        .map(|machine| {
            json!({
                "id": machine.id,
                "name": machine.name,
                "game_title": machine.game_title,
            })
        })
        .collect();

    Ok(inertia::render(
        "Admin/Location",
        props! {
            location => location.without_relations(),
            image_url,
            mappings => &*location.registered_machines,
            all_machines,
        },
    ))
}

pub async fn store(Valid(form): Valid<LocationForm>) -> laravel::Result<Redirect> {
    let location = create!(Location { ..&form }).await?;

    if let Some(image) = form.image {
        replace_cover(&location, image).await?;
    }

    Ok(redirect!(panel::show)
        .with_query([("tab", "locations")])
        .with("status", "Location added."))
}

pub async fn update(mut location: Location, Valid(form): Valid<LocationForm>) -> laravel::Result<Redirect> {
    update!(location { ..&form }).await?;

    if form.remove_image {
        let covers = location
            .media()
            .filter(Media::collection_name.eq(MediaCollection::LocationCover))
            .get()
            .await?;

        media::discard(covers).await?;
        update!(location { image_url: None }).await?;
    }

    if let Some(image) = form.image {
        replace_cover(&location, image).await?;
    }

    Ok(redirect!(show, &location).with("status", "Location updated."))
}

pub async fn destroy(location: Location) -> laravel::Result<Redirect> {
    let covers = location.media().get().await?;

    location.delete().await?;
    media::discard(covers).await?;

    Ok(redirect!(panel::show)
        .with_query([("tab", "locations")])
        .with("status", "Location deleted."))
}

async fn replace_cover(location: &Location, image: UploadedFile) -> laravel::Result<Media> {
    media::replace(
        || location.media(),
        format!("locations/covers/locations/{}", location.id),
        MediaCollection::LocationCover,
        image,
    )
    .await
}
