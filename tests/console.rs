use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn it_creates_admins_with_free_arcade_tags(app: Application) {
    for (email, tag) in [("New-Admin@example.com", "NEW"), ("second@example.com", "NE0")] {
        let email_lower = email.to_lowercase();

        app.command_args(["user:admin", email, "--name", "New Admin", "--password", "password123"])
            .await
            .assert_successful()
            .assert_error_output_contains(&format!("Created admin user {email_lower}."));

        app.assert_database_has(
            "users",
            json!({ "email": email_lower, "username": tag, "is_admin": true }),
        )
        .await;
    }
}

#[laravel::test]
async fn it_asks_again_when_the_password_is_too_short(app: Application) {
    app.command("user:admin jo@example.com --name J --password short")
        .expects_password("Admin password", "long-enough")
        .await
        .assert_successful()
        .assert_error_output_contains("at least 8 characters");

    app.assert_database_has("users", json!({ "username": "JXX" })).await;
}

#[laravel::test]
async fn it_promotes_existing_users(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.command(&format!("user:admin {}", user.email))
        .await
        .assert_successful()
        .assert_error_output_contains(&format!("Promoted {} to admin.", user.email));

    assert!(User::find_or_fail(user.id).await?.is_admin);

    Ok(())
}

#[laravel::test]
async fn it_resets_passwords(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.command(&format!("user:reset-password {} new-secret", user.email))
        .await
        .assert_successful()
        .assert_error_output_contains(&format!("Password reset for {}.", user.email));

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "new-secret")])
        .await
        .assert_authenticated_as(&user);

    app.command("user:reset-password missing@example.com anything")
        .await
        .assert_exit_code(1)
        .assert_error_output_contains("User missing@example.com was not found.");

    Ok(())
}
