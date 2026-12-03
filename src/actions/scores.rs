use laravel::db;
use laravel::http::UploadedFile;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::str::Uuid;

use crate::actions::media;
use crate::models::{Machine, MediaCollection, Score, ScorePolicy, User};

pub async fn submit(
    machine: &Machine,
    user: &User,
    value: i64,
    proof: UploadedFile,
    client_uuid: Option<Uuid>,
) -> laravel::Result<Score> {
    db::transaction(async |_| {
        let score = create!(Score {
            machine: machine,
            user: user,
            score: value,
            validated: false,
            client_uuid: client_uuid,
        })
        .await?;

        media::replace(
            || score.media(),
            format!("scores/proofs/scores/{}", score.id),
            MediaCollection::ScoreProof,
            proof,
        )
        .await?;

        Ok(score)
    })
    .await
}

pub async fn approve(mut score: Score, admin: &User) -> laravel::Result<Score> {
    admin.authorize(ScorePolicy::approve, &score).await?;

    if score.validated {
        return Ok(score);
    }

    update!(score {
        validated: true,
        validated_by: admin.id,
        validated_at: laravel::now(),
    })
    .await?;

    Ok(score)
}
