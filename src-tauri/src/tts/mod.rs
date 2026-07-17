//! TTS 本地语音播报模块
//!
//! Windows 平台使用 PowerShell + System.Speech.Synthesis 实现 TTS
//! 优点：实现简单、不需要额外依赖、停止可靠（杀进程）
//! 后续可升级为 WinRT SpeechSynthesizer 以获得更好的性能和语音质量

use std::process::Command;
use std::sync::{Arc, Mutex};

use async_trait::async_trait;

/// TTS 语言
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TtsLang {
    Ja,
    Zh,
}

impl TtsLang {
    pub fn from_str(s: &str) -> Option<Self> {
        match s.to_lowercase().as_str() {
            "ja" | "ja-jp" | "japanese" | "日语" => Some(TtsLang::Ja),
            "zh" | "zh-cn" | "chinese" | "中文" => Some(TtsLang::Zh),
            _ => None,
        }
    }

    pub fn as_bcp47(&self) -> &'static str {
        match self {
            TtsLang::Ja => "ja-JP",
            TtsLang::Zh => "zh-CN",
        }
    }
}

/// TTS 引擎 trait
#[async_trait]
pub trait TtsEngine: Send + Sync {
    /// 朗读文本（异步，立即返回，播放在后台进行）
    async fn speak(&self, text: &str, lang: TtsLang) -> Result<(), String>;

    /// 停止当前朗读
    async fn stop(&self) -> Result<(), String>;

    /// 是否正在朗读
    fn is_speaking(&self) -> bool;

    /// 检查指定语言的语音包是否可用
    fn is_lang_available(&self, lang: TtsLang) -> bool;
}

/// PowerShell SAPI TTS 引擎（Windows）
#[cfg(windows)]
pub struct SapiTtsEngine {
    /// 当前播放的 PowerShell 进程
    play_process: Arc<Mutex<Option<std::process::Child>>>,
}

#[cfg(windows)]
impl SapiTtsEngine {
    pub fn new() -> Result<Self, String> {
        Ok(Self {
            play_process: Arc::new(Mutex::new(None)),
        })
    }

    /// 生成 PowerShell 脚本内容
    fn build_script(text: &str, lang: TtsLang) -> String {
        let lang_code = lang.as_bcp47();
        // 对文本中的单引号做转义
        let escaped_text = text.replace("'", "''");
        format!(
            r#"
Add-Type -AssemblyName System.Speech
$speak = New-Object System.Speech.Synthesis.SpeechSynthesizer
# 选择指定语言的语音
$voice = $speak.GetInstalledVoices() | Where-Object {{ $_.VoiceInfo.Culture.Name -like '{}*' }} | Select-Object -First 1
if ($voice) {{ $speak.SelectVoice($voice.VoiceInfo.Name) }}
$speak.Speak('{}')
$speak.Dispose()
"#,
            lang_code, escaped_text
        )
    }
}

#[cfg(windows)]
#[async_trait]
impl TtsEngine for SapiTtsEngine {
    async fn speak(&self, text: &str, lang: TtsLang) -> Result<(), String> {
        let text = text.trim().to_string();
        if text.is_empty() {
            return Ok(());
        }

        // 停止当前播放
        self.stop().await.ok();

        let script = Self::build_script(&text, lang);

        // 启动 PowerShell 进程
        let child = Command::new("powershell")
            .args(["-NoProfile", "-Command", &script])
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn()
            .map_err(|e| format!("Failed to start PowerShell TTS: {}", e))?;

        *self.play_process.lock().map_err(|e| e.to_string())? = Some(child);

        Ok(())
    }

    async fn stop(&self) -> Result<(), String> {
        let mut guard = self.play_process.lock().map_err(|e| e.to_string())?;
        if let Some(mut child) = guard.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        Ok(())
    }

    fn is_speaking(&self) -> bool {
        let mut guard = match self.play_process.lock() {
            Ok(g) => g,
            Err(_) => return false,
        };
        match guard.as_mut() {
            Some(child) => matches!(child.try_wait(), Ok(None)),
            None => false,
        }
    }

    fn is_lang_available(&self, _lang: TtsLang) -> bool {
        // 简化处理：Windows 通常至少有一种语音可用
        // 实际检查可以通过 PowerShell 枚举，但启动开销较大
        true
    }
}

/// 空实现 TTS 引擎（兜底，所有操作都是 no-op）
pub struct NullTtsEngine;

#[async_trait]
impl TtsEngine for NullTtsEngine {
    async fn speak(&self, _text: &str, _lang: TtsLang) -> Result<(), String> {
        Err("TTS not available on this platform".to_string())
    }

    async fn stop(&self) -> Result<(), String> {
        Ok(())
    }

    fn is_speaking(&self) -> bool {
        false
    }

    fn is_lang_available(&self, _lang: TtsLang) -> bool {
        false
    }
}

/// 创建平台默认 TTS 引擎
pub fn create_engine() -> Result<Box<dyn TtsEngine>, String> {
    #[cfg(windows)]
    {
        let engine = SapiTtsEngine::new()?;
        Ok(Box::new(engine))
    }
    #[cfg(not(windows))]
    {
        Err("TTS not supported on this platform".to_string())
    }
}
