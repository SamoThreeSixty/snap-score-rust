use app::actions;
use app::models::{Location, Machine, Media, Score, User};
use laravel::auth::VerificationEmail;
use laravel::http::client::Attachment;
use laravel::testing::prelude::*;
use laravel::{mail, storage};

async fn session() -> laravel::Result<serde_json::Value> {
    let location = Location::factory().create().await?;

    Ok(json!({
        "active_location_id": location.id,
        "active_location_name": location.name,
    }))
}

#[laravel::test]
async fn changing_email_requires_verifying_it_again(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let user = User::factory().create().await?;
    let session = session().await?;

    app.get("/profile")
        .acting_as(&user)
        .with_session(session.clone())
        .await
        .assert_inertia()
        .component("Profile");

    app.patch("/profile")
        .acting_as(&user)
        .with_session(session)
        .form([
            ("name", "Test User"),
            ("username", "xyz"),
            ("email", "test@example.com"),
        ])
        .await
        .assert_redirect();

    let user = User::find_or_fail(user.id).await?;
    assert_eq!(user.name, "Test User");
    assert_eq!(user.username, "XYZ");
    assert_eq!(user.email, "test@example.com");
    assert!(user.email_verified_at.is_none());
    assert_eq!(mail.queued::<VerificationEmail>().len(), 1);

    Ok(())
}

#[laravel::test]
async fn keeping_email_keeps_it_verified(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.patch("/profile")
        .acting_as(&user)
        .with_session(session().await?)
        .form([
            ("name", "Test User"),
            ("username", user.username.as_str()),
            ("email", user.email.as_str()),
        ])
        .await
        .assert_redirect()
        .assert_valid(&["username", "email"]);

    let user = User::find_or_fail(user.id).await?;
    assert_eq!(user.name, "Test User");
    assert!(user.email_verified_at.is_some());

    Ok(())
}

#[laravel::test]
async fn changing_a_password_needs_the_current_one(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let session = session().await?;

    app.put("/password")
        .acting_as(&user)
        .with_session(session.clone())
        .form([
            ("current_password", "wrong"),
            ("password", "new-password"),
            ("password_confirmation", "new-password"),
        ])
        .await
        .assert_invalid_in("update_password", &["current_password"]);

    app.put("/password")
        .acting_as(&user)
        .with_session(session)
        .form([
            ("current_password", "password"),
            ("password", "new-password"),
            ("password_confirmation", "new-password"),
        ])
        .await
        .assert_redirect();

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "new-password")])
        .await
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn deleting_an_account_needs_its_password_and_removes_its_proofs(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    let location = Location::factory().create().await?;
    let machine = Machine::factory().create().await?;
    let session = json!({
        "active_location_id": location.id,
        "active_location_name": location.name,
    });
    app::models::LocationMachine::factory()
        .for_(app::models::LocationMachine::location, &location)
        .for_(app::models::LocationMachine::machine, &machine)
        .create()
        .await?;

    app.post("/scores")
        .acting_as(&user)
        .with_session(session.clone())
        .attach("proof_image", Attachment::fake_image("proof.png", 4, 4))
        .form([("machine_id", machine.id.to_string()), ("score", "10".to_owned())])
        .await
        .assert_redirect();
    let proof = Media::query().first_or_fail().await?;

    app.delete("/profile")
        .acting_as(&user)
        .with_session(session.clone())
        .form([("password", "wrong")])
        .await
        .assert_invalid_in("delete_user", &["password"]);
    app.assert_model_exists(&user).await;

    app.delete("/profile")
        .acting_as(&user)
        .with_session(session)
        .form([("password", "password")])
        .await
        .assert_redirect_to("/")
        .assert_guest();

    app.assert_model_missing(&user).await;
    app.assert_database_empty("scores").await;
    app.assert_database_empty("media").await;
    disk.assert_missing(&proof.path).await;

    Ok(())
}

#[laravel::test]
async fn approving_twice_keeps_the_first_approval(_app: Application) -> laravel::Result<()> {
    let first = User::factory().admin().create().await?;
    let second = User::factory().admin().create().await?;
    let score = Score::factory().create().await?;

    let score = actions::scores::approve(score, &first).await?;
    let score = actions::scores::approve(score, &second).await?;

    assert_eq!(score.validated_by, Some(first.id));

    Ok(())
}
