use laravel::db::{self, seeder};
use laravel::model::create;
use laravel::prelude::*;
use laravel::url;

use crate::models::{Location, LocationMachine, Machine, Score, User};

const SHOWCASE: &str = "SnapScore Showcase Arcade";
const LOCATION_DESCRIPTION: &str = "Demo arcade with a full A–Z machine catalog and sample leaderboards.";
const CABINET_DESCRIPTION: &str = "Demo cabinet for the SnapScore Showcase Arcade.";
const PLAYER_TAGS: &[&str] = &[
    "AXL", "BEX", "CAM", "DEX", "ELI", "FOX", "GEM", "HAL", "IVO", "JAX", "KAI", "LEO", "MIA", "NEO", "ORA", "PIX",
    "RAE", "SOL", "TAY", "ZED",
];

const GAMES: &[(&str, Option<&str>)] = &[
    ("720°", None),
    ("After Burner", None),
    ("Arkanoid", None),
    ("Asteroids", Some("asteroids")),
    ("Berzerk", None),
    ("Bubble Bobble", None),
    ("Centipede", Some("centipede")),
    ("Contra", None),
    ("Defender", None),
    ("Dig Dug", None),
    ("Donkey Kong", Some("donkey-kong")),
    ("Elevator Action", None),
    ("Frogger", None),
    ("Galaga", Some("galaga")),
    ("Gauntlet", None),
    ("Gyruss", None),
    ("Hang-On", None),
    ("Ikari Warriors", None),
    ("Joust", None),
    ("Karate Champ", None),
    ("Lunar Lander", None),
    ("Marble Madness", None),
    ("Metal Slug", None),
    ("Missile Command", None),
    ("NBA Jam", None),
    ("Out Run", None),
    ("Pac-Man", Some("pac-man")),
    ("Pole Position", None),
    ("Pong", Some("pong")),
    ("Q*bert", None),
    ("Rampage", None),
    ("Robotron: 2084", None),
    ("Space Invaders", Some("space-invaders")),
    ("Street Fighter II", Some("street-fighter-ii")),
    ("Super Pac-Man", Some("super-pac-man")),
    ("Tempest", None),
    ("Tetris", None),
    ("Time Pilot", None),
    ("U.N. Squadron", None),
    ("Virtua Fighter", None),
    ("Wonder Boy", None),
    ("Xevious", None),
    ("Yie Ar Kung-Fu", None),
    ("Zaxxon", None),
];

#[seeder(without_events)]
pub async fn arcade_showcase() -> laravel::Result<()> {
    // Serialize showcase runs because the location and cabinet tables allow duplicate names.
    db::query!("SELECT pg_advisory_xact_lock(731483918104)")
        .statement()
        .await?;

    let location = Location::first_or_create(
        Location::name.eq(SHOWCASE) & Location::description.eq(LOCATION_DESCRIPTION),
        create!(Location {
            image_url: cabinet_photo("pac-man"),
            notes: "Cabinet photo credits are available at /demo/arcade/photo-credits.html.",
            ..
        }),
    )
    .await?;

    let mut players = Vec::with_capacity(PLAYER_TAGS.len());
    for tag in PLAYER_TAGS {
        let email = format!("showcase-{}@snapscore.invalid", tag.to_ascii_lowercase());
        let user = match User::first_where(User::email.eq(&email)).await? {
            Some(user) => user,
            None => {
                let username = User::available_username(tag, &email).await?.or_abort(409)?;
                create!(User {
                    name: format!("Showcase player {tag}"),
                    username: username,
                    email: email,
                })
                .await?
            }
        };
        players.push(user);
    }

    for &(title, photo) in GAMES {
        let machine = Machine::first_or_create(
            Machine::name.eq(title) & Machine::game_title.eq(title) & Machine::description.eq(CABINET_DESCRIPTION),
            create!(Machine {
                image_url: photo.map(cabinet_photo),
                ..
            }),
        )
        .await?;

        LocationMachine::first_or_create(
            LocationMachine::location_id.eq(location.id)
                & LocationMachine::machine_id.eq(machine.id)
                & LocationMachine::label.eq("Showcase floor"),
            create!(LocationMachine { is_active: true, .. }),
        )
        .await?;

        seed_leaderboard(&machine, &players).await?;
    }

    Ok(())
}

async fn seed_leaderboard(machine: &Machine, players: &[User]) -> laravel::Result<()> {
    let signature = machine
        .game_title
        .bytes()
        .fold(0, |hash, byte| (hash * 31 + usize::from(byte)) % 997);
    let count = match machine.game_title.as_str() {
        "Elevator Action" | "Time Pilot" | "Yie Ar Kung-Fu" => 0,
        "Joust" | "Wonder Boy" => 3,
        "Pac-Man" => players.len(),
        _ => 10 + signature % 9,
    };
    let record = match machine.game_title.as_str() {
        "Pac-Man" => 197_880,
        _ => 55_000 + signature as i64 * 280,
    };
    let now = laravel::now();

    for rank in 0..count {
        let player = &players[(rank + signature) % players.len()];
        let score = record - rank as i64 * (1_000 + signature as i64 % 211) - (rank * rank * 19 % 391) as i64;
        let submitted_at = now.minus((2 + (rank * 13 + signature % 48) as i64).hours());
        let validated_at = (rank % 5 != 1).then(|| submitted_at.plus(1.hours()));

        Score::first_or_create(
            Score::user_id.eq(player.id) & Score::machine_id.eq(machine.id) & Score::score.eq(score),
            create!(Score {
                validated: validated_at.is_some(),
                validated_at: validated_at,
                created_at: submitted_at,
                ..
            }),
        )
        .await?;
    }

    Ok(())
}

fn cabinet_photo(name: &str) -> String {
    url::to(&format!("/demo/arcade/{name}.webp"))
}
