use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("location_machines", |table| {
            table.id();
            table.foreign_id("location_id").constrained().cascade_on_delete();
            table.foreign_id("machine_id").constrained().cascade_on_delete();
            table.string("label").nullable();
            table.boolean("is_active").default(true);
            table.text("notes").nullable();
            table.timestamps();

            table.unique(["location_id", "machine_id", "label"]);
            table.index(["location_id", "is_active"]);
        })
        .await
}
