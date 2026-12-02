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
