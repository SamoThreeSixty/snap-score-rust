use laravel::model::{MorphTo, MorphType, model, morph};
use laravel::prelude::*;
use laravel::storage;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Location, Score};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum MediaCollection {
    LocationCover,
    ScoreProof,
}

#[morph]
pub enum MediaOwner {
    Location(Location),
    Score(Score),
}

#[model(table = "media")]
pub struct Media {
    pub id: i64,
    pub model_type: MorphType<MediaOwner>,
    pub model_id: i64,
    pub collection_name: MediaCollection,
    pub disk: String,
    pub path: String,
    pub original_name: Option<String>,
    pub mime_type: Option<String>,
    pub size: Option<i64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[morph_to]
    pub model: MorphTo<MediaOwner>,
}

impl Media {
    pub async fn url(&self) -> laravel::Result<String> {
        storage::disk(&self.disk)?.url(&self.path).await
    }
}
