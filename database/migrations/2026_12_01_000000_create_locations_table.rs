use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("locations", |table| {
            table.id();
            table.string("name");
            table.text("description").nullable();
            table.string("image_url").length(2048).nullable();
            table.string("address").nullable();
            table.string("city").nullable();
            table.string("country").nullable();
            table.text("notes").nullable();
            table.timestamps();
        })
        .await
}
