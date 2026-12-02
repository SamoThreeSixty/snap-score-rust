use laravel::config::Section;

use crate::models::MediaCollection;

#[derive(Debug, Clone, Section)]
pub struct MediaDisks {
    /// The disk for location covers. It must be able to make public URLs.
    #[env("MEDIA_LOCATION_DISK", default = "public")]
    pub location_cover: String,

    /// The disk for score proofs. It must be able to make public URLs.
    #[env("MEDIA_SCORE_PROOF_DISK", default = "public")]
    pub score_proof: String,
}

impl MediaDisks {
    pub fn disk(&self, collection: MediaCollection) -> &str {
        match collection {
            MediaCollection::LocationCover => &self.location_cover,
            MediaCollection::ScoreProof => &self.score_proof,
        }
    }
}
