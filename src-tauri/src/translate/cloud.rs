use async_trait::async_trait;
use super::{TranslateMode, Translator};

pub struct CloudTranslator {
    endpoint: String,
    api_key: String,
    model: String,
}

impl CloudTranslator {
    pub fn new(endpoint: String, api_key: String, model: String) -> Self {
        Self {
            endpoint,
            api_key,
            model,
        }
    }

    pub fn is_configured(&self) -> bool {
        !self.api_key.is_empty() && !self.endpoint.is_empty()
    }
}

#[async_trait]
impl Translator for CloudTranslator {
    async fn translate(&self, ja: &str) -> Result<String, String> {
        if !self.is_configured() {
            return Err("Cloud translator not configured".to_string());
        }

        let client = reqwest::Client::new();
        let url = format!("{}/chat/completions", self.endpoint.trim_end_matches('/'));

        let body = serde_json::json!({
            "model": self.model,
            "messages": [
                {
                    "role": "system",
                    "content": "You are a professional Japanese to Chinese translator. Translate the following Japanese text to simplified Chinese. Only output the translation, no explanations."
                },
                {
                    "role": "user",
                    "content": ja
                }
            ],
            "temperature": 0.1,
            "max_tokens": 1024,
        });

        let resp = client
            .post(&url)
            .header("Authorization", format!("Bearer {}", self.api_key))
            .header("Content-Type", "application/json")
            .json(&body)
            .timeout(std::time::Duration::from_secs(10))
            .send()
            .await
            .map_err(|e| format!("Cloud translate request failed: {}", e))?;

        if !resp.status().is_success() {
            return Err(format!("Cloud translate HTTP error: {}", resp.status()));
        }

        let json: serde_json::Value = resp
            .json()
            .await
            .map_err(|e| format!("Cloud translate parse failed: {}", e))?;

        let zh = json["choices"][0]["message"]["content"]
            .as_str()
            .ok_or("Cloud translate: invalid response structure")?
            .trim()
            .to_string();

        Ok(zh)
    }

    fn mode(&self) -> TranslateMode {
        TranslateMode::Cloud
    }
}
