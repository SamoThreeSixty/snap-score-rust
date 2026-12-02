use laravel::db::Condition;
use laravel::model::{BelongsTo, Faker, HasMany, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::{LocationMachine, MachineManufacturer, Score};

#[model]
pub struct Machine {
    pub id: i64,
    pub name: String,
    pub game_title: String,
    pub machine_manufacturer_id: Option<i64>,
    pub year_of_manufacture: Option<i16>,
    pub description: Option<String>,
    pub image_url: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to(foreign_key = "machine_manufacturer_id")]
    pub manufacturer: BelongsTo<Option<MachineManufacturer>>,
    #[has_many]
    pub location_records: HasMany<LocationMachine>,
    #[has_many]
    pub scores: HasMany<Score>,
}

impl Machine {
    pub fn at_location(location_id: i64) -> Condition {
        Machine::location_records.exists_where(LocationMachine::location_id.eq(location_id))
    }
}

const GAMES: [&str; 5] = ["Pac-Man", "Galaga", "Donkey Kong", "Street Fighter II", "Defender"];

#[factory(Machine)]
pub struct MachineFactory;

impl MachineFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Machine> {
        create!(Machine {
            name: *fake.pick(&GAMES),
            game_title: *fake.pick(&GAMES),
            manufacturer: MachineManufacturer::factory(),
            year_of_manufacture: fake.number(1970..=2005),
            description: fake.sentence(),
        })
    }
}
