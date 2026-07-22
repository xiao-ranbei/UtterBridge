use std::sync::{Arc, Mutex};
use std::sync::mpsc::{channel, Sender};

use tauri::Emitter;
use tauri::Manager;
use tauri::WindowEvent;
use tauri::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

mod audio;
mod whisper;
mod translate;
mod llm;
mod secret;
mod session;
mod tts;
use audio::{AudioEngine, Source};
use whisper::WhisperEngine;
use llm::Analyzer;

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowConfig {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub dock: String,
    pub collapsed: bool,
    pub always_on_top: bool,
    pub expanded: bool,
    /// 首次关闭窗口提示是否已展示（true=不再提示）
    #[serde(default)]
    pub first_close_hinted: bool,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OnboardingConfig {
    pub completed: bool,
    pub last_step: u32,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioConfig {
    pub device_id: Option<String>,
    pub gain: f32,
    pub vad_silence_threshold: f32,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperConfig {
    pub model_path: std::path::PathBuf,
    pub model_size: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContextConfig {
    pub max_segments: usize,
    pub max_seconds: usize,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UiConfig {
    pub theme: String,
    pub language: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranslateConfig {
    pub cloud_endpoint: String,
    #[serde(skip_serializing, default)]
    pub cloud_api_key: String,
    pub cloud_model: String,
    pub auto_translate: bool,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LlmConfig {
    /// "cloud" 或 "ollama"；ollama 模式下 api_key 可为空
    #[serde(default = "default_llm_provider")]
    pub provider: String,
    pub endpoint: String,
    #[serde(skip_serializing, default)]
    pub api_key: String,
    pub model: String,
    pub timeout_secs: u64,
    pub custom_prompt: Option<String>,
    /// P4: 自动分析开关（静音防抖 3s 后自动触发 AI 分析）
    #[serde(default)]
    pub auto_analyze: bool,
}

fn default_llm_provider() -> String {
    "cloud".to_string()
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionConfig {
    /// 会话留存天数（默认 30）
    pub retention_days: u32,
    /// 是否录制音频到 audio.wav（默认 true，需真实音频采集支持）
    pub record_audio: bool,
}

impl Default for SessionConfig {
    fn default() -> Self {
        Self {
            retention_days: 30,
            record_audio: true,
        }
    }
}

/// 全局说话人映射（跨会话生效，存于 config.json）
/// key = speaker_id（如 "self" / "other"），value = 用户自定义名称
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpeakerMap {
    pub id: String,
    pub name: String,
    pub color: String,
    pub is_self: bool,
}

impl Default for SpeakerMap {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: String::new(),
            color: "#4C8DFF".to_string(),
            is_self: false,
        }
    }
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub audio: AudioConfig,
    pub whisper: WhisperConfig,
    pub translate: TranslateConfig,
    pub llm: LlmConfig,
    pub context: ContextConfig,
    pub session: SessionConfig,
    /// 全局说话人映射（跨会话生效）
    #[serde(default)]
    pub speakers: Vec<SpeakerMap>,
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
            first_close_hinted: false,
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
            model_size: "tiny".to_string(),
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

impl Default for TranslateConfig {
    fn default() -> Self {
        Self {
            cloud_endpoint: "https://api.deepseek.com/v1".to_string(),
            cloud_api_key: String::new(),
            cloud_model: "deepseek-chat".to_string(),
            auto_translate: true,
        }
    }
}

impl Default for LlmConfig {
    fn default() -> Self {
        Self {
            provider: "cloud".to_string(),
            endpoint: "https://api.deepseek.com/v1".to_string(),
            api_key: String::new(),
            model: "deepseek-chat".to_string(),
            timeout_secs: 30,
            custom_prompt: None,
            auto_analyze: false,
        }
    }
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            audio: AudioConfig::default(),
            whisper: WhisperConfig::default(),
            translate: TranslateConfig::default(),
            llm: LlmConfig::default(),
            context: ContextConfig::default(),
            session: SessionConfig::default(),
            speakers: vec![
                SpeakerMap {
                    id: "self".to_string(),
                    name: "自己".to_string(),
                    color: "#3FC77A".to_string(),
                    is_self: true,
                },
                SpeakerMap {
                    id: "other".to_string(),
                    name: "对方".to_string(),
                    color: "#4C8DFF".to_string(),
                    is_self: false,
                },
            ],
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

#[derive(Debug, Clone, serde::Serialize)]
pub struct TranslationUpdate {
    pub id: String,
    pub zh: String,
    pub mode: translate::TranslateMode,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct AnalysisEvent {
    pub segment_id: String,
    pub result: Option<llm::AnalysisResult>,
    pub error: Option<String>,
}

/// 根据当前配置构建翻译服务（每次调用时读取最新配置，便于设置即时生效）
fn build_translate_service(config: &AppConfig) -> translate::TranslateService {
    let cloud: Option<Box<dyn translate::Translator>> = if !config.translate.cloud_api_key.is_empty() {
        Some(Box::new(translate::cloud::CloudTranslator::new(
            config.translate.cloud_endpoint.clone(),
            config.translate.cloud_api_key.clone(),
            config.translate.cloud_model.clone(),
        )))
    } else {
        None
    };
    let glossary = Box::new(translate::glossary::GlossaryTranslator::new());
    // NLLB 离线翻译器待 P2 实现
    translate::TranslateService::new(cloud, None, glossary)
}

/// 根据当前配置构建 LLM 分析器（cloud / ollama）
fn build_cloud_analyzer(config: &AppConfig) -> llm::CloudAnalyzer {
    llm::CloudAnalyzer::new(
        config.llm.provider.clone(),
        config.llm.endpoint.clone(),
        config.llm.api_key.clone(),
        config.llm.model.clone(),
    )
}

pub struct AppState {
    pub config: Arc<Mutex<AppConfig>>,
    pub is_recording: Arc<Mutex<bool>>,
    pub audio_engine: Arc<Mutex<AudioEngine>>,
    pub whisper_engine: Arc<Mutex<WhisperEngine>>,
    pub segment_sender: Arc<Mutex<Sender<Segment>>>,
    /// 当前正在进行的 LLM 分析任务句柄（用于取消）
    pub analysis_handle: Arc<Mutex<Option<tauri::async_runtime::JoinHandle<()>>>>,
    /// 会话管理器
    pub session_manager: Arc<session::SessionManager>,
    /// TTS 语音合成引擎（平台相关）
    pub tts_engine: Arc<dyn tts::TtsEngine>,
}

impl AppState {
    pub fn new(config: AppConfig) -> Self {
        let (sender, _receiver) = channel();
        let whisper_config = whisper::WhisperConfig {
            model_path: config.whisper.model_path.clone(),
            language: Some("ja".to_string()),
            translate: false,
        };
        let mut whisper_engine = WhisperEngine::new(whisper_config).unwrap();

        // 尝试从多个候选路径加载模型
        let model_name = format!("ggml-{}.bin", config.whisper.model_size);
        let model_candidates = Self::find_model_paths(&config.whisper.model_path, &model_name);

        for path in &model_candidates {
            if path.exists() {
                eprintln!("Loading whisper model from: {}", path.display());
                match whisper_engine.load_model(path) {
                    Ok(_) => {
                        eprintln!("Whisper model loaded: {}", path.display());
                        break;
                    }
                    Err(e) => eprintln!("Failed to load whisper model from {}: {}", path.display(), e),
                }
            }
        }

        if !whisper_engine.is_model_loaded() {
            eprintln!(
                "Whisper model not found. Searched paths: {:?}",
                model_candidates.iter().map(|p| p.display().to_string()).collect::<Vec<_>>()
            );
        }

        // 初始化 TTS 引擎（失败时不影响主功能，打印日志即可）
        let tts_engine: Arc<dyn tts::TtsEngine> = match tts::create_engine() {
            Ok(engine) => {
                eprintln!("TTS engine initialized");
                Arc::from(engine)
            }
            Err(e) => {
                eprintln!("TTS engine initialization failed: {}", e);
                // 使用一个空实现的兜底引擎
                Arc::new(tts::NullTtsEngine)
            }
        };

        Self {
            config: Arc::new(Mutex::new(config)),
            is_recording: Arc::new(Mutex::new(false)),
            audio_engine: Arc::new(Mutex::new(AudioEngine::new())),
            whisper_engine: Arc::new(Mutex::new(whisper_engine)),
            segment_sender: Arc::new(Mutex::new(sender)),
            analysis_handle: Arc::new(Mutex::new(None)),
            session_manager: Arc::new(session::SessionManager::new(
                session::SessionManager::default_dir().unwrap_or_else(|_| {
                    std::env::temp_dir().join("utterbridge-sessions")
                }),
            )),
            tts_engine,
        }
    }

    fn find_model_paths(config_path: &std::path::Path, model_name: &str) -> Vec<std::path::PathBuf> {
        let mut paths = Vec::new();

        // 1. 配置中的路径（可能是相对路径）
        paths.push(config_path.join(model_name));

        // 2. 可执行文件所在目录下的 models/
        if let Ok(exe) = std::env::current_exe() {
            if let Some(exe_dir) = exe.parent() {
                paths.push(exe_dir.join("models").join(model_name));
                // 也检查上级目录（dev 模式下 exe 在 src-tauri/target/debug/）
                if let Some(project_root) = exe_dir.parent().and_then(|p| p.parent()).and_then(|p| p.parent()) {
                    paths.push(project_root.join("models").join(model_name));
                }
            }
        }

        // 3. 当前工作目录
        if let Ok(cwd) = std::env::current_dir() {
            paths.push(cwd.join("models").join(model_name));
            paths.push(cwd.join(model_name));
        }

        paths
    }
}

#[tauri::command]
async fn start_session(state: tauri::State<'_, AppState>, app_handle: tauri::AppHandle) -> Result<bool, String> {
    let mut recording = state.is_recording.lock().map_err(|e| e.to_string())?;
    if *recording {
        return Ok(true);
    }
    *recording = true;

    // 启动会话：使用全局 speaker 映射作为快照（写入 session.json 在 stop 时落盘）
    let speakers: Vec<session::SpeakerSnapshot> = {
        let config = state.config.lock().map_err(|e| e.to_string())?;
        if config.speakers.is_empty() {
            // 兜底默认值
            vec![
                session::SpeakerSnapshot {
                    id: "self".to_string(),
                    label: "自己".to_string(),
                    color: "#3FC77A".to_string(),
                    is_self: true,
                    name: "自己".to_string(),
                },
                session::SpeakerSnapshot {
                    id: "other".to_string(),
                    label: "对方".to_string(),
                    color: "#4C8DFF".to_string(),
                    is_self: false,
                    name: "对方".to_string(),
                },
            ]
        } else {
            config
                .speakers
                .iter()
                .map(|s| session::SpeakerSnapshot {
                    id: s.id.clone(),
                    label: s.name.clone(),
                    color: s.color.clone(),
                    is_self: s.is_self,
                    name: s.name.clone(),
                })
                .collect()
        }
    };
    state.session_manager.start(speakers)?;

    let segment_sender = state.segment_sender.clone();
    let app_handle_clone = app_handle.clone();
    let whisper_engine = state.whisper_engine.clone();
    let config_arc = state.config.clone();
    let session_manager = state.session_manager.clone();

    let audio_engine = state.audio_engine.lock().map_err(|e| e.to_string())?;
    audio_engine.start(move |voice_segment| {
        let ja_text = {
            let whisper = whisper_engine.lock().unwrap();
            whisper
                .transcribe(&voice_segment.data, voice_segment.sample_rate)
                .unwrap_or_else(|_| "".to_string())
        };

        // 空文本不发送段
        if ja_text.trim().is_empty() {
            return;
        }

        let speaker_id = match voice_segment.source {
            Source::Microphone => "self".to_string(),
            Source::System => "other".to_string(),
        };

        let segment = Segment {
            id: format!("seg-{}", rand::random::<u64>()),
            speaker_id,
            ja: ja_text.clone(),
            zh: None,
            start_time_ms: voice_segment.timestamp_ms,
            end_time_ms: voice_segment.timestamp_ms + voice_segment.duration_ms,
            status: "recognized".to_string(),
        };

        let _ = segment_sender.lock().map(|s| s.send(segment.clone()));
        let _ = app_handle_clone.emit("segment", segment.clone());

        // 持久化到当前会话
        let record = session::SegmentRecord {
            id: segment.id.clone(),
            speaker_id: segment.speaker_id.clone(),
            ja: segment.ja.clone(),
            zh: None,
            translate_mode: None,
            start_ms: segment.start_time_ms,
            end_ms: segment.end_time_ms,
            analyses: Vec::new(),
        };
        let _ = session_manager.append_segment(record);

        // 自动翻译：读取最新配置，若启用则在后台异步翻译
        let config_snap = config_arc.lock().map(|c| c.clone()).unwrap_or_default();
        if config_snap.translate.auto_translate {
            let translate_service = build_translate_service(&config_snap);
            let app_handle_for_translate = app_handle_clone.clone();
            let segment_id = segment.id.clone();
            let ja_for_translate = ja_text.clone();
            let session_mgr = session_manager.clone();
            tauri::async_runtime::spawn(async move {
                let result = translate_service.translate(&ja_for_translate).await;
                let mode_str = match result.mode {
                    translate::TranslateMode::Cloud => "cloud",
                    translate::TranslateMode::Nllb => "nllb",
                    translate::TranslateMode::Glossary => "glossary",
                };
                // 持久化翻译结果到会话
                let _ = session_mgr.update_segment_zh(&segment_id, &result.zh, Some(mode_str));
                let _ = app_handle_for_translate.emit(
                    "segment_translation",
                    TranslationUpdate {
                        id: segment_id,
                        zh: result.zh,
                        mode: result.mode,
                    },
                );
            });
        }
    })?;

    let _ = app_handle.emit("status", "recording");
    update_tray_status(&app_handle, true);

    Ok(true)
}

#[tauri::command]
async fn stop_session(state: tauri::State<'_, AppState>, app_handle: tauri::AppHandle) -> Result<bool, String> {
    let mut recording = state.is_recording.lock().map_err(|e| e.to_string())?;
    if !*recording {
        return Ok(true);
    }
    *recording = false;

    let audio_engine = state.audio_engine.lock().map_err(|e| e.to_string())?;
    audio_engine.stop();

    // 结束当前会话，落盘 session.json
    match state.session_manager.stop() {
        Ok(Some(id)) => eprintln!("Session {} saved", id),
        Ok(None) => eprintln!("No active session to stop"),
        Err(e) => eprintln!("Failed to save session: {}", e),
    }

    let _ = app_handle.emit("status", "idle");
    update_tray_status(&app_handle, false);

    Ok(true)
}

#[tauri::command]
async fn is_recording(state: tauri::State<'_, AppState>) -> Result<bool, String> {
    let recording = state.is_recording.lock().map_err(|e| e.to_string())?;
    Ok(*recording)
}

#[tauri::command]
async fn get_config(state: tauri::State<'_, AppState>) -> Result<AppConfig, String> {
    let mut config = state.config.lock().map_err(|e| e.to_string())?.clone();
    // 从 keyring 填充 API Key（文件中不存储）
    config.translate.cloud_api_key = secret::load_secret(secret::SecretKind::TranslateApiKey);
    config.llm.api_key = secret::load_secret(secret::SecretKind::LlmApiKey);
    Ok(config)
}

#[tauri::command]
async fn save_config(state: tauri::State<'_, AppState>, config: AppConfig) -> Result<bool, String> {
    // 保存 API Key 到 keyring，失败时仅警告不阻止保存
    if let Err(e) = secret::store_secret(secret::SecretKind::TranslateApiKey, &config.translate.cloud_api_key) {
        eprintln!("Warning: failed to store translate API key: {}", e);
    }
    if let Err(e) = secret::store_secret(secret::SecretKind::LlmApiKey, &config.llm.api_key) {
        eprintln!("Warning: failed to store LLM API key: {}", e);
    }

    // 配置文件中不存储 API Key（字段已标注 #[serde(skip_serializing)]）
    let mut current = state.config.lock().map_err(|e| e.to_string())?;
    *current = config.clone();
    current.save().map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
async fn load_whisper_model(state: tauri::State<'_, AppState>, model_path: String) -> Result<bool, String> {
    let path = std::path::Path::new(&model_path);
    let mut whisper = state.whisper_engine.lock().map_err(|e| e.to_string())?;
    whisper.load_model(path)?;
    Ok(true)
}

#[tauri::command]
async fn get_whisper_status(state: tauri::State<'_, AppState>) -> Result<WhisperStatus, String> {
    let whisper = state.whisper_engine.lock().map_err(|e| e.to_string())?;
    Ok(WhisperStatus {
        model_loaded: whisper.is_model_loaded(),
        model_path: whisper.config().model_path.display().to_string(),
    })
}

#[tauri::command]
async fn translate_segment(
    state: tauri::State<'_, AppState>,
    segment_id: String,
    ja: String,
) -> Result<TranslationUpdate, String> {
    let config = state.config.lock().map_err(|e| e.to_string())?.clone();
    let service = build_translate_service(&config);
    let result = service.translate(&ja).await;
    Ok(TranslationUpdate {
        id: segment_id,
        zh: result.zh,
        mode: result.mode,
    })
}

#[tauri::command]
async fn analyze_segment(
    state: tauri::State<'_, AppState>,
    app_handle: tauri::AppHandle,
    segment_id: String,
    context: Vec<llm::ContextSegment>,
    target: llm::ContextSegment,
    custom_prompt: Option<String>,
) -> Result<bool, String> {
    let config = state.config.lock().map_err(|e| e.to_string())?.clone();
    let analyzer = build_cloud_analyzer(&config);
    if !analyzer.is_configured() {
        return Err("LLM 未配置：请在设置中填写 API Base / API Key / 模型名".to_string());
    }

    // 取消正在进行的分析
    {
        let mut handle_guard = state.analysis_handle.lock().map_err(|e| e.to_string())?;
        if let Some(handle) = handle_guard.take() {
            handle.abort();
        }
    }

    let req = llm::AnalysisRequest {
        context,
        target,
        custom_prompt: custom_prompt.or(config.llm.custom_prompt),
    };
    let seg_id = segment_id.clone();
    let session_manager = state.session_manager.clone();

    let handle = tauri::async_runtime::spawn(async move {
        let result = analyzer.analyze(req).await;
        let event = match result {
            Ok(r) => {
                // 持久化分析结果到当前会话
                let record = session::AnalysisRecord {
                    segment_id: seg_id.clone(),
                    understanding: r.understanding.clone(),
                    directions: r
                        .directions
                        .iter()
                        .map(|d| session::DirectionRecord {
                            label: d.label.clone(),
                            zh: d.zh.clone(),
                            ja: d.ja.clone(),
                        })
                        .collect(),
                    used_directions: Vec::new(),
                    created_at: chrono::Utc::now(),
                };
                let _ = session_manager.append_analysis(&seg_id, record);
                AnalysisEvent {
                    segment_id: seg_id,
                    result: Some(r),
                    error: None,
                }
            }
            Err(e) => AnalysisEvent {
                segment_id: seg_id,
                result: None,
                error: Some(e),
            },
        };
        let _ = app_handle.emit("analysis", event);
    });

    let mut handle_guard = state.analysis_handle.lock().map_err(|e| e.to_string())?;
    *handle_guard = Some(handle);

    Ok(true)
}

#[tauri::command]
async fn cancel_analysis(state: tauri::State<'_, AppState>) -> Result<bool, String> {
    let mut handle_guard = state.analysis_handle.lock().map_err(|e| e.to_string())?;
    if let Some(handle) = handle_guard.take() {
        handle.abort();
    }
    Ok(true)
}

/// 会话列表项（ID + 开始时间）
#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionListItem {
    pub id: String,
    pub start_time: chrono::DateTime<chrono::Utc>,
}

#[tauri::command]
async fn list_sessions(state: tauri::State<'_, AppState>) -> Result<Vec<SessionListItem>, String> {
    let items = state.session_manager.list()?;
    Ok(items
        .into_iter()
        .map(|(id, start_time)| SessionListItem { id, start_time })
        .collect())
}

#[tauri::command]
async fn load_session(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<session::Session, String> {
    state.session_manager.load(&id)
}

#[tauri::command]
async fn delete_session(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<bool, String> {
    state.session_manager.delete(&id)?;
    Ok(true)
}

#[tauri::command]
async fn export_session(
    state: tauri::State<'_, AppState>,
    id: String,
    format: String,
    output_dir: String,
) -> Result<String, String> {
    let session = state.session_manager.load(&id)?;
    let fmt = session::export::ExportFormat::from_str(&format)
        .ok_or_else(|| format!("Unsupported export format: {}", format))?;
    // 空目录时默认到 Documents/UtterBridge
    let out_dir = if output_dir.is_empty() {
        let mut p = dirs::document_dir()
            .ok_or_else(|| "Failed to get documents dir".to_string())?;
        p.push("UtterBridge");
        p
    } else {
        std::path::PathBuf::from(output_dir)
    };
    let opts = session::export::ExportOptions {
        format: fmt,
        output_dir: out_dir,
    };
    let path = session::export::export_session(&session, &opts)?;
    Ok(path.display().to_string())
}

#[tauri::command]
async fn toggle_direction_used(
    state: tauri::State<'_, AppState>,
    segment_id: String,
    direction_label: String,
) -> Result<bool, String> {
    state
        .session_manager
        .toggle_direction_used(&segment_id, &direction_label)?;
    Ok(true)
}

// ============ 说话人管理 ============

#[tauri::command]
async fn rename_speaker(
    state: tauri::State<'_, AppState>,
    speaker_id: String,
    name: String,
) -> Result<bool, String> {
    let mut config = state.config.lock().map_err(|e| e.to_string())?;
    let trimmed = name.trim().to_string();
    let mut found = false;
    for s in config.speakers.iter_mut() {
        if s.id == speaker_id {
            s.name = trimmed.clone();
            found = true;
            break;
        }
    }
    if !found {
        // 新增（用于拆分场景）
        config.speakers.push(SpeakerMap {
            id: speaker_id,
            name: trimmed,
            color: "#4C8DFF".to_string(),
            is_self: false,
        });
    }
    config.save().map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
async fn list_speakers(state: tauri::State<'_, AppState>) -> Result<Vec<SpeakerMap>, String> {
    let config = state.config.lock().map_err(|e| e.to_string())?;
    Ok(config.speakers.clone())
}

// ============ TTS 命令 ============

#[tauri::command]
async fn speak(
    state: tauri::State<'_, AppState>,
    text: String,
    lang: String,
) -> Result<bool, String> {
    let tts_lang = tts::TtsLang::from_str(&lang)
        .ok_or_else(|| format!("Unsupported language: {}", lang))?;
    state.tts_engine.speak(&text, tts_lang).await?;
    Ok(true)
}

#[tauri::command]
async fn stop_speaking(state: tauri::State<'_, AppState>) -> Result<bool, String> {
    state.tts_engine.stop().await?;
    Ok(true)
}

#[tauri::command]
async fn is_speaking(state: tauri::State<'_, AppState>) -> Result<bool, String> {
    Ok(state.tts_engine.is_speaking())
}

// ============ Ollama 连通性检测 ============

#[derive(Debug, Clone, serde::Serialize)]
pub struct OllamaStatus {
    pub reachable: bool,
    pub models: Vec<String>,
    pub error: Option<String>,
}

/// 检测 Ollama 服务是否可用，并返回可用模型列表
#[tauri::command]
async fn check_ollama(endpoint: String) -> Result<OllamaStatus, String> {
    let base = endpoint.trim_end_matches('/').to_string();
    let client = reqwest::Client::new();

    // 1. 检查 /api/tags 获取本地模型列表
    let tags_url = format!("{}/api/tags", base.replace("/v1", ""));
    let resp = client
        .get(&tags_url)
        .timeout(std::time::Duration::from_secs(5))
        .send()
        .await;

    match resp {
        Ok(resp) if resp.status().is_success() => {
            let json: serde_json::Value = resp.json().await.unwrap_or_default();
            let models = json["models"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| m["name"].as_str().map(String::from))
                        .collect()
                })
                .unwrap_or_default();
            Ok(OllamaStatus {
                reachable: true,
                models,
                error: None,
            })
        }
        Ok(resp) => Ok(OllamaStatus {
            reachable: false,
            models: vec![],
            error: Some(format!("HTTP {}", resp.status())),
        }),
        Err(e) => Ok(OllamaStatus {
            reachable: false,
            models: vec![],
            error: Some(format!("{}", e)),
        }),
    }
}

// ============ 音频诊断（P0 验证） ============

#[tauri::command]
async fn audio_probe() -> Result<audio::probe::AudioProbeResult, String> {
    audio::probe::probe_audio().await
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct WhisperStatus {
    pub model_loaded: bool,
    pub model_path: String,
}

// ============ 系统托盘 ============

const TRAY_ID: &str = "main-tray";
const TRAY_MENU_SHOW: &str = "tray_show";
const TRAY_MENU_TOGGLE_REC: &str = "tray_toggle_rec";
const TRAY_MENU_QUIT: &str = "tray_quit";

/// 构建托盘右键菜单
fn build_tray_menu(app: &tauri::AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let show_item = MenuItem::with_id(app, TRAY_MENU_SHOW, "显示/隐藏主窗口", true, None::<&str>)?;
    let toggle_rec_item = MenuItem::with_id(app, TRAY_MENU_TOGGLE_REC, "开始/停止录制", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, TRAY_MENU_QUIT, "退出", true, None::<&str>)?;
    Menu::with_items(app, &[&show_item, &toggle_rec_item, &sep, &quit_item])
}

/// 更新托盘 tooltip（状态图标区分）
fn update_tray_status(app: &tauri::AppHandle, is_recording: bool) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let tooltip = if is_recording {
            "UtterBridge - 录制中"
        } else {
            "UtterBridge - 空闲"
        };
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

/// 切换主窗口显示/隐藏
fn toggle_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        match window.is_visible() {
            Ok(true) => {
                let _ = window.hide();
            }
            _ => {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }
    }
}

#[tauri::command]
async fn show_main_window(app_handle: tauri::AppHandle) -> Result<bool, String> {
    if let Some(window) = app_handle.get_webview_window("main") {
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(true)
}

#[tauri::command]
async fn hide_main_window(app_handle: tauri::AppHandle) -> Result<bool, String> {
    if let Some(window) = app_handle.get_webview_window("main") {
        window.hide().map_err(|e| e.to_string())?;
    }
    Ok(true)
}

#[tauri::command]
async fn quit_app(app_handle: tauri::AppHandle) -> Result<bool, String> {
    app_handle.exit(0);
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt()
        .with_max_level(tracing::Level::INFO)
        .init();

    let mut config = match AppConfig::load() {
        Ok(c) => c,
        Err(e) => {
            eprintln!("Failed to load config: {}", e);
            AppConfig::default()
        }
    };

    // 启动时从 keyring 填充 API Key（文件中不存储密钥）
    config.translate.cloud_api_key = secret::load_secret(secret::SecretKind::TranslateApiKey);
    config.llm.api_key = secret::load_secret(secret::SecretKind::LlmApiKey);

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(AppState::new(config))
        .invoke_handler(tauri::generate_handler![
            start_session,
            stop_session,
            is_recording,
            get_config,
            save_config,
            load_whisper_model,
            get_whisper_status,
            translate_segment,
            analyze_segment,
            cancel_analysis,
            list_sessions,
            load_session,
            delete_session,
            export_session,
            toggle_direction_used,
            rename_speaker,
            list_speakers,
            speak,
            stop_speaking,
            is_speaking,
            show_main_window,
            hide_main_window,
            quit_app,
            check_ollama,
            audio_probe,
        ])
        .setup(|app| {
            // 构建系统托盘
            let menu = build_tray_menu(app.handle())?;
            let _tray = TrayIconBuilder::with_id(TRAY_ID)
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("UtterBridge - 空闲")
                .menu(&menu)
                .on_menu_event(|app, event| {
                    handle_tray_menu_event(app, &event);
                })
                .on_tray_icon_event(|tray, event| {
                    // 左键单击切换显示/隐藏
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_main_window(tray.app_handle());
                    }
                })
                .build(app)?;

            // 注册全局快捷键（on_shortcut 已自动 register，不能再调用 register 否则 panic）
            // Ctrl+Shift+R：切换录制
            // Ctrl+Shift+V：切换窗口显示/隐藏
            let shortcut_record = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyR);
            let shortcut_visibility = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyV);

            let global_shortcut = app.global_shortcut();
            global_shortcut.on_shortcut(shortcut_record, |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    let _ = app.emit("global-shortcut:toggle-recording", ());
                }
            })?;
            global_shortcut.on_shortcut(shortcut_visibility, |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    toggle_main_window(app);
                }
            })?;

            Ok(())
        })
        .on_window_event(|window, event| {
            // 拦截关闭请求：最小化到托盘而非退出
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let app = window.app_handle();

                // 检查是否需要首次关窗提示
                let (need_hint, config_arc) = {
                    let state = app.state::<AppState>();
                    let config = state.config.lock().map(|c| c.clone()).unwrap_or_default();
                    (!config.window.first_close_hinted, state.config.clone())
                };

                if need_hint {
                    let app_clone = app.clone();
                    // 首次关窗：弹出确认对话框
                    tauri::async_runtime::spawn(async move {
                        let confirmed = app_clone
                            .dialog()
                            .message("关闭窗口将最小化到系统托盘，应用仍会在后台运行。\n是否最小化到托盘？")
                            .title("UtterBridge")
                            .buttons(MessageDialogButtons::OkCancel)
                            .kind(MessageDialogKind::Info)
                            .blocking_show();
                        if confirmed {
                            // 隐藏窗口
                            if let Some(w) = app_clone.get_webview_window("main") {
                                let _ = w.hide();
                            }
                            // 标记已提示并持久化
                            if let Ok(mut config) = config_arc.lock() {
                                config.window.first_close_hinted = true;
                                let _ = config.save();
                            }
                        }
                    });
                } else {
                    // 已提示过，直接隐藏
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.hide();
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

/// 处理托盘菜单点击事件
fn handle_tray_menu_event(app: &tauri::AppHandle, event: &MenuEvent) {
    match event.id().as_ref() {
        TRAY_MENU_SHOW => {
            toggle_main_window(app);
        }
        TRAY_MENU_TOGGLE_REC => {
            // 通过 emit 事件让前端调用 start/stop_session 命令
            let _ = app.emit("tray-toggle-recording", ());
        }
        TRAY_MENU_QUIT => {
            app.exit(0);
        }
        _ => {}
    }
}
