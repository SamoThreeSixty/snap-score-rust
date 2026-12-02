use app::models::{Location, User};
use laravel::auth::{ResetPasswordEmail, VerificationEmail};
use laravel::mail;
use laravel::testing::prelude::*;

#[laravel::test]
async fn guest_pages_render(app: Application) {
    for (path, component) in [
        ("/login", "Auth/Login"),
        ("/register", "Auth/Register"),
        ("/forgot-password", "Auth/ForgotPassword"),
        ("/reset-password/token?email=a@example.com", "Auth/ResetPassword"),
    ] {
        app.get(path).await.assert_inertia().component(component);
    }
}

#[laravel::test]
async fn users_can_log_in_with_any_email_casing(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/login")
        .form([("email", user.email.to_uppercase().as_str()), ("password", "password")])
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn the_remember_checkbox_is_accepted(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/login")
        .form([
            ("email", user.email.as_str()),
            ("password", "password"),
            ("remember", "true"),
        ])
        .await
        .assert_authenticated_as(&user);

    assert!(User::find_or_fail(user.id).await?.remember_token.is_some());

    Ok(())
}

#[laravel::test]
async fn wrong_passwords_are_rejected(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "wrong")])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn users_can_log_out(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/logout")
        .acting_as(&user)
        .await
        .assert_redirect_to("/")
        .assert_guest();

    Ok(())
}

async fn fail_login(app: &Application, email: &str) {
    app.post("/login")
        .form([("email", email), ("password", "wrong")])
        .await
        .assert_invalid_messages(&[("email", "credentials do not match")]);
}

#[laravel::test]
async fn login_is_throttled_after_five_failures_for_an_email(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    for _ in 0..5 {
        fail_login(&app, &user.email).await;
    }

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_invalid_messages(&[("email", "Too many login attempts")])
        .assert_guest();

    app.travel(2.minutes());

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn login_is_throttled_after_ten_failures_from_an_ip(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    for attempt in 0..10 {
        fail_login(&app, &format!("player{attempt}@example.com")).await;
    }

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_invalid_messages(&[("email", "Too many login attempts")])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn a_successful_login_clears_earlier_failures(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    for _ in 0..2 {
        for _ in 0..4 {
            fail_login(&app, &user.email).await;
        }

        app.post("/login")
            .form([("email", user.email.as_str()), ("password", "password")])
            .await
            .assert_authenticated_as(&user);
    }

    Ok(())
}

#[laravel::test]
async fn players_can_register_but_not_as_admins(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();

    app.post("/register")
        .form([
            ("name", "Test User"),
            ("username", "ab1"),
            ("email", "Test@Example.com"),
            ("password", "password"),
            ("password_confirmation", "password"),
            ("is_admin", "1"),
        ])
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated();

    app.assert_database_has(
        "users",
        json!({ "username": "AB1", "email": "test@example.com", "is_admin": false }),
    )
    .await;
    assert_eq!(mail.queued::<VerificationEmail>().len(), 1);

    Ok(())
}

#[laravel::test]
async fn arcade_tags_must_be_valid_and_unique(app: Application) -> laravel::Result<()> {
    User::factory().create().username("ACE").await?;

    for tag in ["ace", "A!", "A-B", "ABCD"] {
        app.post("/register")
            .form([
                ("name", "Test User"),
                ("username", tag),
                ("email", "test@example.com"),
                ("password", "password"),
                ("password_confirmation", "password"),
            ])
            .await
            .assert_invalid(&["username"])
            .assert_guest();
    }

    Ok(())
}

#[laravel::test]
async fn registration_is_throttled_by_ip(app: Application) {
    let _mail = mail::fake();

    for attempt in 0..6 {
        let response = app
            .post("/register")
            .form([
                ("name", "Test User".to_owned()),
                ("username", format!("AA{attempt}")),
                ("email", format!("test{attempt}@example.com")),
                ("password", "password".to_owned()),
                ("password_confirmation", "password".to_owned()),
            ])
            .await;

        if attempt < 5 {
            response.assert_authenticated();
        } else {
            response
                .assert_invalid_messages(&[("email", "Too many registration attempts")])
                .assert_guest();
        }
    }
}

#[laravel::test]
async fn passwords_can_be_reset(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let user = User::factory().create().await?;

    app.post("/forgot-password")
        .form([("email", user.email.as_str())])
        .await
        .assert_redirect()
        .assert_session_present("status");

    let emails = mail.queued::<ResetPasswordEmail>();
    let token = emails[0].mailable().token.to_string();

    app.post("/reset-password")
        .form([
            ("token", token.as_str()),
            ("email", user.email.as_str()),
            ("password", "new-password"),
            ("password_confirmation", "new-password"),
        ])
        .await
        .assert_redirect_to("/login");

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "new-password")])
        .await
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn emails_can_be_verified_only_by_their_owner(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let user = User::factory().unverified().create().await?;
    let other = User::factory().unverified().create().await?;

    app.get("/dashboard")
        .acting_as(&user)
        .await
        .assert_redirect_to("/verify-email");
    app.get("/verify-email")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Auth/VerifyEmail");
    app.post("/verify-email").acting_as(&user).await.assert_redirect();

    let emails = mail.queued::<VerificationEmail>();
    let link = emails[0].mailable().url.to_string();

    app.get(&link).acting_as(&other).await.assert_forbidden();
    assert!(User::find_or_fail(user.id).await?.email_verified_at.is_none());

    app.get(&link).acting_as(&user).await.assert_redirect_to("/dashboard");
    assert!(User::find_or_fail(user.id).await?.email_verified_at.is_some());

    Ok(())
}

#[laravel::test]
async fn passwords_can_be_confirmed(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/confirm-password")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Auth/ConfirmPassword");
    app.post("/confirm-password")
        .acting_as(&user)
        .form([("password", "wrong")])
        .await
        .assert_invalid(&["password"]);
    app.post("/confirm-password")
        .acting_as(&user)
        .form([("password", "password")])
        .await
        .assert_redirect_to("/dashboard")
        .assert_session_present("auth.password_confirmed_at");

    Ok(())
}

#[laravel::test]
async fn shared_props_show_admins_their_role(app: Application) -> laravel::Result<()> {
    let location = Location::factory().create().await?;
    let session = json!({
        "active_location_id": location.id,
        "active_location_name": location.name,
    });

    for (user, is_admin) in [
        (User::factory().admin().create().await?, true),
        (User::factory().create().await?, false),
    ] {
        app.get("/dashboard")
            .acting_as(&user)
            .with_session(session.clone())
            .await
            .assert_inertia()
            .component("Dashboard")
            .equals("auth.user.is_admin", is_admin)
            .equals("active_location", location.name.as_str())
            .missing("auth.user.password");
    }

    Ok(())
}
