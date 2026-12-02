use app::http::handlers::{auth::sessions, dashboard};
use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_are_sent_to_login(app: Application) -> laravel::Result<()> {
    app.get("/").await.assert_redirect_to(route!(sessions::create)?);

    Ok(())
}

#[laravel::test]
async fn users_are_sent_to_the_dashboard(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/")
        .acting_as(&user)
        .await
        .assert_redirect_to(route!(dashboard::show)?);

    Ok(())
}
