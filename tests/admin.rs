use app::models::{Location, LocationMachine, Machine, MachineManufacturer, Media, User};
use laravel::http::client::Attachment;
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn only_admins_can_open_the_panel(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let admin = User::factory().admin().create().await?;

    app.get("/admin").await.assert_redirect_to("/login");
    app.get("/admin").acting_as(&user).await.assert_forbidden();
    app.post("/admin/locations")
        .acting_as(&user)
        .form([("name", "Not Allowed"), ("address", "123 Blocked St")])
        .await
        .assert_forbidden();
    app.assert_database_empty("locations").await;

    for (path, tab) in [
        ("/admin", "overview"),
        ("/admin?tab=locations", "locations"),
        ("/admin?tab=nonsense", "overview"),
        ("/admin/manufacturers", "manufacturers"),
    ] {
        app.get(path)
            .acting_as(&admin)
            .await
            .assert_inertia()
            .component("Admin/Panel")
            .equals("tab", tab);
    }

    Ok(())
}

#[laravel::test]
async fn the_overview_shows_each_locations_most_mapped_machine(app: Application) -> laravel::Result<()> {
    let admin = User::factory().admin().create().await?;
    let location = Location::factory().create().await?;
    let once = Machine::factory().create().name("Once").await?;
    let twice = Machine::factory().create().name("Twice").await?;

    for (machine, label) in [(&once, "A"), (&twice, "B"), (&twice, "C")] {
        LocationMachine::factory()
            .for_(LocationMachine::location, &location)
            .for_(LocationMachine::machine, machine)
            .create()
            .label(label)
            .await?;
    }

    app.get("/admin")
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("popular.0.machine_name", "Twice")
        .equals("metrics.active_mappings", 3)
        .equals("metrics.machines", 2);

    Ok(())
}

