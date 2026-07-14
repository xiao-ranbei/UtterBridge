use std::sync::{Arc, Mutex};
use std::sync::mpsc::{channel, Sender};

use tauri::Emitter;

mod audio;
use audio::{AudioEngine, VoiceSegment, Source};

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct WindowConfig {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub dock: String,
    pub collapsed: bool,
    pub always_on_top: bool,
    pub expanded: bool,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct OnboardingConfig {
    pub completed: bool,
    pub last_step: u32,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct AudioConfig {
    pub device_id: Option<String>,
    pub gain: f32,
    pub vad_silence_threshold: f32,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct WhisperConfig {
    pub model_path: std::path::PathBuf,
    pub model_size: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct ContextConfig {
    pub max_segments: usize,
    pub max_seconds: usize,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct UiConfig {
    pub theme: String,
    pub language: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct AppConfig {
    pub audio: AudioConfig,
    pub whisper: WhisperConfig,
    pub context: ContextConfig,
    pub window: WindowConfig,
    pub onboarding: OnboardingConfig,
    pub ui: UiConfig,
}

impl Default for WindowConfig {
    fn default() -> Self {
        Self {
            x: 1800,
            y: 50,
            width: 140,
            height: 900,
            dock: "right".to_string(),
            collapsed: false,
            always_on_top: true,
            expanded: false,
        }
    }
}

impl Default for OnboardingConfig {
    fn default() -> Self {
        Self {
            completed: false,
            last_step: 0,
        }
    }
}

impl Default for AudioConfig {
    fn default() -> Self {
        Self {
            device_id: None,
            gain: 1.0,
            vad_silence_threshold: 0.5,
        }
    }
}

impl Default for WhisperConfig {
    fn default() -> Self {
        Self {
            model_path: std::path::PathBuf::from("models"),
            model_size: "small".to_string(),
        }
    }
}

impl Default for ContextConfig {
    fn default() -> Self {
        Self {
            max_segments: 6,
            max_seconds: 120,
        }
    }
}

impl Default for UiConfig {
    fn default() -> Self {
        Self {
            theme: "system".to_string(),
            language: "zh".to_string(),
        }
    }
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            audio: AudioConfig::default(),
            whisper: WhisperConfig::default(),
            context: ContextConfig::default(),
            window: WindowConfig::default(),
            onboarding: OnboardingConfig::default(),
            ui: UiConfig::default(),
        }
    }
}

impl AppConfig {
    pub fn load() -> Result<Self, String> {
        let path = Self::config_path()?;
        if path.exists() {
            let content = std::fs::read_to_string(&path).map_err(|e| e.to_string())?;
            let mut config: Self = serde_json::from_str(&content).map_err(|e| e.to_string())?;
            config = Self::merge_defaults(config);
            Ok(config)
        } else {
            Ok(Self::default())
        }
    }

    pub fn save(&self) -> Result<(), String> {
        let path = Self::config_path()?;
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let content = serde_json::to_string_pretty(self).map_err(|e| e.to_string())?;
        std::fs::write(path, content).map_err(|e| e.to_string())?;
        Ok(())
    }

    fn config_path() -> Result<std::path::PathBuf, String> {
        let mut path = dirs::config_dir()
            .ok_or_else(|| "Failed to get config dir".to_string())?;
        path.push("utterbridge");
        path.push("config.json");
        Ok(path)
    }

    fn merge_defaults(mut config: Self) -> Self {
        let defaults = Self::default();
        if config.audio.device_id.is_none() {
            config.audio.device_id = defaults.audio.device_id;
        }
        config
    }
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct Segment {
    pub id: String,
    pub speaker_id: String,
    pub ja: String,
    pub zh: Option<String>,
    pub start_time_ms: u64,
    pub end_time_ms: u64,
    pub status: String,
}

pub struct AppState {
    pub config: Arc<Mutex<AppConfig>>,
    pub is_recording: Arc<Mutex<bool>>,
    pub audio_engine: Arc<Mutex<AudioEngine>>,
    pub segment_sender: Arc<Mutex<Sender<Segment>>>,
}

impl AppState {
    pub fn new(config: AppConfig) -> Self {
        let (sender, _receiver) = channel();
        Self {
            config: Arc::new(Mutex::new(config)),
            is_recording: Arc::new(Mutex::new(false)),
            audio_engine: Arc::new(Mutex::new(AudioEngine::new())),
            segment_sender: Arc::new(Mutex::new(sender)),
        }
    }
}

fn mock_transcribe(_segment: &VoiceSegment) -> String {
    let phrases = [
        "こんにちは、よろしくお願いします。",
        "今日のミーティングは何時からですか？",
        "プロジェクトの進捗を確認したいです。",
        "この機能はいつリリースされますか？",
        "問題が発生したので対応をお願いします。",
        "データの分析結果を共有します。",
        "次のステップについて議論しましょう。",
        "仕様変更の可能性はありますか？",
        "予算の範囲内で対応可能ですか？",
        "来週の予定を調整します。",
    ];
    phrases[rand::random::<usize>() % phrases.len()].to_string()
}

#[tauri::command]
async fn start_session(state: tauri::State<'_, AppState>, app_handle: tauri::AppHandle) -> Result<bool, String> {
    let mut recording = state.is_recording.lock().map_err(|e| e.to_string())?;
    if *recording {
        return Ok(true);
    }
    *recording = true;

    let segment_sender = state.segment_sender.clone();
    let app_handle_clone = app_handle.clone();

    let mut audio_engine = state.audio_engine.lock().map_err(|e| e.to_string())?;
    audio_engine.start(move |voice_segment| {
        let ja_text = mock_transcribe(&voice_segment);
        let speaker_id = match voice_segment.source {
            Source::Microphone => "self".to_string(),
            Source::System => "other".to_string(),
        };

        let segment = Segment {
            id: format!("seg-{}", rand::random::<u64>()),
            speaker_id,
            ja: ja_text,
            zh: None,
            start_time_ms: voice_segment.timestamp_ms,
            end_time_ms: voice_segment.timestamp_ms + voice_segment.duration_ms,
            status: "recognized".to_string(),
        };

        let _ = segment_sender.lock().map(|s| s.send(segment.clone()));
        let _ = app_handle_clone.emit("segment", segment);
    })?;

    let _ = app_handle.emit("status", "recording");

    Ok(true)
}

#[tauri::command]
async fn stop_session(state: tauri::State<'_, AppState>, app_handle: tauri::AppHandle) -> Result<bool, String> {
    let mut recording = state.is_recording.lock().map_err(|e| e.to_string())?;
    if !*recording {
        return Ok(true);
    }
    *recording = false;

    let mut audio_engine = state.audio_engine.lock().map_err(|e| e.to_string())?;
    audio_engine.stop();

    let _ = app_handle.emit("status", "idle");

    Ok(true)
}

#[tauri::command]
async fn is_recording(state: tauri::State<'_, AppState>) -> Result<bool, String> {
    let recording = state.is_recording.lock().map_err(|e| e.to_string())?;
    Ok(*recording)
}

#[tauri::command]
async fn get_config(state: tauri::State<'_, AppState>) -> Result<AppConfig, String> {
    let config = state.config.lock().map_err(|e| e.to_string())?;
    Ok(config.clone())
}

#[tauri::command]
async fn save_config(state: tauri::State<'_, AppState>, config: AppConfig) -> Result<bool, String> {
    let mut current = state.config.lock().map_err(|e| e.to_string())?;
    *current = config.clone();
    current.save().map_err(|e| e.to_string())?;
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt()
        .with_max_level(tracing::Level::INFO)
        .init();

    let config = match AppConfig::load() {
        Ok(c) => c,
        Err(e) => {
            eprintln!("Failed to load config: {}", e);
            AppConfig::default()
        }
    };

    tauri::Builder::default()
        .manage(AppState::new(config))
        .invoke_handler(tauri::generate_handler![
            start_session,
            stop_session,
            is_recording,
            get_config,
            save_config,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
