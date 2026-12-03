use app::models::User;
use laravel::testing::prelude::*;

async fn take(tag: &str) -> laravel::Result<()> {
    let tag = tag.to_owned();
    User::factory()
        .state(move |user, _| user.username(tag.clone()))
        .create()
        .await?;

    Ok(())
}

async fn tag_for(name: &str, email: &str) -> laravel::Result<Option<String>> {
    User::available_username(name, email).await
}

#[laravel::test]
async fn tags_come_from_the_first_three_letters_of_the_name(_app: Application) -> laravel::Result<()> {
    assert_eq!(tag_for("Ada Lovelace", "x@example.com").await?.as_deref(), Some("ADA"));
    assert_eq!(tag_for("al b", "x@example.com").await?.as_deref(), Some("ALB"));
    assert_eq!(tag_for("R2-D2", "x@example.com").await?.as_deref(), Some("R2D"));

    Ok(())
}

#[laravel::test]
async fn short_names_are_padded_with_x(_app: Application) -> laravel::Result<()> {
    assert_eq!(tag_for("Jo", "x@example.com").await?.as_deref(), Some("JOX"));
    assert_eq!(tag_for("Q", "x@example.com").await?.as_deref(), Some("QXX"));

    Ok(())
}

#[laravel::test]
async fn names_without_ascii_letters_fall_back_to_the_email(_app: Application) -> laravel::Result<()> {
    assert_eq!(tag_for("李雷", "lilei@example.com").await?.as_deref(), Some("LIL"));
    assert_eq!(tag_for("", "zed@example.com").await?.as_deref(), Some("ZED"));
    assert_eq!(tag_for("???", "!!!@example.com").await?.as_deref(), Some("PLR"));

    Ok(())
}

#[laravel::test]
async fn a_taken_tag_moves_on_to_one_digit_then_two(_app: Application) -> laravel::Result<()> {
    take("ADA").await?;
    assert_eq!(tag_for("Ada", "x@example.com").await?.as_deref(), Some("AD0"));

    for digit in 0..=9 {
        take(&format!("AD{digit}")).await?;
    }
    assert_eq!(tag_for("Ada", "x@example.com").await?.as_deref(), Some("A00"));

    take("A00").await?;
    take("A01").await?;
    assert_eq!(tag_for("Ada", "x@example.com").await?.as_deref(), Some("A02"));

    Ok(())
}

#[laravel::test]
async fn one_letter_names_skip_straight_to_two_digits(_app: Application) -> laravel::Result<()> {
    take("QXX").await?;

    assert_eq!(tag_for("Q", "x@example.com").await?.as_deref(), Some("Q00"));

    Ok(())
}

#[laravel::test]
async fn no_tag_is_offered_once_every_candidate_is_taken(_app: Application) -> laravel::Result<()> {
    let mut taken = vec!["ADA".to_owned()];
    taken.extend((0..=9).map(|digit| format!("AD{digit}")));
    taken.extend((0..=99).map(|number| format!("A{number:02}")));

    for tag in &taken {
        take(tag).await?;
    }

    assert_eq!(tag_for("Ada", "x@example.com").await?, None);

    Ok(())
}

#[laravel::test]
async fn offered_tags_never_duplicate_an_existing_one(_app: Application) -> laravel::Result<()> {
    for _ in 0..15 {
        let tag = tag_for("Ada Lovelace", "ada@example.com")
            .await?
            .expect("a tag is free");

        assert!(
            User::first_where(User::username.eq(&tag)).await?.is_none(),
            "{tag} was already taken"
        );

        take(&tag).await?;
    }

    Ok(())
}
