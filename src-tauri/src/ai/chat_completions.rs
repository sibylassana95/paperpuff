use std::collections::HashSet;
use std::time::Duration;

use serde::Deserialize;
use serde_json::json;

use crate::ai::local_extractive::extract_job_skills_offline;
use crate::ai::provider::JobExtractionInput;
use crate::domain::job::{JobPosting, JobSkillPriority, JobSkillRequirement};
use crate::error::{AppError, AppResult};
use crate::security::url_guard::validate_provider_base_url;

// Fork local (Siby) : seul le format « Chat Completions » compatible OpenAI est conservé,
// utilisé par Ollama / LM Studio. Aucun appel vers les services cloud d'OpenAI.
const REQUEST_TIMEOUT_SECS: u64 = 120;

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawExtractedJobSkill {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub priority: String,
    #[serde(default)]
    pub context: String,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RawExtractedJob {
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub company: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub employment_type: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub requirements: Vec<String>,
    #[serde(default)]
    pub responsibilities: Vec<String>,
    #[serde(default)]
    pub required_skills: Vec<RawExtractedJobSkill>,
}

fn parse_skill_priority(raw: &str) -> JobSkillPriority {
    let lower = raw.trim().to_ascii_lowercase();
    if lower.contains("pref")
        || lower.contains("nice")
        || lower.contains("bonus")
        || lower.contains("opt")
        || lower.contains("plus")
    {
        JobSkillPriority::Preferred
    } else {
        JobSkillPriority::Core
    }
}

impl RawExtractedJob {
    pub fn into_job_posting(self, input: &JobExtractionInput) -> JobPosting {
        let description = self.description.trim().to_string();
        let requirements: Vec<String> = self
            .requirements
            .into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();
        let responsibilities: Vec<String> = self
            .responsibilities
            .into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();

        let mut seen_skills = HashSet::new();
        let mut required_skills: Vec<JobSkillRequirement> = self
            .required_skills
            .into_iter()
            .filter_map(|s| {
                let name = s.name.trim().to_string();
                if name.is_empty() || name.chars().count() > 60 {
                    return None;
                }
                if !seen_skills.insert(name.to_ascii_lowercase()) {
                    return None;
                }
                let category = if s.category.trim().is_empty() {
                    "General".to_string()
                } else {
                    s.category.trim().to_string()
                };
                Some(JobSkillRequirement {
                    name,
                    category,
                    priority: parse_skill_priority(&s.priority),
                    context: s.context.trim().to_string(),
                })
            })
            .collect();

        required_skills.sort_by_key(|s| match s.priority {
            JobSkillPriority::Core => 0u8,
            JobSkillPriority::Preferred => 1u8,
        });
        required_skills.truncate(15);

        if required_skills.is_empty() {
            required_skills = extract_job_skills_offline(
                &input.raw_text,
                &requirements,
                &responsibilities,
                &description,
            );
        }

        JobPosting {
            url: input.url.clone(),
            title: if !self.title.trim().is_empty() {
                self.title.trim().to_string()
            } else if !input.page_title.trim().is_empty() {
                input.page_title.trim().to_string()
            } else {
                "Untitled Role".to_string()
            },
            company: self.company.trim().to_string(),
            location: self.location.trim().to_string(),
            employment_type: self.employment_type.trim().to_string(),
            description,
            requirements,
            responsibilities,
            required_skills,
            fetched_at: input.fetched_at.clone(),
        }
    }
}


/// Shared OpenAI-format Chat Completions invocation used by both OpenAI (API Key) and OpenAI-Compatible providers.
pub(crate) async fn invoke_chat_completions(
    base_url: &str,
    api_key: Option<&str>,
    model: &str,
    system_prompt: &str,
    user_prompt: &str,
    use_json_response_format: bool,
) -> AppResult<String> {
    let validated = validate_provider_base_url(base_url)?;
    let endpoint = format!(
        "{}/chat/completions",
        validated.as_str().trim_end_matches('/')
    );

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
        .build()
        .map_err(|e| AppError::AiProvider(format!("Impossible d'initialiser le client HTTP : {e}")))?;

    let mut body = json!({
        "model": model,
        "temperature": 0.2,
        "messages": [
            { "role": "system", "content": system_prompt },
            { "role": "user", "content": user_prompt }
        ]
    });

    if use_json_response_format {
        body["response_format"] = json!({ "type": "json_object" });
    }

    let mut req = client
        .post(&endpoint)
        .header(reqwest::header::CONTENT_TYPE, "application/json")
        .json(&body);

    if let Some(key) = api_key.filter(|k| !k.trim().is_empty()) {
        req = req.bearer_auth(key.trim());
    }

    let resp = req.send().await.map_err(|e| {
        AppError::AiProvider(format!(
            "Impossible de joindre l'IA à {endpoint} : {e}. Vérifie qu'Ollama est lancé (ollama serve) et que le modèle est installé."
        ))
    })?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| AppError::AiProvider(format!("Lecture de la réponse de l'IA impossible : {e}")))?;

    if !status.is_success() {
        return Err(AppError::AiProvider(format!(
            "L'IA a répondu HTTP {} : {}. Vérifie le nom du modèle (ollama list).",
            status.as_u16(),
            extract_api_error_message(&text)
        )));
    }

    let parsed: serde_json::Value = serde_json::from_str(&text)
        .map_err(|e| AppError::AiProvider(format!("Réponse JSON invalide de l'IA : {e}")))?;

    parsed["choices"][0]["message"]["content"]
        .as_str()
        .map(ToString::to_string)
        .ok_or_else(|| {
            AppError::AiProvider("L'IA a renvoyé une réponse vide.".into())
        })
}

