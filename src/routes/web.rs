use laravel::auth::{Authenticate, RedirectIfAuthenticated, RequireVerifiedEmail};
use laravel::head::Head;
use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::auth::{
    password_confirmations, password_resets, registrations, sessions, social, verification,
};
use crate::http::handlers::{active_location, admin, dashboard, home, locations, passwords, profile, scores};
use crate::http::middleware::{ensure_admin, ensure_location_selected};

pub fn routes(route: &mut Router) {
    route.get("/", home::show);

    auth(route);
    player(route);

    route
        .with_head(Head::new().title("Admin"))
        .prefix("/admin")
        .middleware((Authenticate, RequireVerifiedEmail, ensure_admin))
        .group(admin);

    route.fallback(async || laravel::abort(404));
}

fn auth(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/register", registrations::create);
        route.post("/register", registrations::store);
        route.get("/login", sessions::create);
        route.post("/login", sessions::store);
        route.get("/auth/{provider}/redirect", social::redirect);
        route.get("/auth/{provider}/callback", social::callback);
        route.get("/forgot-password", password_resets::create);
        route
            .post("/forgot-password", password_resets::store)
            .middleware(Throttle::per_minute(6).bucket("password-reset-link"));
        route.get("/reset-password/{token}", password_resets::edit);
        route
            .post("/reset-password", password_resets::update)
            .middleware(Throttle::per_minute(6).bucket("password-reset"));
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/verify-email", verification::notice);
        route
            .post("/verify-email", verification::resend)
            .middleware(Throttle::per_minute(6).bucket("verification-resend"));
        route
            .get("/verify-email/{id}/{hash}", verification::verify)
            .middleware(Throttle::per_minute(6).bucket("verification-verify"));
        route.get("/confirm-password", password_confirmations::create);
        route
            .post("/confirm-password", password_confirmations::store)
            .middleware(Throttle::per_minute(6).bucket("password-confirmation"));
        route.post("/logout", sessions::destroy);
    });
}

fn player(route: &mut Router) {
    route.middleware((Authenticate, RequireVerifiedEmail)).group(|route| {
        route.get("/locations/select", locations::index);
        route.post("/locations/select/{location}", active_location::store);

        route.middleware(ensure_location_selected).group(|route| {
            route.get("/dashboard", dashboard::show);

            route.get("/profile", profile::show);
            route.patch("/profile", profile::update);
            route.delete("/profile", profile::destroy);
            route.put("/password", passwords::update);

            route.get("/scores", scores::index);
            route.post("/scores", scores::store);
        });
    });
}

fn admin(route: &mut Router) {
    route.get("/", admin::panel::show);

    route.get("/locations/{location}", admin::locations::show);
    route.post("/locations", admin::locations::store);
    route.put("/locations/{location}", admin::locations::update);
    route.delete("/locations/{location}", admin::locations::destroy);

    route.get("/machines/{machine}", admin::machines::show);
    route.post("/machines", admin::machines::store);
    route.put("/machines/{machine}", admin::machines::update);
    route.delete("/machines/{machine}", admin::machines::destroy);

    route.get("/manufacturers", admin::manufacturers::index);
    route.post("/manufacturers", admin::manufacturers::store);
    route.get("/manufacturers/{machine_manufacturer}", admin::manufacturers::show);
    route.put("/manufacturers/{machine_manufacturer}", admin::manufacturers::update);
    route.delete("/manufacturers/{machine_manufacturer}", admin::manufacturers::destroy);

    route.post("/location-machines", admin::location_machines::store);
    route.put(
        "/location-machines/{location_machine}",
        admin::location_machines::update,
    );
    route.delete(
        "/location-machines/{location_machine}",
        admin::location_machines::destroy,
    );

    route.get("/scores", admin::scores::index);
    route.post("/scores/{score}/approval", admin::score_approvals::store);
}