#[laravel::test]
async fn admins_can_build_the_catalog(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let admin = User::factory().admin().create().await?;

    app.post("/admin/manufacturers")
        .acting_as(&admin)
        .form([
            ("name", "Sega"),
            ("active_year_start", "1960"),
            ("active_year_end", ""),
            ("website_url", "https://www.sega.com"),
        ])
        .await
        .assert_redirect();
    let manufacturer = MachineManufacturer::query().first_or_fail().await?;

    app.post("/admin/locations")
        .acting_as(&admin)
        .attach("image", Attachment::fake_image("location.png", 4, 4))
        .form([("name", "Insert Coins"), ("address", "123 Pixel Lane")])
        .await
        .assert_redirect_to("/admin?tab=locations");
    let location = Location::query().first_or_fail().await?;
    let cover = Media::query().first_or_fail().await?;
    disk.assert_exists(&cover.path).await;

    app.post("/admin/machines")
        .acting_as(&admin)
        .form([
            ("name", "Cabinet 001".to_owned()),
            ("game_title", "Galaga".to_owned()),
            ("machine_manufacturer_id", manufacturer.id.to_string()),
            ("year_of_manufacture", "1981".to_owned()),
        ])
        .await
        .assert_redirect();
    let machine = Machine::query().first_or_fail().await?;
    assert_eq!(machine.machine_manufacturer_id, Some(manufacturer.id));

    // Inertia posts a form's fields as JSON strings...
    app.post("/admin/location-machines")
        .acting_as(&admin)
        .json(json!({
            "location_id": location.id.to_string(),
            "machine_id": machine.id.to_string(),
            "label": "Front Left",
            "is_active": "false",
            "notes": "",
        }))
        .await
        .assert_redirect_to(format!("/admin/locations/{}", location.id));
    app.assert_database_has(
        "location_machines",
        json!({ "location_id": location.id, "label": "Front Left", "is_active": false }),
    )
    .await;

    for (path, component) in [
        (format!("/admin/locations/{}", location.id), "Admin/Location"),
        (format!("/admin/machines/{}", machine.id), "Admin/Machine"),
        (
            format!("/admin/manufacturers/{}", manufacturer.id),
            "Admin/Manufacturer",
        ),
    ] {
        app.get(&path)
            .acting_as(&admin)
            .await
            .assert_ok()
            .assert_inertia()
            .component(component);
    }

    app.get(format!("/admin/locations/{}", location.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("mappings.0.machine.manufacturer.name", "Sega")
        .satisfies("image_url", |url: String| url.contains(&cover.path));

    Ok(())
}

#[laravel::test]
async fn location_covers_can_be_replaced_removed_and_deleted(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let admin = User::factory().admin().create().await?;
    let location = Location::factory().create().await?;
    let path = format!("/admin/locations/{}", location.id);

    let upload = || {
        app.put(&path)
            .acting_as(&admin)
            .attach("image", Attachment::fake_image("cover.png", 4, 4))
            .form([("name", "Renamed"), ("address", "1 New Street")])
    };

    upload().await.assert_redirect_to(path.as_str());
    let first = Media::query().first_or_fail().await?;

    upload().await.assert_redirect_to(path.as_str());
    let second = Media::query().first_or_fail().await?;
    app.assert_database_count("media", 1).await;
    disk.assert_missing(&first.path).await;
    disk.assert_exists(&second.path).await;

    app.put(&path)
        .acting_as(&admin)
        .form([
            ("name", "Renamed"),
            ("address", "1 New Street"),
            ("remove_image", "true"),
        ])
        .await
        .assert_redirect_to(path.as_str());
    app.assert_database_empty("media").await;
    disk.assert_missing(&second.path).await;
    assert_eq!(Location::find_or_fail(location.id).await?.image_url, None);

    upload().await.assert_redirect_to(path.as_str());
    let third = Media::query().first_or_fail().await?;
    app.delete(&path)
        .acting_as(&admin)
        .await
        .assert_redirect_to("/admin?tab=locations");
    app.assert_model_missing(&location).await;
    app.assert_database_empty("media").await;
    disk.assert_missing(&third.path).await;

    Ok(())
}

#[laravel::test]
async fn manufacturers_need_a_unique_name_and_sensible_years(app: Application) -> laravel::Result<()> {
    let admin = User::factory().admin().create().await?;
    let nintendo = MachineManufacturer::factory().create().name("Nintendo").await?;

    app.post("/admin/manufacturers")
        .acting_as(&admin)
        .form([
            ("name", "Nintendo"),
            ("active_year_start", "1889"),
            ("active_year_end", "3000"),
        ])
        .await
        .assert_invalid(&["name", "active_year_start", "active_year_end"]);
    app.post("/admin/manufacturers")
        .acting_as(&admin)
        .form([
            ("name", "Sega"),
            ("active_year_start", "1990"),
            ("active_year_end", "1980"),
        ])
        .await
        .assert_invalid(&["active_year_end"]);

    app.put(format!("/admin/manufacturers/{}", nintendo.id))
        .acting_as(&admin)
        .form([("name", "Nintendo"), ("active_year_start", "1970")])
        .await
        .assert_valid(&["name"])
        .assert_redirect_to(format!("/admin/manufacturers/{}", nintendo.id));
    assert_eq!(
        MachineManufacturer::find_or_fail(nintendo.id).await?.active_year_start,
        1970
    );

    Ok(())
}

#[laravel::test]
async fn manufacturers_with_machines_cannot_be_deleted(app: Application) -> laravel::Result<()> {
    let admin = User::factory().admin().create().await?;
    let manufacturer = MachineManufacturer::factory().create().await?;
    let machine = Machine::factory()
        .for_(Machine::manufacturer, &manufacturer)
        .create()
        .await?;
    let path = format!("/admin/manufacturers/{}", manufacturer.id);

    app.delete(&path)
        .acting_as(&admin)
        .await
        .assert_redirect_to(path.as_str())
        .assert_session_present("error_status");
    app.assert_model_exists(&manufacturer).await;

    app.delete(format!("/admin/machines/{}", machine.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to("/admin?tab=machines");
    app.delete(&path)
        .acting_as(&admin)
        .await
        .assert_redirect_to("/admin/manufacturers");
    app.assert_model_missing(&manufacturer).await;

    Ok(())
}

#[laravel::test]
async fn mappings_can_be_deactivated_and_removed_but_not_duplicated(app: Application) -> laravel::Result<()> {
    let admin = User::factory().admin().create().await?;
    let mapping = LocationMachine::factory().create().label("Back Wall").await?;
    let path = format!("/admin/location-machines/{}", mapping.id);
    let location = format!("/admin/locations/{}", mapping.location_id);
    let input = json!({
        "location_id": mapping.location_id,
        "machine_id": mapping.machine_id,
        "label": "Back Wall",
        "is_active": false,
        "notes": null,
    });

    app.post("/admin/location-machines")
        .acting_as(&admin)
        .json(input.clone())
        .await
        .assert_invalid(&["label"]);

    app.put(&path)
        .acting_as(&admin)
        .json(input)
        .await
        .assert_redirect_to(location.as_str());
    assert!(!LocationMachine::find_or_fail(mapping.id).await?.is_active);

    app.delete(&path)
        .acting_as(&admin)
        .await
        .assert_redirect_to(location.as_str());
    app.assert_model_missing(&mapping).await;

    Ok(())
}
