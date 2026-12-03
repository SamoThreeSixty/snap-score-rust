use laravel::auth::{Access, policy};
use laravel::db::{Builder, Condition};
use laravel::model::{BelongsTo, Faker, IntoCreate, MorphMany, MorphOne, create, factory, model};
use laravel::str::Uuid;
use laravel::time::Timestamp;

use crate::models::{Machine, Media, MediaCollection, User};

#[model]
pub struct Score {
    pub id: i64,
    pub user_id: i64,
    pub machine_id: i64,
    pub score: i64,
    #[default]
    pub validated: bool,
    pub validated_by: Option<i64>,
    pub validated_at: Option<Timestamp>,
    pub client_uuid: Option<Uuid>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[belongs_to]
    pub machine: BelongsTo<Machine>,
    #[belongs_to(foreign_key = "validated_by")]
    pub validator: BelongsTo<Option<User>>,
    #[morph_many(Media::model)]
    pub media: MorphMany<Media>,
    #[morph_one(
        Media::model,
        latest_of_many,
        filter = Media::collection_name.eq(MediaCollection::ScoreProof)
    )]
    pub proof_image: MorphOne<Option<Media>>,
}

impl Score {
    pub fn pending_validation() -> Condition {
        Score::validated.eq(false)
    }

    pub fn submitted_by(user: &User, client_uuid: Uuid) -> Builder<Score> {
        Score::query()
            .filter(Score::user_id.eq(user.id))
            .filter(Score::client_uuid.eq(client_uuid))
    }

    pub fn top_scores(query: Builder<Score>) -> Builder<Score> {
        query
            .order_by(Score::score.desc())
            .order_by(Score::created_at)
            .order_by(Score::id)
    }

    /// The uploaded proof's URL. Needs `proof_image` loaded.
    pub async fn proof_url(&self) -> laravel::Result<Option<String>> {
        match self.proof_image.as_ref() {
            Some(proof) => Ok(Some(proof.url().await?)),
            None => Ok(None),
        }
    }
}

pub struct ScorePolicy;

#[policy]
impl ScorePolicy {
    pub fn approve(user: &User, _score: &Score) -> Access {
        if user.is_admin {
            Access::allow()
        } else {
            Access::deny("Only admin users can approve scores.")
        }
    }
}

#[factory(Score)]
pub struct ScoreFactory;

impl ScoreFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Score> {
        create!(Score {
            user: User::factory(),
            machine: Machine::factory(),
            score: fake.number(1_000..=999_999),
            validated: false,
        })
    }

    pub fn validated_by(self, validator: &User) -> Self {
        let validator_id = validator.id;

        self.state(move |score, _| {
            score
                .validated(true)
                .validated_by(validator_id)
                .validated_at(laravel::now())
        })
    }
}
