use std::collections::HashMap;

use laravel::db::seeder;
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Location, LocationMachine, Machine, MachineManufacturer, Score, User};

mod arcade_showcase;

pub use arcade_showcase::arcade_showcase;

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    let admin = user("ADM", "Arcade Admin", "admin@snapscore.local", true).await?;

    let mut players = HashMap::new();
    for (username, name, email) in [
        ("SAM", "Sam Player", "sam@snapscore.local"),
        ("CHR", "Chris Challenger", "chris@snapscore.local"),
        ("ALX", "Alex Highscore", "alex@snapscore.local"),
    ] {
        players.insert(username, user(username, name, email, false).await?);
    }

    let manufacturers = manufacturers().await?;
    let locations = locations().await?;
    let machines = machines(&manufacturers).await?;

    for (location, machine, label) in [
        ("King Street Arcade", "Pac-Man", "Front Window"),
        ("King Street Arcade", "Galaga DX", "Main Floor"),
        ("Neon Social Club", "Defender Tournament", "DJ Booth Wall"),
        ("Neon Social Club", "Asteroids Deluxe", "Back Lounge"),
        ("Harbour Lights Barcade", "Pac-Man", "Upstairs Corner"),
    ] {
        LocationMachine::update_or_create(
            LocationMachine::location_id.eq(locations[location].id)
                & LocationMachine::machine_id.eq(machines[machine].id)
                & LocationMachine::label.eq(label),
            create!(LocationMachine {
                is_active: true,
                notes: "Demo seeded machine placement.",
                ..
            }),
        )
        .await?;
    }

    for (index, (player, machine, score, validated)) in [
        ("SAM", "Pac-Man", 182_340, true),
        ("CHR", "Pac-Man", 165_200, false),
        ("ALX", "Pac-Man", 197_880, true),
        ("SAM", "Galaga DX", 88_210, false),
        ("CHR", "Galaga DX", 93_110, true),
        ("ALX", "Defender Tournament", 41_150, true),
        ("SAM", "Defender Tournament", 36_700, false),
        ("CHR", "Asteroids Deluxe", 128_900, true),
    ]
    .into_iter()
    .enumerate()
    {
        let validated_at = laravel::now().minus((30 + 60 * index as i64).minutes());

        Score::update_or_create(
            Score::user_id.eq(players[player].id) & Score::machine_id.eq(machines[machine].id) & Score::score.eq(score),
            create!(Score {
                validated: validated,
                validated_by: validated.then_some(admin.id),
                validated_at: validated.then_some(validated_at),
                ..
            }),
        )
        .await?;
    }

    Ok(())
}

async fn user(username: &str, name: &str, email: &str, is_admin: bool) -> laravel::Result<User> {
    User::update_or_create(
        User::username.eq(username),
        create!(User {
            name: name,
            email: email,
            password: "password",
            is_admin: is_admin,
            email_verified_at: laravel::now(),
            ..
        }),
    )
    .await
}

async fn manufacturers() -> laravel::Result<HashMap<&'static str, MachineManufacturer>> {
    let mut manufacturers = HashMap::new();

    for (name, start, end, website) in [
        ("Atari", 1972, Some(1996), Some("https://www.atari.com")),
        ("Namco", 1955, None, Some("https://www.bandainamcoent.com")),
        ("Midway", 1958, Some(2010), None),
    ] {
        let manufacturer = MachineManufacturer::update_or_create(
            MachineManufacturer::name.eq(name),
            create!(MachineManufacturer {
                active_year_start: start,
                active_year_end: end,
                website_url: website,
                description: format!("{name} arcade hardware and cabinet catalog."),
                ..
            }),
        )
        .await?;

        manufacturers.insert(name, manufacturer);
    }

    Ok(manufacturers)
}

async fn locations() -> laravel::Result<HashMap<&'static str, Location>> {
    let mut locations = HashMap::new();

    for (name, address, photo) in [
        (
            "King Street Arcade",
            "12 King Street, Bristol",
            "1511512578047-dfb367046420",
        ),
        (
            "Neon Social Club",
            "88 Temple Way, Bristol",
            "1511882150382-421056c89033",
        ),
        (
            "Harbour Lights Barcade",
            "4 Anchor Square, Bristol",
            "1542751371-adc38448a05e",
        ),
    ] {
        let location = Location::update_or_create(
            Location::name.eq(name),
            create!(Location {
                address: address,
                image_url: unsplash(photo),
                ..
            }),
        )
        .await?;

        locations.insert(name, location);
    }

    Ok(locations)
}

async fn machines(
    manufacturers: &HashMap<&'static str, MachineManufacturer>,
) -> laravel::Result<HashMap<&'static str, Machine>> {
    let mut machines = HashMap::new();

    for (name, game_title, manufacturer, year, description, photo) in [
        (
            "Pac-Man",
            "Pac-Man",
            "Namco",
            1980,
            "Corner cabinet with a very sharp joystick.",
            "1598550476439-6847785fcea6",
        ),
        (
            "Galaga DX",
            "Galaga",
            "Namco",
            1981,
            "Fast firing panel with bright rebuilt marquee.",
            "1560253023-3ec5d502959f",
        ),
        (
            "Defender Tournament",
            "Defender",
            "Midway",
            1981,
            "Cabinet with a punishing but accurate control deck.",
            "1515863149848-223ebf4d2a5b",
        ),
        (
            "Asteroids Deluxe",
            "Asteroids",
            "Atari",
            1981,
            "Vector monitor machine with a crisp rebuilt screen.",
            "1515462277126-2dd0c162007a",
        ),
    ] {
        let machine = Machine::update_or_create(
            Machine::name.eq(name) & Machine::game_title.eq(game_title),
            create!(Machine {
                machine_manufacturer_id: manufacturers[manufacturer].id,
                year_of_manufacture: year,
                description: description,
                image_url: unsplash(photo),
                ..
            }),
        )
        .await?;

        machines.insert(name, machine);
    }

    Ok(machines)
}

fn unsplash(photo: &str) -> String {
    format!("https://images.unsplash.com/photo-{photo}?auto=format&fit=crop&w=1200&q=80")
}
