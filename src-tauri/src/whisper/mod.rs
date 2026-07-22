use std::path::{Path, PathBuf};
use std::sync::Mutex;

use whisper_rs::{
    FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters, WhisperState,
};

#[derive(Debug, Clone)]
pub struct WhisperConfig {
    pub model_path: PathBuf,
    pub language: Option<String>,
    pub translate: bool,
}

impl Default for WhisperConfig {
    fn default() -> Self {
        Self {
            model_path: PathBuf::from("models/ggml-tiny.bin"),
            language: Some("ja".to_string()),
            translate: false,
        }
    }
}

pub struct WhisperEngine {
    config: WhisperConfig,
    context: Option<WhisperContext>,
    state: Option<Mutex<WhisperState>>,
}

impl WhisperEngine {
    pub fn new(config: WhisperConfig) -> Result<Self, String> {
        Ok(Self {
            config,
            context: None,
            state: None,
        })
    }

    pub fn load_model(&mut self, model_path: &Path) -> Result<(), String> {
        if !model_path.exists() {
            return Err(format!(
                "Model file not found: {}",
                model_path.display()
            ));
        }

        let ctx_params = WhisperContextParameters::default();
        let ctx = WhisperContext::new_with_params(model_path, ctx_params)
            .map_err(|e| format!("Failed to load whisper model: {:?}", e))?;

        let state = ctx
            .create_state()
            .map_err(|e| format!("Failed to create whisper state: {:?}", e))?;

        self.context = Some(ctx);
        self.state = Some(Mutex::new(state));
        self.config.model_path = model_path.to_path_buf();

        Ok(())
    }

    pub fn transcribe(&self, audio_data: &[f32], sample_rate: u32) -> Result<String, String> {
        if audio_data.is_empty() {
            return Ok(String::new());
        }

        // 如果模型未加载，返回空字符串（不报错，让上层用 mock 处理）
        let state_mutex = match &self.state {
            Some(s) => s,
            None => return Ok(String::new()),
        };

        // 重采样到 16kHz（Whisper 要求）
        let pcm = if sample_rate != 16000 {
            resample_linear(audio_data, sample_rate, 16000)
        } else {
            audio_data.to_vec()
        };

        // Whisper 要求至少 0.1 秒的音频（1600 个样本）
        // 提高到 0.5 秒（8000 样本）以减少短噪声段触发幻觉
        if pcm.len() < 8000 {
            return Ok(String::new());
        }

        // 计算音频能量，如果太低直接返回空（避免幻觉）
        let energy: f32 = pcm.iter().map(|x| x * x).sum::<f32>() / pcm.len() as f32;
        if energy < 0.001 {
            return Ok(String::new());
        }

        let mut params = FullParams::new(SamplingStrategy::Greedy { best_of: 1 });
        params.set_n_threads(4);
        params.set_translate(self.config.translate);
        params.set_language(self.config.language.as_deref());
        params.set_no_context(true);
        params.set_single_segment(true);
        params.set_suppress_blank(true);
        // 降低 temperature 到 0，减少幻觉随机性
        params.set_temperature(0.0);

        let mut state = state_mutex
            .lock()
            .map_err(|e| format!("Failed to lock whisper state: {}", e))?;

        state
            .full(params, &pcm)
            .map_err(|e| format!("Whisper transcription failed: {:?}", e))?;

        // 拼接所有段的文本
        let num_segments = state.full_n_segments();
        let mut text = String::new();
        for i in 0..num_segments {
            if let Some(segment) = state.get_segment(i) {
                if let Ok(seg_text) = segment.to_str() {
                    text.push_str(seg_text);
                }
            }
        }

        let trimmed = text.trim().to_string();

        // 过滤 Whisper tiny 模型常见幻觉短语
        if is_hallucination(&trimmed) {
            return Ok(String::new());
        }

        Ok(trimmed)
    }

    pub fn is_model_loaded(&self) -> bool {
        self.context.is_some()
    }

    pub fn config(&self) -> &WhisperConfig {
        &self.config
    }
}

fn resample_linear(input: &[f32], from_rate: u32, to_rate: u32) -> Vec<f32> {
    if from_rate == to_rate {
        return input.to_vec();
    }

    let ratio = to_rate as f64 / from_rate as f64;
    let output_len = ((input.len() as f64) * ratio).round() as usize;
    let mut output = Vec::with_capacity(output_len);

    for i in 0..output_len {
        let src_pos = i as f64 / ratio;
        let src_idx = src_pos.floor() as usize;
        let frac = (src_pos - src_idx as f64) as f32;

        let s0 = input[src_idx.min(input.len() - 1)];
        let s1 = input[(src_idx + 1).min(input.len() - 1)];

        output.push(s0 * (1.0 - frac) + s1 * frac);
    }

    output
}

/// Whisper tiny 模型常见幻觉短语（日语）
/// 这些是模型在静音/噪声时反复输出的高频训练数据短语
fn is_hallucination(text: &str) -> bool {
    if text.is_empty() {
        return true;
    }

    const HALLUCINATIONS: &[&str] = &[
        "ご視聴ありがとうございました",
        "ご清聴ありがとうございました",
        "ありがとうございました",
        "ありがとうございます",
        "チャンネル登録",
        "いいね",
        "フォロー",
        "それでは",
        "はい",
        "えー",
        "あー",
        "んー",
    ];

    // 完全匹配
    if HALLUCINATIONS.contains(&text) {
        return true;
    }

    // 如果只有标点符号
    if text.chars().all(|c| c.is_whitespace() || "、。！？，．！？".contains(c)) {
        return true;
    }

    // 如果文本太短（≤3 字符）且包含幻觉关键词
    if text.len() <= 12 {
        for h in HALLUCINATIONS {
            if text.contains(h) {
                return true;
            }
        }
    }

    false
}
