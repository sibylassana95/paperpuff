use std::time::Duration;

use chrono::Utc;
use reqwest::redirect::Policy;

use crate::domain::job::ScrapedJobPage;
use crate::error::{AppError, AppResult};
use crate::scraper::html_parser::extract_job_text_from_html;
use crate::security::url_guard::{is_non_public_ip, validate_public_job_url};

const MAX_RESPONSE_BYTES: usize = 2 * 1024 * 1024; // 2 MB
const FETCH_TIMEOUT_SECS: u64 = 15;

/// Fetches a public job posting URL safely (with SSRF checks on initial URL, DNS resolution,
/// and redirects) and returns clean extracted text.
pub async fn fetch_job_url(raw_url: &str) -> AppResult<ScrapedJobPage> {
    let initial_url = validate_public_job_url(raw_url)?;
    verify_dns_public(&initial_url).await?;

    let redirect_policy = Policy::custom(|attempt| {
        if attempt.previous().len() >= 5 {
            return attempt.error("Trop de redirections en récupérant l'offre.");
        }
        match validate_public_job_url(attempt.url().as_str()) {
            Ok(_) => attempt.follow(),
            Err(e) => attempt.error(e.to_string()),
        }
    });

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
        .redirect(redirect_policy)
        .user_agent("Mozilla/5.0 (compatible; Paperpuff/0.1)")
        .build()
        .map_err(|e| AppError::Scraper(format!("Failed to build HTTP client: {e}")))?;

    let mut response = client
        .get(initial_url.clone())
        .header(
            reqwest::header::ACCEPT,
            "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
        )
        .header(reqwest::header::ACCEPT_LANGUAGE, "en-US,en;q=0.9")
        .send()
        .await
        .map_err(|e| {
            AppError::Scraper(format!(
                "Impossible de récupérer l'offre ({e}). Tu peux coller directement la description de l'offre."
            ))
        })?;

    let final_url = response.url().to_string();
    let status = response.status();
    if !status.is_success() {
        return Err(AppError::Scraper(format!(
            "Le site d'offres a répondu HTTP {}. Certains sites bloquent la récupération automatique : copie-colle directement la description de l'offre.",
            status.as_u16()
        )));
    }

    let mut bytes = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|e| AppError::Scraper(format!("Failed while reading response body: {e}")))?
    {
        bytes.extend_from_slice(&chunk);
        if bytes.len() > MAX_RESPONSE_BYTES {
            bytes.truncate(MAX_RESPONSE_BYTES);
            break;
        }
    }

    let body = String::from_utf8_lossy(&bytes).into_owned();
    let parsed = extract_job_text_from_html(&body);

    if parsed.extracted_text.trim().len() < 40 {
        return Err(AppError::Scraper(
            "La page récupérée contient très peu de texte lisible (elle demande peut-être JavaScript ou une connexion). Colle directement la description de l'offre."
                .into(),
        ));
    }

    Ok(ScrapedJobPage {
        url: initial_url.to_string(),
        final_url,
        page_title: parsed.page_title,
        extracted_text: parsed.extracted_text,
        fetched_at: Utc::now().to_rfc3339(),
    })
}

async fn verify_dns_public(url: &url::Url) -> AppResult<()> {
    let host = url
        .host_str()
        .ok_or_else(|| AppError::Validation("URL is missing a host.".into()))?;
    let port = url.port_or_known_default().unwrap_or(443);

    let addrs = tokio::net::lookup_host((host, port)).await.map_err(|e| {
        AppError::Scraper(format!(
            "Impossible de trouver l'hôte '{host}' : {e}. Vérifie le lien ou ta connexion internet."
        ))
    })?;

    for addr in addrs {
        if is_non_public_ip(addr.ip()) {
            return Err(AppError::Security(format!(
                "Récupération bloquée vers '{host}' : l'adresse pointe vers le réseau local ou privé."
            )));
        }
    }

    Ok(())
}