pub(crate) fn extract_api_error_message(body: &str) -> String {
    if let Ok(val) = serde_json::from_str::<serde_json::Value>(body) {
        if let Some(msg) = val
            .get("error")
            .and_then(|e| e.get("message").or(Some(e)))
            .and_then(|m| m.as_str())
        {
            return msg.to_string();
        }
        if let Some(detail) = val.get("detail").and_then(|d| d.as_str()) {
            return detail.to_string();
        }
    }
    body.chars().take(240).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn raw_extracted_job_deduplicates_sorts_and_falls_back_for_required_skills() {
        let input = JobExtractionInput {
            url: "https://example.com/jobs/1".into(),
            page_title: "Full-Stack Engineer".into(),
            raw_text: "Requirements:\n- Build services in Rust and Kubernetes.\nNice to have:\n- Redis caching.".into(),
            fetched_at: "2026-12-07T00:00:00Z".into(),
        };

        let raw_with_skills = RawExtractedJob {
            title: "Full-Stack Engineer".into(),
            company: "Acme".into(),
            required_skills: vec![
                RawExtractedJobSkill {
                    name: "Redis".into(),
                    category: "Tools & Infrastructure".into(),
                    priority: "preferred".into(),
                    context: "Redis caching.".into(),
                },
                RawExtractedJobSkill {
                    name: "Rust".into(),
                    category: "Languages".into(),
                    priority: "core".into(),
                    context: "Build services in Rust.".into(),
                },
                RawExtractedJobSkill {
                    name: "rust".into(),
                    category: "Languages".into(),
                    priority: "core".into(),
                    context: "Duplicate".into(),
                },
            ],
            ..Default::default()
        };

        let posting = raw_with_skills.into_job_posting(&input);
        assert_eq!(posting.required_skills.len(), 2);
        assert_eq!(posting.required_skills[0].name, "Rust");
        assert_eq!(posting.required_skills[0].priority, JobSkillPriority::Core);
        assert_eq!(posting.required_skills[1].name, "Redis");
        assert_eq!(posting.required_skills[1].priority, JobSkillPriority::Preferred);

        // When an LLM omits requiredSkills, offline fallback extracts them from raw_text.
        let raw_without_skills = RawExtractedJob {
            title: "Full-Stack Engineer".into(),
            company: "Acme".into(),
            ..Default::default()
        };
        let fallback_posting = raw_without_skills.into_job_posting(&input);
        let fallback_names: Vec<&str> = fallback_posting
            .required_skills
            .iter()
            .map(|s| s.name.as_str())
            .collect();
        assert!(fallback_names.contains(&"Rust"));
        assert!(fallback_names.contains(&"Kubernetes"));
        assert!(fallback_names.contains(&"Redis"));
    }
}

/// Liste les modèles disponibles sur un serveur compatible OpenAI (Ollama : `GET /v1/models`).
pub(crate) async fn list_models(base_url: &str) -> AppResult<Vec<String>> {
    let validated = validate_provider_base_url(base_url)?;
    let endpoint = format!("{}/models", validated.as_str().trim_end_matches('/'));
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(5))
        .build()
        .map_err(|e| AppError::AiProvider(format!("Impossible d'initialiser le client HTTP : {e}")))?;
    let resp = client.get(&endpoint).send().await.map_err(|_| {
        AppError::AiProvider(format!(
            "Ollama est injoignable à {endpoint}. Lance Ollama (ollama serve) puis réessaie."
        ))
    })?;
    if !resp.status().is_success() {
        return Err(AppError::AiProvider(format!(
            "Le serveur a répondu HTTP {} sur {endpoint}.",
            resp.status().as_u16()
        )));
    }
    let parsed: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| AppError::AiProvider(format!("Réponse invalide du serveur : {e}")))?;
    let mut models: Vec<String> = parsed["data"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|m| m["id"].as_str().map(ToString::to_string))
                .collect()
        })
        .unwrap_or_default();
    models.sort();
    models.dedup();
    Ok(models)
}
