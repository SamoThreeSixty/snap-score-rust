use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Location, Machine};

#[model]
pub struct LocationMachine {
    pub id: i64,
    pub location_id: i64,
    pub machine_id: i64,
    pub label: Option<String>,
    #[default]
    pub is_active: bool,
    pub notes: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub location: BelongsTo<Location>,
    #[belongs_to]
    pub machine: BelongsTo<Machine>,
}

#[factory(LocationMachine)]
pub struct LocationMachineFactory;

impl LocationMachineFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<LocationMachine> {
        create!(LocationMachine {
            location: Location::factory(),
            machine: Machine::factory(),
            label: *fake.pick(&["Front Left", "Center", "Window Side"]),
            is_active: true,
            notes: fake.sentence(),
        })
    }
}
