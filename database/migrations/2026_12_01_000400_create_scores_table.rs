use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("scores", |table| {
            table.id();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.foreign_id("machine_id").constrained().cascade_on_delete();
            table.big_integer("score");
            table.boolean("validated").default(false);
            table
                .foreign_id("validated_by")
                .nullable()
                .references("users")
                .null_on_delete();
            table.timestamp("validated_at").nullable();
            table.timestamps();

            table.index(["machine_id", "score"]);
            table.index("validated");
        })
        .await
}
