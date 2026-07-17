use super::{AnalysisRequest, ContextSegment};
use serde_json::{json, Value};

/// 组装 OpenAI 兼容的 messages 数组
/// system: 用户自定义提示词 + 风格模板
/// user: 上下文段 + 待回复段
pub fn build_messages(req: &AnalysisRequest) -> Vec<Value> {
    let system_prompt = req.custom_prompt.as_deref().unwrap_or(DEFAULT_SYSTEM_PROMPT);

    let context_text = format_context(&req.context);
    let target_text = format_segment(&req.target, true);

    let user_prompt = format!(
        "以下是会议的上下文段落（按时间顺序）：\n\n{}\n\n\
         请针对以下最新段落，给出你的理解和 3 个不同方向的回复建议：\n\n{}\n\n\
         请以 JSON 格式返回，包含以下字段：\n\
         - understanding: 对最新段落的理解要点（中文）\n\
         - directions: 3个回复方向数组，每个包含 label(方向标签)、zh(中文回复)、ja(日文回复)\n\
         方向建议：1.确认/澄清  2.同意/补充  3.提问/深入",
        context_text, target_text
    );

    vec![
        json!({
            "role": "system",
            "content": system_prompt
        }),
        json!({
            "role": "user",
            "content": user_prompt
        }),
    ]
}

fn format_context(segments: &[ContextSegment]) -> String {
    if segments.is_empty() {
        return "（无上文）".to_string();
    }

    segments
        .iter()
        .map(|s| format_segment(s, false))
        .collect::<Vec<_>>()
        .join("\n")
}

fn format_segment(seg: &ContextSegment, is_target: bool) -> String {
    let speaker = if seg.speaker_id == "self" { "自己" } else { "对方" };
    let prefix = if is_target { "【待回复】" } else { "" };

    match &seg.zh {
        Some(zh) if !zh.is_empty() => {
            format!("{}{}（{}）：{} / {}", prefix, speaker, seg.speaker_id, seg.ja, zh)
        }
        _ => format!("{}{}（{}）：{}", prefix, speaker, seg.speaker_id, seg.ja),
    }
}

const DEFAULT_SYSTEM_PROMPT: &str = r#"你是一位专业的日语会议翻译助手。你的任务是：
1. 理解最新的日语发言内容
2. 提供 3 个不同方向的回复建议（中文为主，附日文翻译）

回复方向：
1. 确认/澄清：确认理解或请求澄清
2. 同意/补充：表示同意并补充信息
3. 提问/深入：提出问题或深入探讨

请始终以 JSON 格式返回结果，包含 understanding 和 directions 字段。"#;
