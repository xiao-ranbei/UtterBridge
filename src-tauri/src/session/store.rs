//! session.json 读写

use std::path::{Path, PathBuf};

use super::Session;

/// 会话 JSON 文件名
pub const SESSION_FILE: &str = "session.json";

pub struct SessionStore;

impl SessionStore {
    /// 会话目录
    pub fn session_dir(sessions_dir: &Path, id: &str) -> PathBuf {
        sessions_dir.join(id)
    }

    /// session.json 完整路径
    pub fn session_file(sessions_dir: &Path, id: &str) -> PathBuf {
        Self::session_dir(sessions_dir, id).join(SESSION_FILE)
    }

    /// 保存会话到 session.json（pretty print）
    pub fn save(sessions_dir: &Path, session: &Session) -> Result<(), String> {
        let dir = Self::session_dir(sessions_dir, &session.id);
        std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create session dir: {}", e))?;

        let file = dir.join(SESSION_FILE);
        let json = serde_json::to_string_pretty(session)
            .map_err(|e| format!("Failed to serialize session: {}", e))?;

        // 先写临时文件再 rename，避免写一半崩溃损坏 JSON
        let tmp = dir.join(format!("{}.tmp", SESSION_FILE));
        std::fs::write(&tmp, json).map_err(|e| format!("Failed to write session tmp: {}", e))?;
        std::fs::rename(&tmp, &file).map_err(|e| format!("Failed to rename session tmp: {}", e))?;

        Ok(())
    }

    /// 读取会话
    pub fn load(sessions_dir: &Path, id: &str) -> Result<Session, String> {
        let file = Self::session_file(sessions_dir, id);
        if !file.exists() {
            return Err(format!("Session file not found: {}", file.display()));
        }
        let content = std::fs::read_to_string(&file)
            .map_err(|e| format!("Failed to read session file: {}", e))?;
        let session: Session = serde_json::from_str(&content)
            .map_err(|e| format!("Failed to parse session JSON: {}", e))?;
        Ok(session)
    }
}
