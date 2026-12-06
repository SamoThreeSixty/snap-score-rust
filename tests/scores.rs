use app::actions;
use app::models::{Location, LocationMachine, Machine, Media, Score, User};
use laravel::http::client::Attachment;
use laravel::model::update;
use laravel::storage;
use laravel::testing::prelude::*;

async fn machine_at(location: &Location) -> laravel::Result<Machine> {
    let machine = Machine::factory().create().await?;

    LocationMachine::factory()
        .for_(LocationMachine::location, location)
        .for_(LocationMachine::machine, &machine)
        .create()
        .await?;

    Ok(machine)
}

fn playing_at(location: &Location) -> serde_json::Value {
    json!({
        "active_location_id": location.id,
        "active_location_name": location.name,
    })
}

#[laravel::test]
async fn a_score_stays_pending_until_an_admin_approves_it(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let player = User::factory().create().username("ACE").await?;
    let admin = User::factory().admin().create().await?;
    let location = Location::factory().create().name("Pixel Palace").await?;
    let machine = machine_at(&location).await?;

    app.post("/scores")
        .acting_as(&player)
        .with_session(playing_at(&location))
        .attach("proof_image", Attachment::fake_image("proof.png", 4, 4))
        .form([("machine_id", machine.id.to_string()), ("score", "54321".to_owned())])
        .await
        .assert_redirect_to(format!("/scores?machine={}", machine.id))
        .assert_session_has("status", "Score submitted and awaiting admin validation.");

    let score = Score::query()
        .filter(Score::user_id.eq(player.id))
        .first_or_fail()
        .await?;
    assert!(!score.validated);

    let proof = Media::query().first_or_fail().await?;
    assert_eq!(proof.model_id, score.id);
    assert_eq!(proof.original_name.as_deref(), Some("proof.png"));
    disk.assert_exists(&proof.path).await;
    app.assert_database_has(
        "media",
        json!({ "model_type": "score", "collection_name": "score_proof" }),
    )
    .await;

    app.get("/admin/scores")
        .acting_as(&admin)
        .await
        .assert_inertia()
        .component("Admin/Scores")
        .has_count("scores", 1)
        .equals("scores.0.username", "ACE")
        .equals("scores.0.location", "Pixel Palace")
        .equals("scores.0.machine", machine.name.as_str())
        .equals("scores.0.score", 54_321)
        .satisfies("scores.0.proof_url", |url: String| url.contains(&proof.path));

    app.post(format!("/admin/scores/{}/approval", score.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to("/admin/scores");

    let score = Score::find_or_fail(score.id).await?;
    assert!(score.validated);
    assert!(score.validated_at.is_some());
    assert_eq!(score.validated_by, Some(admin.id));

    app.get("/admin/scores")
        .acting_as(&admin)
        .await
        .assert_inertia()
        .has_count("scores", 0);
    app.get("/scores")
        .acting_as(&player)
        .with_session(playing_at(&location))
        .await
        .assert_inertia()
        .equals("leaderboard.0.validated", true);

    Ok(())
}

#[laravel::test]
async fn submissions_need_a_machine_score_and_image(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    let location = Location::factory().create().await?;
    let machine = machine_at(&location).await?;

    app.post("/scores")
        .acting_as(&user)
        .with_session(playing_at(&location))
        .form([("score", "1")])
        .await
        .assert_invalid(&["machine_id", "proof_image"]);

    for score in ["-1", "1000000000", "abc"] {
        app.post("/scores")
            .acting_as(&user)
            .with_session(playing_at(&location))
            .attach("proof_image", Attachment::fake("notes.png", 1))
            .form([("machine_id", machine.id.to_string()), ("score", score.to_owned())])
            .await
            .assert_invalid(&["score"]);
    }

    app.post("/scores")
        .acting_as(&user)
        .with_session(playing_at(&location))
        .attach("proof_image", Attachment::fake("notes.png", 1))
        .form([("machine_id", machine.id.to_string()), ("score", "1".to_owned())])
        .await
        .assert_invalid(&["proof_image"]);

    app.assert_database_empty("scores").await;

    Ok(())
}

#[laravel::test]
async fn scores_cannot_be_submitted_for_another_locations_machine(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    let here = Location::factory().create().await?;
    let elsewhere = machine_at(&Location::factory().create().await?).await?;

    app.post("/scores")
        .acting_as(&user)
        .with_session(playing_at(&here))
        .attach("proof_image", Attachment::fake_image("proof.png", 4, 4))
        .form([("machine_id", elsewhere.id.to_string()), ("score", "1".to_owned())])
        .await
        .assert_not_found();

    app.assert_database_empty("scores").await;

    Ok(())
}

#[laravel::test]
async fn a_retried_queued_submission_is_stored_once(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("public")?;
    let player = User::factory().create().await?;
    let location = Location::factory().create().await?;
    let machine = machine_at(&location).await?;
    let client_uuid = "0193a5f2-7c1e-7d4a-9b2f-3e8d6c1a5b90";
    let submission = [
        ("machine_id", machine.id.to_string()),
        ("score", "4200".to_owned()),
        ("client_uuid", client_uuid.to_owned()),
    ];

    app.post("/scores")
        .acting_as(&player)
        .with_session(playing_at(&location))
        .attach("proof_image", Attachment::fake_image("proof.png", 4, 4))
        .form(submission.clone())
        .await
        .assert_redirect_to(format!("/scores?machine={}", machine.id));

    // The retry still succeeds after the player has moved on to another location.
    let elsewhere = Location::factory().create().await?;
    app.post("/scores")
        .acting_as(&player)
        .with_session(playing_at(&elsewhere))
        .attach("proof_image", Attachment::fake_image("proof.png", 4, 4))
        .form(submission)
        .await
        .assert_redirect_to(format!("/scores?machine={}", machine.id))
        .assert_session_has("status", "Score submitted and awaiting admin validation.");

    app.assert_database_count("scores", 1).await;
    app.assert_database_count("media", 1).await;
    app.assert_database_has(
        "scores",
        json!({ "user_id": player.id, "score": 4200, "client_uuid": client_uuid }),
    )
    .await;

    Ok(())
}

#[laravel::test]
async fn players_can_reuse_each_others_client_uuids(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("public")?;
    let location = Location::factory().create().await?;
    let machine = machine_at(&location).await?;

    for player in [User::factory().create().await?, User::factory().create().await?] {
        app.post("/scores")
            .acting_as(&player)
            .with_session(playing_at(&location))
            .attach("proof_image", Attachment::fake_image("proof.png", 4, 4))
            .form([
                ("machine_id", machine.id.to_string()),
                ("score", "100".to_owned()),
                ("client_uuid", "0193a5f2-7c1e-7d4a-9b2f-3e8d6c1a5b90".to_owned()),
            ])
            .await
            .assert_redirect_to(format!("/scores?machine={}", machine.id));
    }

    app.assert_database_count("scores", 2).await;

    Ok(())
}

#[laravel::test]
async fn a_client_uuid_must_be_a_uuid(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("public")?;
    let player = User::factory().create().await?;
    let location = Location::factory().create().await?;
    let machine = machine_at(&location).await?;

    app.post("/scores")
        .acting_as(&player)
        .with_session(playing_at(&location))
        .attach("proof_image", Attachment::fake_image("proof.png", 4, 4))
        .form([
            ("machine_id", machine.id.to_string()),
            ("score", "100".to_owned()),
            ("client_uuid", "not-a-uuid".to_owned()),
        ])
        .await
        .assert_invalid(&["client_uuid"]);

    app.assert_database_empty("scores").await;

    Ok(())
}

#[laravel::test]
async fn the_leaderboard_ranks_everyones_scores_without_their_emails(app: Application) -> laravel::Result<()> {
    let viewer = User::factory().create().await?;
    let admin = User::factory().admin().create().await?;
    let first = User::factory().create().username("AAA").await?;
    let second = User::factory().create().username("BBB").await?;
    let location = Location::factory().create().await?;
    let mut machine = machine_at(&location).await?;
    let photo_url = "https://example.com/cabinet.jpg";
    update!(machine { image_url: photo_url }).await?;

    Score::factory()
        .validated_by(&admin)
        .for_(Score::machine, &machine)
        .for_(Score::user, &second)
        .create()
        .score(2_000)
        .await?;
    Score::factory()
        .for_(Score::machine, &machine)
        .for_(Score::user, &first)
        .create()
        .score(3_000)
        .await?;

    app.get(format!("/scores?machine={}", machine.id))
        .acting_as(&viewer)
        .with_session(playing_at(&location))
        .await
        .assert_dont_see(&first.email)
        .assert_inertia()
        .component("Scores/Index")
        .equals("machine_id", machine.id)
        .equals("machines.0.game_title", machine.game_title.as_str())
        .equals("machines.0.image_url", photo_url)
        .equals("leaderboard.0.username", "AAA")
        .equals("leaderboard.0.validated", false)
        .equals("leaderboard.1.username", "BBB")
        .equals("leaderboard.1.validated", true);

    Ok(())
}

#[laravel::test]
async fn only_admins_can_see_and_approve_pending_scores(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let score = Score::factory().create().await?;

    app.get("/admin/scores").acting_as(&user).await.assert_forbidden();
    app.post(format!("/admin/scores/{}/approval", score.id))
        .acting_as(&user)
        .await
        .assert_forbidden();

    assert!(actions::scores::approve(score.clone(), &user).await.is_err());
    assert!(!Score::find_or_fail(score.id).await?.validated);

    Ok(())
}
