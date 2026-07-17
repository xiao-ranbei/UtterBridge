use std::collections::HashMap;
use async_trait::async_trait;
use super::{TranslateMode, Translator};

pub struct GlossaryTranslator {
    entries: HashMap<String, String>,
}

impl GlossaryTranslator {
    pub fn new() -> Self {
        let mut entries = HashMap::new();
        // 常用日语会议词汇
        let default_entries = [
            ("こんにちは", "你好"),
            ("よろしくお願いします", "请多关照"),
            ("ありがとうございます", "非常感谢"),
            ("すみません", "不好意思"),
            ("はい", "是"),
            ("いいえ", "不是"),
            ("会議", "会议"),
            ("プロジェクト", "项目"),
            ("進捗", "进度"),
            ("問題", "问题"),
            ("対応", "应对/处理"),
            ("確認", "确认"),
            ("共有", "共享"),
            ("提案", "提案"),
            ("質問", "提问"),
            ("回答", "回答"),
            ("説明", "说明"),
            ("資料", "资料"),
            ("データ", "数据"),
            ("分析", "分析"),
            ("結果", "结果"),
            ("予定", "计划/预定"),
            ("来週", "下周"),
            ("今日", "今天"),
            ("明日", "明天"),
            ("開始", "开始"),
            ("終了", "结束"),
            ("保留", "保留"),
            ("承知いたしました", "我知道了"),
            ("お疲れ様です", "辛苦了"),
            ("失礼します", "打扰了"),
            ("お願いします", "拜托了"),
            ("大丈夫です", "没问题"),
            ("了解しました", "了解了"),
            ("リリース", "发布"),
            ("バグ", "bug"),
            ("フィードバック", "反馈"),
            ("スケジュール", "日程"),
            ("デザイン", "设计"),
            ("テスト", "测试"),
            ("レビュー", "审查"),
            ("ミーティング", "会议"),
            ("タスク", "任务"),
            ("優先", "优先"),
            ("期限", "截止日期"),
            ("機能", "功能"),
            ("仕様", "规格"),
            ("変更", "变更"),
            ("追加", "追加"),
            ("削除", "删除"),
        ];

        for (ja, zh) in default_entries {
            entries.insert(ja.to_string(), zh.to_string());
        }

        Self { entries }
    }
}

#[async_trait]
impl Translator for GlossaryTranslator {
    async fn translate(&self, ja: &str) -> Result<String, String> {
        let ja_trimmed = ja.trim();
        if ja_trimmed.is_empty() {
            return Ok(String::new());
        }

        // 尝试精确匹配
        if let Some(zh) = self.entries.get(ja_trimmed) {
            return Ok(zh.clone());
        }

        // 分词匹配：对文本中出现的已知词汇进行替换
        let mut result = ja_trimmed.to_string();
        let mut found_any = false;

        for (ja_word, zh_word) in &self.entries {
            if result.contains(ja_word.as_str()) {
                result = result.replace(ja_word, zh_word);
                found_any = true;
            }
        }

        if found_any {
            Ok(result)
        } else {
            // 完全找不到，返回原文作为最后兜底
            Ok(ja_trimmed.to_string())
        }
    }

    fn mode(&self) -> TranslateMode {
        TranslateMode::Glossary
    }
}

impl Default for GlossaryTranslator {
    fn default() -> Self {
        Self::new()
    }
}
