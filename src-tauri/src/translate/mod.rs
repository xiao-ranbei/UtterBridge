pub mod cloud;
pub mod glossary;

use async_trait::async_trait;

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum TranslateMode {
    Cloud,
    Nllb,
    Glossary,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct TranslationResult {
    pub zh: String,
    pub mode: TranslateMode,
}

#[async_trait]
pub trait Translator: Send + Sync {
    async fn translate(&self, ja: &str) -> Result<String, String>;
    fn mode(&self) -> TranslateMode;
}

pub struct TranslateService {
    cloud: Option<Box<dyn Translator>>,
    nllb: Option<Box<dyn Translator>>,
    glossary: Box<dyn Translator>,
}

impl TranslateService {
    pub fn new(
        cloud: Option<Box<dyn Translator>>,
        nllb: Option<Box<dyn Translator>>,
        glossary: Box<dyn Translator>,
    ) -> Self {
        Self { cloud, nllb, glossary }
    }

    pub async fn translate(&self, ja: &str) -> TranslationResult {
        // 第一级：云端翻译
        if let Some(cloud) = &self.cloud {
            match cloud.translate(ja).await {
                Ok(zh) if !zh.is_empty() => {
                    return TranslationResult { zh, mode: TranslateMode::Cloud };
                }
                _ => {}
            }
        }

        // 第二级：NLLB 离线翻译
        if let Some(nllb) = &self.nllb {
            match nllb.translate(ja).await {
                Ok(zh) if !zh.is_empty() => {
                    return TranslationResult { zh, mode: TranslateMode::Nllb };
                }
                _ => {}
            }
        }

        // 第三级：词库查词兜底
        match self.glossary.translate(ja).await {
            Ok(zh) => TranslationResult { zh, mode: TranslateMode::Glossary },
            Err(_) => TranslationResult {
                zh: String::new(),
                mode: TranslateMode::Glossary,
            },
        }
    }
}
