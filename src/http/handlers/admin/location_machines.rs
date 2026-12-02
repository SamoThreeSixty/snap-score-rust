use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::{Rule, Rules, ValidatesRequest};

use crate::http::handlers::admin::{is_admin, locations};
use crate::models::{Location, LocationMachine, Machine};

#[laravel::input(fills = LocationMachine)]
pub struct LocationMachineForm {
    #[validate(required, exists(Location::id), label = "location")]
    location_id: i64,
    #[validate(required, exists(Machine::id), label = "machine")]
    machine_id: i64,
    #[validate(max_length(255))]
    label: Option<String>,
    #[validate(required)]
    is_active: bool,
    notes: Option<String>,
}

impl ValidatesRequest for LocationMachineForm {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        is_admin(request).await
    }

    async fn rules(&self, request: &Request, rules: Rules) -> laravel::Result<Rules> {
        let mut unique = Rule::unique(LocationMachine::label).filter(
            LocationMachine::location_id.eq(self.location_id) & LocationMachine::machine_id.eq(self.machine_id),
        );

        if request.route("location_machine").is_some() {
            let current: LocationMachine = request.model("location_machine").await?;
            unique = unique.ignore(current.id);
        }

        Ok(rules.field("label", [unique]))
    }
}

pub async fn store(Valid(form): Valid<LocationMachineForm>) -> laravel::Result<Redirect> {
    let mapping = create!(LocationMachine { ..form }).await?;

    Ok(redirect!(locations::show, mapping.location_id).with("status", "Machine registered to location dataset."))
}

pub async fn update(
    mut mapping: LocationMachine,
    Valid(form): Valid<LocationMachineForm>,
) -> laravel::Result<Redirect> {
    update!(mapping { ..form }).await?;

    Ok(redirect!(locations::show, mapping.location_id).with("status", "Location machine mapping updated."))
}

pub async fn destroy(mapping: LocationMachine) -> laravel::Result<Redirect> {
    let location_id = mapping.location_id;

    mapping.delete().await?;

    Ok(redirect!(locations::show, location_id).with("status", "Location machine mapping deleted."))
}
