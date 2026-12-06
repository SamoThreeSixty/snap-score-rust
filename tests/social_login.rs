use app::models::{Location, User};
use laravel::auth::social::{self, Provider};
use laravel::http::client;
use laravel::mail;
use laravel::testing::prelude::*;

fn app_with_google() -> Application {
    app::testing::configure()
        .with_envs([("GOOGLE_CLIENT_ID", "client-id"), ("GOOGLE_CLIENT_SECRET", "secret")])
        .create()
}

fn fake_google(error: &str) -> client::HttpFake {
    client::fake()
        .with(
            "oauth2.googleapis.com/token",
            client::response().status(400).json(json!({ "error": error })),
        )
        .prevent_stray_requests()
}

async fn google_button_shown(app: &Application) -> bool {
    let login = app.get("/login").await.assert_inertia().prop("google_login").cloned();
    let register = app
        .get("/register")
        .await
        .assert_inertia()
        .prop("google_login")
        .cloned();

    assert_eq!(login, register, "login and register disagree");
    login == Some(json!(true))
}

#[laravel::test]
async fn the_google_button_is_hidden_without_credentials(app: Application) {
    let http = client::fake().prevent_stray_requests();

    assert!(!google_button_shown(&app).await);
    http.assert_sent_count(0);
}

#[laravel::test(app = app_with_google)]
async fn the_google_button_shows_when_google_accepts_the_credentials(app: Application) {
    let http = fake_google("invalid_grant");

    assert!(google_button_shown(&app).await);
    http.assert_sent_count(1);
}

#[laravel::test(app = app_with_google)]
async fn the_google_button_is_hidden_when_google_rejects_the_credentials(app: Application) {
    let _http = fake_google("invalid_client");

    assert!(!google_button_shown(&app).await);
}

#[laravel::test(app = app_with_google)]
async fn the_google_button_is_hidden_when_the_callback_url_is_not_registered(app: Application) {
    let _http = fake_google("redirect_uri_mismatch");

    assert!(!google_button_shown(&app).await);
}

#[laravel::test(app = app_with_google)]
async fn the_google_button_stays_when_google_cannot_be_reached(app: Application) {
    let _http = client::fake().with("oauth2.googleapis.com/token", client::failed_connection());

    assert!(google_button_shown(&app).await);
}

#[laravel::test]
async fn players_can_sign_up_with_google(app: Application) -> laravel::Result<()> {
    let social = social::fake().with(
        Provider::GOOGLE,
        social::User::fake("google-123")
            .name("Ada Lovelace")
            .verified_email("Ada@Example.com"),
    );

    app.get("/auth/google/redirect").await.assert_redirect();
    social.assert_redirected(Provider::GOOGLE);

    app.get("/auth/google/callback")
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated();

    let user = User::first_where(User::email.eq("ada@example.com"))
        .await?
        .expect("user was created");
    assert_eq!(user.username, "ADA");
    assert_eq!(user.provider_id.as_deref(), Some("google-123"));
    assert!(user.email_verified_at.is_some());
    assert!(!user.has_password());
    assert!(!user.is_admin);

    Ok(())
}

#[laravel::test]
async fn new_google_players_get_a_free_arcade_tag(app: Application) -> laravel::Result<()> {
    User::factory().state(|user, _| user.username("ADA")).create().await?;
    let _social = social::fake().with(
        Provider::GOOGLE,
        social::User::fake("google-123")
            .name("Ada Lovelace")
            .verified_email("ada@example.com"),
    );

    app.get("/auth/google/callback").await.assert_authenticated();

    app.assert_database_has("users", json!({ "email": "ada@example.com", "username": "AD0" }))
        .await;

    Ok(())
}

#[laravel::test]
async fn returning_google_players_are_found_by_their_google_id(app: Application) -> laravel::Result<()> {
    let user = User::factory().google().create().await?;
    let google_id = user.provider_id.clone().unwrap_or_default();
    let _social = social::fake().with(
        Provider::GOOGLE,
        social::User::fake(google_id).verified_email("changed@example.com"),
    );

    app.get("/auth/google/callback")
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated_as(&user);

    app.assert_database_count("users", 1).await;

    Ok(())
}

