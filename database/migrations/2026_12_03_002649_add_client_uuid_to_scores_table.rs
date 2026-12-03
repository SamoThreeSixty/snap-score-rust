use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("scores", |table| {
            // Set by the browser for submissions it queued offline, so a retried upload is recognised.
            table.uuid("client_uuid").nullable();

            table.unique(["user_id", "client_uuid"]);
        })
        .await
}
