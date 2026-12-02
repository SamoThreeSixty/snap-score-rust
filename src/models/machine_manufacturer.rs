use laravel::model::{Faker, HasMany, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::Machine;

#[model]
pub struct MachineManufacturer {
    pub id: i64,
    pub name: String,
    pub active_year_start: i16,
    pub active_year_end: Option<i16>,
    pub description: Option<String>,
    pub website_url: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub machines: HasMany<Machine>,
}

#[factory(MachineManufacturer)]
pub struct MachineManufacturerFactory;

impl MachineManufacturerFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<MachineManufacturer> {
        create!(MachineManufacturer {
            name: fake.unique().company(),
            active_year_start: fake.number(1970..=2010),
            description: fake.sentence(),
            website_url: fake.url(),
        })
    }
}
