//! 会话生命周期与持久化模块。
//!
//! 目录布局：`{appConfigDir}/sessions/<session_id>/`
//!   - `session.json`：转写 / 说话人 / 分析的结构化数据
//!   - `audio.wav`：（P2 后期接入，混音音频落盘）
//!
//! 生命周期：`start_session` 建目录 + 初始化；`stop_session` 收尾写 JSON；
//! 会话与窗口解耦（关窗不结束，仅退出或手动停止才结束）。

pub mod store;
pub mod export;

use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use store::SessionStore;

/// 会话 ID（如 `sess-20260717-001`）
pub type SessionId = String;

/// 说话人快照（会话内）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpeakerSnapshot {
    pub id: String,
    pub label: String,
    pub color: String,
    pub is_self: bool,
    pub name: String,
}

/// 单段分析方向
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectionRecord {
    pub label: String,
    pub zh: String,
    pub ja: String,
}

/// 单段历次分析结果
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalysisRecord {
    pub segment_id: String,
    pub understanding: String,
    pub directions: Vec<DirectionRecord>,
    pub used_directions: Vec<String>,
    pub created_at: DateTime<Utc>,
}

/// 会话内单段转写
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SegmentRecord {
    pub id: String,
    pub speaker_id: String,
    pub ja: String,
    pub zh: Option<String>,
    pub translate_mode: Option<String>,
    pub start_ms: u64,
    pub end_ms: u64,
    pub analyses: Vec<AnalysisRecord>,
}

/// 会话完整数据（对应 session.json）
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    pub id: SessionId,
    pub start_time: DateTime<Utc>,
    pub end_time: Option<DateTime<Utc>>,
    pub speakers: Vec<SpeakerSnapshot>,
    pub segments: Vec<SegmentRecord>,
}

impl Session {
    pub fn new(id: SessionId, speakers: Vec<SpeakerSnapshot>) -> Self {
        Self {
            id,
            start_time: Utc::now(),
            end_time: None,
            speakers,
            segments: Vec::new(),
        }
    }
}

/// 会话管理器：负责会话生命周期与持久化
pub struct SessionManager {
    /// 当前活跃会话（None 表示未开始）
    current: Arc<Mutex<Option<Session>>>,
    /// 会话根目录（{appConfigDir}/sessions/）
    sessions_dir: PathBuf,
}

impl SessionManager {
    pub fn new(sessions_dir: PathBuf) -> Self {
        // 确保根目录存在
        if let Err(e) = std::fs::create_dir_all(&sessions_dir) {
            eprintln!("Failed to create sessions dir {:?}: {}", sessions_dir, e);
        }
        Self {
            current: Arc::new(Mutex::new(None)),
            sessions_dir,
        }
    }

    /// 默认目录：{appConfigDir}/utterbridge/sessions/
    pub fn default_dir() -> Result<PathBuf, String> {
        let mut p = dirs::config_dir()
            .ok_or_else(|| "Failed to get config dir".to_string())?;
        p.push("utterbridge");
        p.push("sessions");
        Ok(p)
    }

    /// 开始新会话，返回会话 ID
    pub fn start(&self, speakers: Vec<SpeakerSnapshot>) -> Result<SessionId, String> {
        let mut guard = self.current.lock().map_err(|e| e.to_string())?;
        if guard.is_some() {
            return Err("已有进行中的会话".to_string());
        }
        let id = Self::generate_session_id();
        let session = Session::new(id.clone(), speakers);
        // 创建会话目录
        let dir = self.sessions_dir.join(&id);
        std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create session dir: {}", e))?;
        *guard = Some(session);
        Ok(id)
    }

    /// 追加段到当前会话
    pub fn append_segment(&self, seg: SegmentRecord) -> Result<(), String> {
        let mut guard = self.current.lock().map_err(|e| e.to_string())?;
        if let Some(session) = guard.as_mut() {
            session.segments.push(seg);
        }
        Ok(())
    }

    /// 更新某段的中文翻译
    pub fn update_segment_zh(&self, segment_id: &str, zh: &str, mode: Option<&str>) -> Result<(), String> {
        let mut guard = self.current.lock().map_err(|e| e.to_string())?;
        if let Some(session) = guard.as_mut() {
            for seg in session.segments.iter_mut() {
                if seg.id == segment_id {
                    seg.zh = Some(zh.to_string());
                    seg.translate_mode = mode.map(|s| s.to_string());
                    break;
                }
            }
        }
        Ok(())
    }

