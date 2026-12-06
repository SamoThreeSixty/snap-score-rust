use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::str::Uuid;
use serde_json::{Value, json};

use crate::actions;
use crate::http::handlers::active_location;
use crate::models::{Machine, Score, User};

#[laravel::query]
pub struct ScoreFilters {
    pub machine: Option<i64>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct SubmitScore {
    #[validate(required, exists(Machine::id), label = "machine")]
    machine_id: i64,
    #[validate(required, min_value(0), max_value(999_999_999))]
    score: i64,
    #[validate(required, image, max_kilobytes(5120))]
    proof_image: UploadedFile,
    client_uuid: Option<Uuid>,
}

pub async fn index(session: Session, Query(filters): Query<ScoreFilters>) -> laravel::Result<Page> {
    let location_id: i64 = session.get(active_location::ID).or_abort(404)?;

    let machines = Machine::query()
        .filter(Machine::at_location(location_id))
        .order_by(Machine::name)
        .order_by(Machine::id)
        .get()
        .await?;

    let machine_id = machines
        .iter()
        .find(|machine| Some(machine.id) == filters.machine)
        .or(machines.first())
        .map(|machine| machine.id);

    let leaderboard = match machine_id {
        Some(id) => leaderboard(id).await?,
        None => Vec::new(),
    };

    let machines: Vec<Value> = machines
        .iter()
        .map(|machine| {
            json!({
                "id": machine.id,
                "name": machine.name,
                "game_title": machine.game_title,
                "image_url": machine.image_url,
            })
        })
        .collect();

    Ok(inertia::render(
        "Scores/Index",
        props! { machines, machine_id, leaderboard },
    ))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    session: Session,
    Valid(form): Valid<SubmitScore>,
) -> laravel::Result<Redirect> {
    // A queued upload can be retried after the first attempt reached the server but its response
    // didn't reach the browser. Treat the retry as a success rather than store the score twice.
    if let Some(uuid) = form.client_uuid
        && Score::submitted_by(&user, uuid).exists().await?
    {
        return Ok(submitted(form.machine_id));
    }

    let location_id: i64 = session.get(active_location::ID).or_abort(404)?;

    let machine = Machine::query()
        .filter(Machine::id.eq(form.machine_id))
        .filter(Machine::at_location(location_id))
        .first_or_fail()
        .await?;

    actions::scores::submit(&machine, &user, form.score, form.proof_image, form.client_uuid).await?;

    Ok(submitted(machine.id))
}

fn submitted(machine_id: i64) -> Redirect {
    redirect!(index)
        .with_query([("machine", machine_id)])
        .with("status", "Score submitted and awaiting admin validation.")
}

async fn leaderboard(machine_id: i64) -> laravel::Result<Vec<Value>> {
    let mut rows = Vec::new();

    for score in Score::query()
        .filter(Score::machine_id.eq(machine_id))
        .with((Score::user, Score::proof_image))
        .scope(Score::top_scores)
        .get()
        .await?
    {
        rows.push(json!({
            "id": score.id,
            "username": score.user.username,
            "score": score.score,
            "validated": score.validated,
            "proof_url": score.proof_url().await?,
            "submitted_at": score.created_at.format("%Y-%m-%d %H:%M").to_string(),
        }));
    }

    Ok(rows)
}
