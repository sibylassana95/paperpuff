use async_trait::async_trait;

use crate::ai::json_extract::parse_json_response;
use crate::ai::chat_completions::{invoke_chat_completions, RawExtractedJob};
use crate::ai::prompts::{
    build_cv_tailoring_user_prompt, build_job_extraction_user_prompt,
    build_profile_extraction_user_prompt, build_template_generation_user_prompt,
    CV_TAILORING_SYSTEM_PROMPT, JOB_EXTRACTION_SYSTEM_PROMPT, PROFILE_EXTRACTION_SYSTEM_PROMPT,
    TEMPLATE_GENERATION_SYSTEM_PROMPT,
};
use crate::ai::provider::{
    AiProvider, JobExtractionInput, ProfileExtractionInput, ProviderRuntimeConfig,
    RawExtractedProfile, RawGeneratedTemplate, RawTailoredCvOutput, TailorCvInput,
    TemplateGenerationInput,
};
use crate::domain::job::JobPosting;
use crate::domain::settings::ProviderMetadata;
use crate::error::AppResult;

const DEFAULT_BASE_URL: &str = "http://localhost:11434/v1";

/// Generic OpenAI-compatible provider supporting local servers (Ollama, LM Studio, vLLM)
/// as well as hosted compatible endpoints (OpenRouter, Groq, Together, Mistral).
pub struct OpenAiCompatibleProvider;

impl OpenAiCompatibleProvider {
    pub fn new() -> Self {
        Self
    }
}

impl Default for OpenAiCompatibleProvider {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl AiProvider for OpenAiCompatibleProvider {
    fn id(&self) -> &'static str {
        "openai-compatible"
    }

    fn metadata(&self) -> ProviderMetadata {
        ProviderMetadata {
            id: self.id().to_string(),
            name: "Ollama (local)".to_string(),
            description: "Utilise les modèles installés sur ton PC via Ollama (ou LM Studio). Rien ne quitte ta machine.".to_string(),
            default_model: "qwen2.5:7b".to_string(),
            suggested_models: vec![
                "qwen2.5:7b".to_string(),
                "llama3.1:8b".to_string(),
                "mistral".to_string(),
                "gemma3:12b".to_string(),
            ],
            requires_api_key: false,
            supports_custom_base_url: true,
            default_base_url: Some(DEFAULT_BASE_URL.to_string()),
            is_offline: false,
            oauth: None,
        }
    }

    async fn extract_job(
        &self,
        input: &JobExtractionInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<JobPosting> {
        let base_url = config.base_url.as_deref().unwrap_or(DEFAULT_BASE_URL);
        let user_prompt = build_job_extraction_user_prompt(input);

        let content = invoke_chat_completions(
            base_url,
            config.api_key.as_deref(),
            &config.model,
            JOB_EXTRACTION_SYSTEM_PROMPT,
            &user_prompt,
            true, // Ollama : mode JSON pour des réponses plus fiables
        )
        .await?;

        let raw: RawExtractedJob = parse_json_response(&content)?;
        Ok(raw.into_job_posting(input))
    }

    async fn extract_profile(
        &self,
        input: &ProfileExtractionInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawExtractedProfile> {
        let base_url = config.base_url.as_deref().unwrap_or(DEFAULT_BASE_URL);
        let user_prompt = build_profile_extraction_user_prompt(input);

        let content = invoke_chat_completions(
            base_url,
            config.api_key.as_deref(),
            &config.model,
            PROFILE_EXTRACTION_SYSTEM_PROMPT,
            &user_prompt,
            true, // Ollama : mode JSON pour des réponses plus fiables
        )
        .await?;

        parse_json_response(&content)
    }

    async fn tailor_cv(
        &self,
        input: &TailorCvInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawTailoredCvOutput> {
        let base_url = config.base_url.as_deref().unwrap_or(DEFAULT_BASE_URL);
        let user_prompt = build_cv_tailoring_user_prompt(input);

        let content = invoke_chat_completions(
            base_url,
            config.api_key.as_deref(),
            &config.model,
            CV_TAILORING_SYSTEM_PROMPT,
            &user_prompt,
            true, // Ollama : mode JSON pour des réponses plus fiables
        )
        .await?;

        parse_json_response(&content)
    }

    async fn generate_template(
        &self,
        input: &TemplateGenerationInput,
        config: &ProviderRuntimeConfig,
    ) -> AppResult<RawGeneratedTemplate> {
        let base_url = config.base_url.as_deref().unwrap_or(DEFAULT_BASE_URL);
        let user_prompt = build_template_generation_user_prompt(input);

        let content = invoke_chat_completions(
            base_url,
            config.api_key.as_deref(),
            &config.model,
            TEMPLATE_GENERATION_SYSTEM_PROMPT,
            &user_prompt,
            true, // Ollama : mode JSON pour des réponses plus fiables
        )
        .await?;

        parse_json_response(&content)
    }
}
