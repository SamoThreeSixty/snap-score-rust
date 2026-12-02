use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("machine_manufacturers", |table| {
            table.id();
            table.string("name").unique();
            table.small_integer("active_year_start");
            table.small_integer("active_year_end").nullable();
            table.text("description").nullable();
            table.string("website_url").length(2048).nullable();
            table.timestamps();
        })
        .await
}
