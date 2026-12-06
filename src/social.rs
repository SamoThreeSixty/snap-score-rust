use laravel::config::social::Credentials;
use laravel::container::singleton;
use laravel::http::client;
use laravel::prelude::*;
use serde_json::Value;

const GOOGLE_TOKEN_URL: &str = "https://oauth2.googleapis.com/token";

/// Whether the login pages offer "Continue with Google".
///
/// Google has no endpoint for checking a client's credentials, so the check trades a made-up
/// authorization code at the token endpoint: Google checks the client before the code, and its
/// error says which one it rejected. Configuration only changes on restart, so one check per
/// running application is enough.
pub struct GoogleLogin {
    pub available: bool,
}

#[singleton]
async fn google_login() -> laravel::Result<GoogleLogin> {
    let available = match laravel::config().social.client("google") {
        Some(credentials) => google_accepts(credentials).await,
        None => false,
    };

    Ok(GoogleLogin { available })
}

async fn google_accepts(credentials: &Credentials) -> bool {
    let callback = laravel::url::to(credentials.redirect.as_deref().unwrap_or("/auth/google/callback"));

    let response = client::post(GOOGLE_TOKEN_URL)
        .form([
            ("client_id", credentials.client_id.as_str()),
            ("client_secret", credentials.client_secret.as_str()),
            ("code", "snap-score-credentials-check"),
            ("grant_type", "authorization_code"),
            ("redirect_uri", callback.as_str()),
        ])
        .timeout(5.seconds())
        .await;

    let error = match response.map(|response| response.json::<Value>()) {
        Ok(Ok(body)) => body["error"].as_str().unwrap_or_default().to_owned(),
        Ok(Err(error)) => error.to_string(),
        Err(error) => error.to_string(),
    };

    match error.as_str() {
        "invalid_grant" => true,
        "invalid_client" | "unauthorized_client" | "redirect_uri_mismatch" => {
            tracing::warn!(
                reason = error,
                "Google rejected GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET, so the login pages hide \"Continue with Google\""
            );
            false
        }
        // Google being unreachable says nothing about the credentials, so keep the button.
        _ => {
            tracing::warn!(reason = error, "Couldn't check the Google credentials with Google");
            true
        }
    }
}
