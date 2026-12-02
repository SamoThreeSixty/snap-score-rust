use std::collections::HashMap;

use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::http::handlers::admin::max_year;
use crate::models::{Location, LocationMachine, Machine, MachineManufacturer, Score};

const TABS: [&str; 4] = ["overview", "locations", "machines", "manufacturers"];

#[laravel::query]
pub struct PanelQuery {
    pub tab: Option<String>,
}

pub async fn show(Query(query): Query<PanelQuery>) -> laravel::Result<Page> {
    let tab = query
        .tab
        .as_deref()
        .filter(|tab| TABS.contains(tab))
        .unwrap_or("overview");

    render(tab).await
}

pub async fn render(tab: &str) -> laravel::Result<Page> {
    let mut locations = Location::query()
        .with((
            Location::cover_image,
            Location::registered_machines
                .query(|mappings| mappings.order_by(LocationMachine::id))
                .with(LocationMachine::machine),
        ))
        .order_by(Location::name)
        .order_by(Location::id)
        .get()
        .await?;

    let machines = Machine::query()
        .with(Machine::manufacturer)
        .order_by(Machine::name)
        .order_by(Machine::id)
        .get()
        .await?;

    let manufacturers = MachineManufacturer::query()
        .order_by(MachineManufacturer::name)
        .get()
        .await?;

    let metrics = json!({
        "locations": locations.len(),
        "machines": machines.len(),
        "manufacturers": manufacturers.len(),
        "active_mappings": LocationMachine::query()
            .filter(LocationMachine::is_active.eq(true))
            .count()
            .await?,
    });

    let popular: Vec<Value> = locations
        .iter()
        .map(|location| {
            let machine = most_mapped(&location.registered_machines);

            json!({
                "location_id": location.id,
                "location_name": location.name,
                "machine_name": machine.map(|machine| &machine.name),
                "game_title": machine.map(|machine| &machine.game_title),
            })
        })
        .collect();

    let mut location_cards = Vec::new();
    for location in locations.drain(..) {
        location_cards.push(json!({
            "id": location.id,
            "name": location.name,
            "description": location.description,
            "image_url": location.cover_url().await?,
            "machines_count": location.registered_machines.len(),
        }));
    }

    Ok(inertia::render(
        "Admin/Panel",
        props! {
            tab,
            locations => location_cards,
            machines,
            manufacturers,
            metrics,
            popular,
            recent_scores => recent_scores().await?,
            max_year => max_year(),
        },
    ))
}

fn most_mapped(mappings: &[LocationMachine]) -> Option<&Machine> {
    let mut counts: HashMap<i64, usize> = HashMap::new();
    for mapping in mappings {
        *counts.entry(mapping.machine_id).or_default() += 1;
    }

    // `max_by_key` keeps the last of equals, so reverse to favor the earliest mapping...
    mappings
        .iter()
        .rev()
        .max_by_key(|mapping| counts[&mapping.machine_id])
        .map(|mapping| &*mapping.machine)
}

async fn recent_scores() -> laravel::Result<Vec<Value>> {
    let scores = Score::query()
        .with((Score::user, Score::machine))
        .order_by(Score::created_at.desc())
        .order_by(Score::id.desc())
        .limit(10)
        .get()
        .await?;

    Ok(scores
        .iter()
        .map(|score| {
            json!({
                "id": score.id,
                "machine": score.machine.name,
                "username": score.user.username,
                "score": score.score,
                "submitted_at": score.created_at.format("%Y-%m-%d %H:%M").to_string(),
            })
        })
        .collect())
}
