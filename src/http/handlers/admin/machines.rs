use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::{Rule, Rules, ValidatesRequest};

use crate::actions::media;
use crate::http::handlers::admin::{is_admin, max_year, panel};
use crate::models::{LocationMachine, Machine, MachineManufacturer, Score};

#[laravel::input(fills = Machine)]
pub struct MachineForm {
    #[validate(required, max_length(255))]
    name: String,
    #[validate(required, max_length(255))]
    game_title: String,
    #[validate(required, exists(MachineManufacturer::id), label = "manufacturer")]
    machine_manufacturer_id: i64,
    #[validate(required, min_value(1900))]
    year_of_manufacture: i16,
    description: Option<String>,
    #[validate(url, max_length(2048), label = "image URL")]
    image_url: Option<String>,
}

impl ValidatesRequest for MachineForm {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        is_admin(request).await
    }

    async fn rules(&self, _request: &Request, rules: Rules) -> laravel::Result<Rules> {
        Ok(rules.field("year_of_manufacture", [Rule::max_value(max_year())]))
    }
}

pub async fn show(mut machine: Machine) -> laravel::Result<Page> {
    machine
        .load((
            Machine::manufacturer,
            Machine::location_records
                .query(|mappings| {
                    mappings
                        .order_by(LocationMachine::created_at.desc())
                        .order_by(LocationMachine::id.desc())
                })
                .with(LocationMachine::location),
        ))
        .await?;

    let manufacturers = MachineManufacturer::query()
        .order_by(MachineManufacturer::name)
        .get()
        .await?;

    Ok(inertia::render(
        "Admin/Machine",
        props! { machine, manufacturers, max_year => max_year() },
    ))
}

pub async fn store(Valid(form): Valid<MachineForm>) -> laravel::Result<Redirect> {
    let machine = create!(Machine { ..form }).await?;

    Ok(redirect!(show, &machine).with("status", "Arcade machine added."))
}

pub async fn update(mut machine: Machine, Valid(form): Valid<MachineForm>) -> laravel::Result<Redirect> {
    update!(machine { ..form }).await?;

    Ok(redirect!(show, &machine).with("status", "Arcade machine updated."))
}

pub async fn destroy(machine: Machine) -> laravel::Result<Redirect> {
    let proofs = media::for_scores(machine.scores().pluck(Score::id).await?).await?;

    machine.delete().await?;
    media::discard(proofs).await?;

    Ok(redirect!(panel::show)
        .with_query([("tab", "machines")])
        .with("status", "Arcade machine deleted."))
}
