use laravel::model::{Faker, HasMany, IntoCreate, MorphMany, MorphOne, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{LocationMachine, Media, MediaCollection};

#[model]
pub struct Location {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
    pub image_url: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub country: Option<String>,
    pub notes: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub registered_machines: HasMany<LocationMachine>,
    #[morph_many(Media::model)]
    pub media: MorphMany<Media>,
    #[morph_one(
        Media::model,
        latest_of_many,
        filter = Media::collection_name.eq(MediaCollection::LocationCover)
    )]
    pub cover_image: MorphOne<Option<Media>>,
}

impl Location {
    /// The uploaded cover's URL, or else the location's own `image_url`. Needs `cover_image` loaded.
    pub async fn cover_url(&self) -> laravel::Result<Option<String>> {
        match self.cover_image.as_ref() {
            Some(cover) => Ok(Some(cover.url().await?)),
            None => Ok(self.image_url.clone()),
        }
    }
}

#[factory(Location)]
pub struct LocationFactory;

impl LocationFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Location> {
        create!(Location {
            name: format!("{} Arcade", fake.company()),
            address: fake.street_address(),
            image_url: fake.url(),
        })
    }
}
