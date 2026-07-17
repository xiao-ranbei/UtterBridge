//! 密钥安全存储：基于 `keyring` crate 封装 Windows 凭据管理器。
//!
//! API Key 不再明文存入 config.json，而是通过系统凭据管理器加密存储。
//! 失败时（如系统不可用）graceful fallback：返回空字符串，由上层提示用户。

use keyring::Entry;

const SERVICE_NAME: &str = "utterbridge";

/// 密钥条目类型，用于区分不同的 API Key
#[derive(Debug, Clone, Copy)]
pub enum SecretKind {
    /// 实时翻译用的 API Key
    TranslateApiKey,
    /// LLM 分析用的 API Key
    LlmApiKey,
}

impl SecretKind {
    fn key_name(&self) -> &'static str {
        match self {
            SecretKind::TranslateApiKey => "translate_api_key",
            SecretKind::LlmApiKey => "llm_api_key",
        }
    }
}

/// 存储密钥到系统凭据管理器。空字符串会删除已有条目。
pub fn store_secret(kind: SecretKind, value: &str) -> Result<(), String> {
    let entry = Entry::new(SERVICE_NAME, kind.key_name())
        .map_err(|e| format!("Failed to create keyring entry: {}", e))?;

    if value.is_empty() {
        // 空值：尝试删除已有条目（不存在则忽略）
        match entry.delete_password() {
            Ok(_) => Ok(()),
            Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(format!("Failed to delete secret: {}", e)),
        }
    } else {
        entry
            .set_password(value)
            .map_err(|e| format!("Failed to store secret: {}", e))
    }
}

/// 从系统凭据管理器读取密钥。不存在或失败时返回空字符串（不报错）。
pub fn load_secret(kind: SecretKind) -> String {
    let entry = match Entry::new(SERVICE_NAME, kind.key_name()) {
        Ok(e) => e,
        Err(e) => {
            eprintln!("Failed to create keyring entry for {:?}: {}", kind, e);
            return String::new();
        }
    };

    match entry.get_password() {
        Ok(v) => v,
        Err(keyring::Error::NoEntry) => String::new(),
        Err(e) => {
            eprintln!("Failed to load secret for {:?}: {}", kind, e);
            String::new()
        }
    }
}
