//! 会话导出：txt / markdown
//!
//! 格式依据：tech-design.md §3.6 导出示例
//!   - Markdown：标题 + 元信息 + 每段（说话人 / 日文 / 中文 / AI 理解 / 回复例文）
//!   - TXT：分隔符样式，字段顺序相同

use std::path::PathBuf;

use super::{SegmentRecord, Session};

/// 导出格式
#[derive(Debug, Clone, Copy)]
pub enum ExportFormat {
    Txt,
    Markdown,
}

impl ExportFormat {
    pub fn extension(&self) -> &'static str {
        match self {
            ExportFormat::Txt => "txt",
            ExportFormat::Markdown => "md",
        }
    }

    pub fn from_str(s: &str) -> Option<Self> {
        match s.to_lowercase().as_str() {
            "txt" => Some(ExportFormat::Txt),
            "md" | "markdown" => Some(ExportFormat::Markdown),
            _ => None,
        }
    }
}

/// 导出选项
pub struct ExportOptions {
    pub format: ExportFormat,
    /// 保存目录（文件名自动生成）
    pub output_dir: PathBuf,
}

/// 导出会话为文件，返回生成的文件路径
pub fn export_session(session: &Session, opts: &ExportOptions) -> Result<PathBuf, String> {
    std::fs::create_dir_all(&opts.output_dir)
        .map_err(|e| format!("Failed to create export dir: {}", e))?;

    let filename = format!("{}.{}", session.id, opts.format.extension());
    let path = opts.output_dir.join(filename);

    let content = match opts.format {
        ExportFormat::Txt => render_txt(session),
        ExportFormat::Markdown => render_markdown(session),
    };

    std::fs::write(&path, content).map_err(|e| format!("Failed to write export file: {}", e))?;
    Ok(path)
}

/// 格式化毫秒为 mm:ss 或 hh:mm:ss
fn format_timestamp(ms: u64) -> String {
    let total_secs = ms / 1000;
    let h = total_secs / 3600;
    let m = (total_secs % 3600) / 60;
    let s = total_secs % 60;
    if h > 0 {
        format!("{:02}:{:02}:{:02}", h, m, s)
    } else {
        format!("{:02}:{:02}", m, s)
    }
}

/// 说话人显示名（优先用 name，其次 label）
fn speaker_display(seg: &SegmentRecord, session: &Session) -> String {
    session
        .speakers
        .iter()
        .find(|sp| sp.id == seg.speaker_id)
        .map(|sp| {
            if sp.name.is_empty() {
                sp.label.clone()
            } else {
                sp.name.clone()
            }
        })
        .unwrap_or_else(|| seg.speaker_id.clone())
}

fn render_markdown(session: &Session) -> String {
    let mut out = String::new();
    out.push_str(&format!("# 会话记录 - {}\n\n", session.id));

    let start = session.start_time.format("%Y-%m-%d %H:%M:%S").to_string();
    out.push_str(&format!("- 开始时间：{}\n", start));
    if let Some(end) = session.end_time {
        out.push_str(&format!("- 结束时间：{}\n", end.format("%Y-%m-%d %H:%M:%S")));
    }
    let speakers_str = session
        .speakers
        .iter()
        .map(|s| s.name.clone())
        .collect::<Vec<_>>()
        .join("、");
    out.push_str(&format!("- 说话人：{}\n", speakers_str));
    out.push_str("\n---\n\n");

    for seg in &session.segments {
        let ts = format_timestamp(seg.start_ms);
        let speaker = speaker_display(seg, session);
        out.push_str(&format!("## [{}] {}\n\n", ts, speaker));
        out.push_str(&format!("**日文**：{}\n\n", seg.ja));
        if let Some(zh) = &seg.zh {
            if !zh.is_empty() {
                out.push_str(&format!("**中文**：{}\n\n", zh));
            }
        }
        if let Some(latest) = seg.analyses.last() {
            if !latest.understanding.is_empty() {
                out.push_str(&format!("**AI 理解**：{}\n\n", latest.understanding));
            }
            if !latest.directions.is_empty() {
                out.push_str("**回复例文**：\n");
                for d in &latest.directions {
                    let used_marker = if latest.used_directions.contains(&d.label) {
                        "（已用）"
                    } else {
                        ""
                    };
                    out.push_str(&format!(
                        "- {}：{} / {}{}\n",
                        d.label, d.zh, d.ja, used_marker
                    ));
                }
                out.push('\n');
            }
        }
        out.push_str("---\n\n");
    }

    out
}

fn render_txt(session: &Session) -> String {
    let mut out = String::new();
    out.push_str(&format!("=== 会话记录 - {} ===\n", session.id));

    let start = session.start_time.format("%Y-%m-%d %H:%M:%S").to_string();
    out.push_str(&format!("开始时间：{}\n", start));
    if let Some(end) = session.end_time {
        out.push_str(&format!("结束时间：{}\n", end.format("%Y-%m-%d %H:%M:%S")));
    }
    let speakers_str = session
        .speakers
        .iter()
        .map(|s| s.name.clone())
        .collect::<Vec<_>>()
        .join("、");
    out.push_str(&format!("说话人：{}\n", speakers_str));
    out.push_str("========================================\n\n");

    for seg in &session.segments {
        let ts = format_timestamp(seg.start_ms);
        let speaker = speaker_display(seg, session);
        out.push_str(&format!("[{}] {}\n", ts, speaker));
        out.push_str(&format!("日文：{}\n", seg.ja));
        if let Some(zh) = &seg.zh {
            if !zh.is_empty() {
                out.push_str(&format!("中文：{}\n", zh));
            }
        }
        out.push_str("---\n");
        if let Some(latest) = seg.analyses.last() {
            if !latest.understanding.is_empty() {
                out.push_str(&format!("AI 理解：{}\n", latest.understanding));
            }
            if !latest.directions.is_empty() {
                out.push_str("回复例文：\n");
                for d in &latest.directions {
                    let used_marker = if latest.used_directions.contains(&d.label) {
                        "（已用）"
                    } else {
                        ""
                    };
                    out.push_str(&format!(
                        "  [{}] {} / {}{}\n",
                        d.label, d.zh, d.ja, used_marker
                    ));
                }
            }
        }
        out.push_str("\n----------------------------------------\n\n");
    }

    out
}
