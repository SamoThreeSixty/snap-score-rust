use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::{Rule, Rules, ValidatesRequest};

use crate::http::handlers::admin::{is_admin, max_year, panel};
use crate::models::{Machine, MachineManufacturer};

#[laravel::input(fills = MachineManufacturer)]
pub struct ManufacturerForm {
    #[validate(required, max_length(255))]
    name: String,
    #[validate(required, min_value(1900))]
    active_year_start: i16,
    #[validate(min_value(1900), gte(active_year_start))]
    active_year_end: Option<i16>,
    description: Option<String>,
    #[validate(url, max_length(2048), label = "website URL")]
    website_url: Option<String>,
}

impl ValidatesRequest for ManufacturerForm {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        is_admin(request).await
    }

    async fn rules(&self, request: &Request, rules: Rules) -> laravel::Result<Rules> {
        let mut unique = Rule::unique(MachineManufacturer::name);

        if request.route("machine_manufacturer").is_some() {
            let current: MachineManufacturer = request.model("machine_manufacturer").await?;
            unique = unique.ignore(current.id);
        }

        Ok(rules
            .field("name", [unique])
            .field("active_year_start", [Rule::max_value(max_year())])
            .field("active_year_end", [Rule::max_value(max_year())]))
    }
}

pub async fn index() -> laravel::Result<Page> {
    panel::render("manufacturers").await
}

pub async fn show(mut manufacturer: MachineManufacturer) -> laravel::Result<Page> {
    manufacturer
        .load(MachineManufacturer::machines.query(|machines| machines.order_by(Machine::name)))
        .await?;

    Ok(inertia::render(
        "Admin/Manufacturer",
        props! { manufacturer, max_year => max_year() },
    ))
}

pub async fn store(Valid(form): Valid<ManufacturerForm>) -> laravel::Result<Redirect> {
    let manufacturer = create!(MachineManufacturer { ..form }).await?;

    Ok(redirect!(show, &manufacturer).with("status", "Machine manufacturer added."))
}

pub async fn update(
    mut manufacturer: MachineManufacturer,
    Valid(form): Valid<ManufacturerForm>,
) -> laravel::Result<Redirect> {
    update!(manufacturer { ..form }).await?;

    Ok(redirect!(show, &manufacturer).with("status", "Machine manufacturer updated."))
}

pub async fn destroy(manufacturer: MachineManufacturer) -> laravel::Result<Redirect> {
    if manufacturer.machines().exists().await? {
        return Ok(redirect!(show, &manufacturer).with(
            "error_status",
            "Manufacturer cannot be deleted while machines are linked.",
        ));
    }

    manufacturer.delete().await?;

    Ok(redirect!(index).with("status", "Machine manufacturer deleted."))
}
