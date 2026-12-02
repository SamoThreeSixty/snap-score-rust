use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("media", |table| {
            table.id();
            table.morphs("model");
            table.string("collection_name");
            table.string("disk");
            table.string("path");
            table.string("original_name").nullable();
            table.string("mime_type").nullable();
            table.big_integer("size").nullable();
            table.timestamps();

            table.index(["collection_name", "model_type", "model_id"]);
        })
        .await
}
