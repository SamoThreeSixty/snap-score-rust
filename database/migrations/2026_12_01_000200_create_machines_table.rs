use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("machines", |table| {
            table.id();
            table.string("name");
            table.string("game_title");
            table
                .foreign_id("machine_manufacturer_id")
                .nullable()
                .constrained()
                .restrict_on_delete();
            table.small_integer("year_of_manufacture").nullable();
            table.text("description").nullable();
            table.string("image_url").length(2048).nullable();
            table.timestamps();
        })
        .await
}
