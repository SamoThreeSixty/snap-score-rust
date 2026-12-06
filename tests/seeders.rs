use app::models::{Location, Machine, Score, User};
use app::seeders;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_demo_data_seeds(app: Application) {
    app.seed(seeders::database).await;

    app.assert_database_count("locations", 3).await;
    app.assert_database_count("machines", 4).await;
    app.assert_database_count("location_machines", 5).await;
    app.assert_database_count("scores", 8).await;
}

#[laravel::test]
async fn the_showcase_adds_an_a_to_z_catalog_without_changing_other_leaderboards(
    app: Application,
) -> laravel::Result<()> {
    app.seed(seeders::database).await;
    let viewer = User::factory().create().username("AXL").await?;
    let original = Machine::first_where(Machine::name.eq("Pac-Man")).await?.unwrap();
    let original_scores = Score::query().filter(Score::machine_id.eq(original.id)).count().await?;

    app.seed(seeders::arcade_showcase).await;
    let showcase = Location::first_where(Location::name.eq("SnapScore Showcase Arcade"))
        .await?
        .unwrap();
    let machines = Machine::query().filter(Machine::at_location(showcase.id)).get().await?;
    let pac_man = machines.iter().find(|machine| machine.name == "Pac-Man").unwrap();
    let empty = machines.iter().find(|machine| machine.name == "Time Pilot").unwrap();
    assert_ne!(pac_man.id, original.id);

    let session = json!({ "active_location_id": showcase.id, "active_location_name": showcase.name });
    app.get(format!("/scores?machine={}", pac_man.id))
        .acting_as(&viewer)
        .with_session(session.clone())
        .await
        .assert_inertia()
        .component("Scores/Index")
        .has_count("machines", 44)
        .satisfies("machines", |machines: Vec<serde_json::Value>| {
            let names: Vec<_> = machines.iter().filter_map(|machine| machine["name"].as_str()).collect();
            ('A'..='Z').all(|letter| names.iter().any(|name| name.starts_with(letter)))
                && names.contains(&"720°")
                && machines.iter().any(|machine| {
                    machine["name"] == "Pac-Man"
                        && machine["image_url"]
                            .as_str()
                            .is_some_and(|url| url.ends_with("/demo/arcade/pac-man.webp"))
                })
        })
        .has_count("leaderboard", 20)
        .equals("leaderboard.0.score", 197_880)
        .equals("leaderboard.0.validated", true)
        .equals("leaderboard.1.validated", false);

    app.get(format!("/scores?machine={}", empty.id))
        .acting_as(&viewer)
        .with_session(session)
        .await
        .assert_inertia()
        .has_count("leaderboard", 0);

    let scores = Score::query().count().await?;
    app.seed(seeders::arcade_showcase).await;
    app.assert_database_count("locations", 4).await;
    app.assert_database_count("machines", 48).await;
    app.assert_database_count("location_machines", 49).await;
    assert_eq!(Score::query().count().await?, scores);
    assert_eq!(
        Score::query().filter(Score::machine_id.eq(original.id)).count().await?,
        original_scores
    );
    assert_eq!(User::find_or_fail(viewer.id).await?.email, viewer.email);

    Ok(())
}
