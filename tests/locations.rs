use app::models::{Location, LocationMachine, User};
use laravel::testing::prelude::*;

#[laravel::test]
async fn players_must_choose_a_location_that_still_exists(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/dashboard")
        .acting_as(&user)
        .await
        .assert_redirect_to("/locations/select");

    app.get("/dashboard")
        .acting_as(&user)
        .with_session(json!({ "active_location_id": 0, "active_location_name": "Gone" }))
        .await
        .assert_redirect_to("/locations/select")
        .assert_session_missing("active_location_id")
        .assert_session_missing("active_location_name");

    Ok(())
}

#[laravel::test]
async fn players_can_choose_a_location(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let location = Location::factory().create().await?;

    app.post(format!("/locations/select/{}", location.id))
        .acting_as(&user)
        .await
        .assert_redirect_to("/dashboard")
        .assert_session_has("active_location_id", location.id)
        .assert_session_has("active_location_name", location.name.as_str());

    Ok(())
}

#[laravel::test]
async fn the_selector_lists_locations_without_internal_notes(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let location = Location::factory()
        .create()
        .name("Downtown Arcade")
        .address("123 Main St")
        .image_url("https://example.com/location.jpg")
        .notes("Key is under the mat")
        .await?;
    LocationMachine::factory()
        .for_(LocationMachine::location, &location)
        .create()
        .await?;

    app.get("/locations/select")
        .acting_as(&user)
        .await
        .assert_dont_see("Key is under the mat")
        .assert_inertia()
        .component("Locations/Select")
        .equals("locations.0.name", "Downtown Arcade")
        .equals("locations.0.address", "123 Main St")
        .equals("locations.0.image_url", "https://example.com/location.jpg")
        .equals("locations.0.machines_count", 1);

    Ok(())
}
