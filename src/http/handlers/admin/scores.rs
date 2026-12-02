use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::json;

use crate::models::{LocationMachine, Machine, Score};

pub async fn index() -> laravel::Result<Page> {
    let mut scores = Vec::new();

    for score in Score::query()
        .filter(Score::pending_validation())
        .with((
            Score::user,
            Score::proof_image,
            Score::machine.with(
                Machine::location_records
                    .query(|mappings| mappings.order_by(LocationMachine::id))
                    .with(LocationMachine::location),
            ),
        ))
        .order_by(Score::created_at.desc())
        .order_by(Score::id.desc())
        .get()
        .await?
    {
        let location = score
            .machine
            .location_records
            .first()
            .map(|mapping| mapping.location.name.clone());

        scores.push(json!({
            "id": score.id,
            "username": score.user.username,
            "location": location,
            "machine": score.machine.name,
            "score": score.score,
            "proof_url": score.proof_url().await?,
            "submitted_at": score.created_at.format("%Y-%m-%d %H:%M").to_string(),
        }));
    }

    Ok(inertia::render("Admin/Scores", props! { scores }))
}
