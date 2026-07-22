pub mod prompt;

use async_trait::async_trait;
use prompt::build_messages;

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct ContextSegment {
    pub speaker_id: String,
    pub ja: String,
    pub zh: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct AnalysisRequest {
    pub context: Vec<ContextSegment>,
    pub target: ContextSegment,
    pub custom_prompt: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct DirectionResult {
    pub label: String,
    pub zh: String,
    pub ja: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct AnalysisResult {
    pub understanding: String,
    pub directions: Vec<DirectionResult>,
}

#[async_trait]
pub trait Analyzer: Send + Sync {
    async fn analyze(&self, req: AnalysisRequest) -> Result<AnalysisResult, String>;
}

pub struct CloudAnalyzer {
    provider: String,   // "cloud" 或 "ollama"
    endpoint: String,
    api_key: String,
    model: String,
    timeout_secs: u64,
}

impl CloudAnalyzer {
    pub fn new(provider: String, endpoint: String, api_key: String, model: String) -> Self {
        Self {
            provider,
            endpoint,
            api_key,
            model,
            timeout_secs: 30,
        }
    }

    pub fn is_configured(&self) -> bool {
        if self.endpoint.is_empty() {
            return false;
        }
        // Ollama 模式不需要 API Key
        if self.provider == "ollama" {
            return true;
        }
        // 云端模式需要 API Key
        !self.api_key.is_empty()
    }

    pub fn is_ollama(&self) -> bool {
        self.provider == "ollama"
    }
}

#[async_trait]
impl Analyzer for CloudAnalyzer {
    async fn analyze(&self, req: AnalysisRequest) -> Result<AnalysisResult, String> {
        if !self.is_configured() {
            return Err("LLM not configured: missing endpoint or API key".to_string());
        }

        let messages = build_messages(&req);
        let client = reqwest::Client::new();
        let url = format!("{}/chat/completions", self.endpoint.trim_end_matches('/'));

        let body = serde_json::json!({
            "model": self.model,
            "messages": messages,
            "temperature": 0.7,
            "max_tokens": 2048,
        });

        let resp = client
            .post(&url)
            .header("Content-Type", "application/json")
            .header("Authorization", format!("Bearer {}", self.api_key))
            .json(&body)
            .timeout(std::time::Duration::from_secs(self.timeout_secs))
            .send()
            .await
            .map_err(|e| format!("LLM analyze request failed: {}", e))?;

        if !resp.status().is_success() {
            let status = resp.status();
            let text = resp.text().await.unwrap_or_default();
            return Err(format!("LLM analyze HTTP {}: {}", status, text));
        }

        let json: serde_json::Value = resp
            .json()
            .await
            .map_err(|e| format!("LLM analyze parse failed: {}", e))?;

        let content = json["choices"][0]["message"]["content"]
            .as_str()
            .ok_or("LLM analyze: invalid response structure")?
            .to_string();

        // 尝试解析 JSON
        match parse_analysis_json(&content) {
            Some(result) => Ok(result),
            None => {
                // JSON 解析失败，回退为纯文本展示
                Ok(AnalysisResult {
                    understanding: content,
                    directions: vec![],
                })
            }
        }
    }
}

fn parse_analysis_json(content: &str) -> Option<AnalysisResult> {
    // 尝试从 markdown 代码块中提取 JSON
    let json_str = if content.contains("```json") {
        let start = content.find("```json")? + 7;
        let end = content[start..].find("```")? + start;
        &content[start..end]
    } else if content.contains("```") {
        let start = content.find("```")? + 3;
        let end = content[start..].find("```")? + start;
        &content[start..end]
    } else {
        content
    };

    let parsed: serde_json::Value = serde_json::from_str(json_str.trim()).ok()?;

    let understanding = parsed["understanding"]
        .as_str()
        .unwrap_or("")
        .to_string();

    let directions = parsed["directions"]
        .as_array()?
        .iter()
        .map(|d| DirectionResult {
            label: d["label"].as_str().unwrap_or("").to_string(),
            zh: d["zh"].as_str().unwrap_or("").to_string(),
            ja: d["ja"].as_str().unwrap_or("").to_string(),
        })
        .collect();

    Some(AnalysisResult { understanding, directions })
}