    /// 追加分析结果到指定段
    pub fn append_analysis(&self, segment_id: &str, analysis: AnalysisRecord) -> Result<(), String> {
        let mut guard = self.current.lock().map_err(|e| e.to_string())?;
        if let Some(session) = guard.as_mut() {
            for seg in session.segments.iter_mut() {
                if seg.id == segment_id {
                    seg.analyses.push(analysis);
                    break;
                }
            }
        }
        Ok(())
    }

    /// 标记某段最新分析中的方向为已用/未用（toggle）
    pub fn toggle_direction_used(
        &self,
        segment_id: &str,
        direction_label: &str,
    ) -> Result<(), String> {
        let mut guard = self.current.lock().map_err(|e| e.to_string())?;
        if let Some(session) = guard.as_mut() {
            for seg in session.segments.iter_mut() {
                if seg.id == segment_id {
                    if let Some(latest) = seg.analyses.last_mut() {
                        if latest.used_directions.contains(&direction_label.to_string()) {
                            latest.used_directions.retain(|d| d != direction_label);
                        } else {
                            latest.used_directions.push(direction_label.to_string());
                        }
                    }
                    break;
                }
            }
        }
        Ok(())
    }

    /// 结束会话，写 session.json
    pub fn stop(&self) -> Result<Option<SessionId>, String> {
        let mut guard = self.current.lock().map_err(|e| e.to_string())?;
        if let Some(mut session) = guard.take() {
            session.end_time = Some(Utc::now());
            let id = session.id.clone();
            SessionStore::save(&self.sessions_dir, &session)?;
            Ok(Some(id))
        } else {
            Ok(None)
        }
    }

    /// 读取会话
    pub fn load(&self, id: &str) -> Result<Session, String> {
        SessionStore::load(&self.sessions_dir, id)
    }

    /// 列出所有会话 ID（按开始时间倒序，最新的在前）
    pub fn list(&self) -> Result<Vec<(SessionId, DateTime<Utc>)>, String> {
        let mut entries: Vec<(SessionId, DateTime<Utc>)> = Vec::new();
        if !self.sessions_dir.exists() {
            return Ok(entries);
        }
        let rd = std::fs::read_dir(&self.sessions_dir).map_err(|e| e.to_string())?;
        for entry in rd.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let id = match path.file_name().and_then(|n| n.to_str()) {
                Some(s) => s.to_string(),
                None => continue,
            };
            // 读 session.json 取开始时间
            if let Ok(session) = SessionStore::load(&self.sessions_dir, &id) {
                entries.push((id, session.start_time));
            }
        }
        // 按开始时间倒序
        entries.sort_by(|a, b| b.1.cmp(&a.1));
        Ok(entries)
    }

    /// 删除指定会话
    pub fn delete(&self, id: &str) -> Result<(), String> {
        let dir = self.sessions_dir.join(id);
        if dir.exists() {
            std::fs::remove_dir_all(&dir).map_err(|e| format!("Failed to delete session: {}", e))?;
        }
        Ok(())
    }

    /// 按 retention_days 清理过期会话
    pub fn cleanup(&self, retention_days: u32) -> Result<usize, String> {
        if !self.sessions_dir.exists() {
            return Ok(0);
        }
        let cutoff = Utc::now() - chrono::Duration::days(retention_days as i64);
        let mut removed = 0;
        let rd = std::fs::read_dir(&self.sessions_dir).map_err(|e| e.to_string())?;
        for entry in rd.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let id = match path.file_name().and_then(|n| n.to_str()) {
                Some(s) => s.to_string(),
                None => continue,
            };
            if let Ok(session) = SessionStore::load(&self.sessions_dir, &id) {
                if session.start_time < cutoff {
                    if std::fs::remove_dir_all(&path).is_ok() {
                        removed += 1;
                    }
                }
            }
        }
        Ok(removed)
    }

    /// 当前活跃会话的克隆（用于查询）
    pub fn current_snapshot(&self) -> Option<Session> {
        self.current.lock().ok()?.as_ref().cloned()
    }

    fn generate_session_id() -> SessionId {
        let now = chrono::Local::now();
        format!("sess-{}", now.format("%Y%m%d-%H%M%S"))
    }
}
