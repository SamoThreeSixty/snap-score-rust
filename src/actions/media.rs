use laravel::db::{self, Builder};
use laravel::http::UploadedFile;
use laravel::model::{MorphType, create};
use laravel::storage;

use crate::config::media::MediaDisks;
use crate::models::{Media, MediaCollection, Score};

/// Store `file` as the only item in the owner's collection, replacing what was there.
pub async fn replace(
    owner: impl Fn() -> Builder<Media>,
    directory: String,
    collection: MediaCollection,
    file: UploadedFile,
) -> laravel::Result<Media> {
    let disk = laravel::config().section::<MediaDisks>().disk(collection).to_owned();
    let path = file.store(&directory).disk(&disk).await?;

    let replaced = db::transaction(async |_| {
        let previous = owner().filter(Media::collection_name.eq(collection)).get().await?;

        for media in &previous {
            media.clone().delete().await?;
        }

        let media = create!(owner() {
            collection_name: collection,
            disk: &disk,
            path: &path,
            original_name: file.client_name(),
            mime_type: file.content_type(),
            size: i64::try_from(file.size()).unwrap_or(i64::MAX),
        })
        .await?;

        Ok((media, previous))
    })
    .await;

    match replaced {
        Ok((media, previous)) => {
            delete_files(&previous).await?;

            Ok(media)
        }
        Err(error) => {
            storage::disk(&disk)?.delete(&path).await?;

            Err(error)
        }
    }
}

/// Delete the media rows, then their files.
pub async fn discard(media: Vec<Media>) -> laravel::Result<()> {
    for item in &media {
        item.clone().delete().await?;
    }

    delete_files(&media).await
}

pub async fn for_scores(score_ids: Vec<i64>) -> laravel::Result<Vec<Media>> {
    Media::query()
        .filter(Media::model_type.eq(MorphType::of::<Score>()))
        .filter(Media::model_id.is_in(score_ids))
        .get()
        .await
}

async fn delete_files(media: &[Media]) -> laravel::Result<()> {
    for item in media {
        storage::disk(&item.disk)?.delete(&item.path).await?;
    }

    Ok(())
}