#[laravel::test]
async fn google_links_to_an_existing_verified_account(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let _social = social::fake().with(
        Provider::GOOGLE,
        social::User::fake("google-123").verified_email(&user.email),
    );

    app.get("/auth/google/callback").await.assert_authenticated_as(&user);

    let user = User::find_or_fail(user.id).await?;
    assert_eq!(user.provider_id.as_deref(), Some("google-123"));
    assert!(user.has_password());

    Ok(())
}

#[laravel::test]
async fn linking_an_unverified_account_clears_its_password(app: Application) -> laravel::Result<()> {
    let user = User::factory().unverified().create().await?;
    let _social = social::fake().with(
        Provider::GOOGLE,
        social::User::fake("google-123").verified_email(&user.email),
    );

    app.get("/auth/google/callback").await.assert_authenticated_as(&user);

    let user = User::find_or_fail(user.id).await?;
    assert!(!user.has_password());
    assert!(user.email_verified_at.is_some());

    Ok(())
}

#[laravel::test]
async fn an_unconfirmed_email_on_another_google_account_cannot_be_taken_over(app: Application) -> laravel::Result<()> {
    let _mail = mail::fake();
    let location = Location::factory().create().await?;
    let session = json!({
        "active_location_id": location.id,
        "active_location_name": location.name,
    });

    let attacker = {
        let _social = social::fake().with(
            Provider::GOOGLE,
            social::User::fake("google-attacker").verified_email("attacker@example.com"),
        );
        app.get("/auth/google/callback").await.assert_authenticated();

        User::first_where(User::email.eq("attacker@example.com"))
            .await?
            .expect("attacker signed up")
    };

    app.patch("/profile")
        .acting_as(&attacker)
        .with_session(session)
        .form([
            ("name", attacker.name.as_str()),
            ("username", attacker.username.as_str()),
            ("email", "victim@example.com"),
        ])
        .await
        .assert_redirect();

    let _social = social::fake().with(
        Provider::GOOGLE,
        social::User::fake("google-victim").verified_email("victim@example.com"),
    );

    app.get("/auth/google/callback")
        .await
        .assert_redirect_to("/login")
        .assert_session_has(
            "error_status",
            "That email address is waiting to be confirmed on another account, so it can't sign in with Google.",
        )
        .assert_guest();

    let attacker = User::find_or_fail(attacker.id).await?;
    assert_eq!(attacker.provider_id.as_deref(), Some("google-attacker"));
    assert!(attacker.email_verified_at.is_none());

    Ok(())
}

#[laravel::test]
async fn unverified_google_emails_are_turned_away(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let _social = social::fake().with(
        Provider::GOOGLE,
        social::User::fake("google-123").unverified_email(&user.email),
    );

    app.get("/auth/google/callback")
        .await
        .assert_redirect_to("/login")
        .assert_session_has("error_status", "We couldn't confirm your email address with Google.")
        .assert_guest();

    assert!(User::find_or_fail(user.id).await?.provider_id.is_none());

    Ok(())
}

#[laravel::test]
async fn cancelling_at_google_returns_to_login(app: Application) {
    let _social = social::fake().denied(Provider::GOOGLE);

    app.get("/auth/google/callback")
        .await
        .assert_redirect_to("/login")
        .assert_guest();
}

#[laravel::test]
async fn google_only_players_can_set_a_password_and_delete_their_account(app: Application) -> laravel::Result<()> {
    let user = User::factory().google().create().await?;
    let location = Location::factory().create().await?;
    let session = json!({
        "active_location_id": location.id,
        "active_location_name": location.name,
    });

    app.put("/password")
        .acting_as(&user)
        .with_session(session.clone())
        .form([("password", "new-password"), ("password_confirmation", "new-password")])
        .await
        .assert_redirect();

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "new-password")])
        .await
        .assert_authenticated_as(&user);

    let user = User::find_or_fail(user.id).await?;
    app.put("/password")
        .acting_as(&user)
        .with_session(session.clone())
        .form([
            ("password", "another-password"),
            ("password_confirmation", "another-password"),
        ])
        .await
        .assert_invalid_in("update_password", &["current_password"]);

    let google_only = User::factory().google().create().await?;

    app.delete("/profile")
        .acting_as(&google_only)
        .with_session(session)
        .await
        .assert_redirect_to("/")
        .assert_guest();

    app.assert_model_missing(&google_only).await;

    Ok(())
}
