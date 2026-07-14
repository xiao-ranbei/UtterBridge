# UtterBridge 技术设计（Tech Design）

> 配套：`requirements.md` / `plan.md` / `ui-design.md`
> 范围：技术栈选型、模块设计、数据流、关键实现细节、构建发布
> 目标平台：Windows 10 1903+ / 11，x64

---

## 1. 技术栈总览（含版本建议）

| 层 | 技术 | 版本/说明 |
|---|---|---|
| 桌面壳 | **Tauri 2.x** | 窗口/事件/打包，Rust 运行时 |
| 语言 | **Rust** (后端) + **TypeScript** (前端) | MSRV ≥ 1.77 |
| 前端框架 | **React 18 + Vite 5** | SPA，构建为静态资源由 Tauri 加载 |
| 样式 | **Tailwind CSS 3** | 原子化；毛玻璃用 `backdrop-blur` |
| 状态 | **Zustand 4** | 轻量全局 store（segments/speakers/settings） |
| 国际化 | **i18next + react-i18next**（或轻量自研字典） | zh / ja / en 三语 |
| 音频采集 | `windows` crate (WASAPI) + `cpal`(备选) | 系统回环 + 麦克风 |
| 重采样 | **`rubato`** | 任意采样率→16k 单声道 |
| 语音识别 | **`whisper-rs`**（whisper.cpp 绑定） | 本地流式日语，默认 `medium`，可切换 |
| VAD | **`silero-vad`**（或 `vad` crate） | 切句/端点检测 |
| 离线翻译 | **NLLB-200（600M 蒸馏）+ ONNX Runtime（`ort` crate）** | 离线整句日→中，CPU 可跑、常驻约 1GB；模型缺失时退化为词库查词 |
| 录音存档 | `hound` / `cpal` 写 wav（或压缩） | 会话音频落盘，支持回听重分析 |
| HTTP | **`reqwest`**（rustls, async） | LLM 调用（流式 SSE） |
| TTS | `windows` crate → WinRT `SpeechSynthesizer` | 本地日/中 |
| 配置/密钥 | `serde` + `tauri` 配置目录；密钥用 **`keyring`**（Windows 凭据管理器） | 持久化 |
| 异步 | `tokio` | 后端任务/线程池 |
| 打包 | `@tauri-apps/cli` + WiX / NSIS | msi / exe |

---

## 2. 进程与线程模型

```
┌────────────────────────────────────────────┐
│ Tauri 主进程 (Rust)                         │
│                                            │
│  ├─ AudioCapture 线程 ×2                   │
│  │    ├─ LoopbackCapture (系统声音)        │
│  │    └─ MicCapture (麦克风)              │
│  │    └─ → 各自重采样(16k mono) → 各自 VAD(打 self/other) │
│  │                                        │
│  ├─ Mixer (channel<f32>)                   │
│  │    └─ 叠加(增益) → 16k mono f32        │
│  │                                        │
│  ├─ WhisperWorker 线程                     │
│  │    └─ 语音段 → whisper-rs → 日文文本   │
│  │         └─ emit event "segment" → 前端 │
│  │                                        │
│  ├─ TranslateService (tokio async)         │
│  │    └─ 实时翻译: 云端→NLLB→词库(降级)   │
│  │         emit "segment"(zh) / "status"  │
│  ├─ LLMClient (tokio async)                │
│  │    └─ invoke "analyze" → 调 API →      │
│  │         emit event "analysis" → 前端    │
│  │                                        │
│  └─ TTSEngine (WinRT)                      │
│       └─ invoke "speak" → 合成+播放        │
└────────────────────────────────────────────┘
        ↑ Tauri events / commands ↔ 前端(React)
```

- **采集/识别**走专用 OS 线程（避免阻塞 async runtime）。
- **LLM/TTS**走 tokio async，便于超时与并发取消。
- 前后端仅通过 **Tauri commands（请求/响应）** 与 **events（推送）** 通信，不直接暴露原生对象。

---

## 3. 音频采集与混音（核心难点）

### 3.1 系统声音（WASAPI Loopback）
- 取默认**渲染**端点（`IMMDeviceEnumerator` → `eRender` → 默认），`IAudioClient::Initialize` 带 `AUDCLNT_STREAMFLAGS_LOOPBACK`。
- 以 shared 模式启动，读取 `IAudioCaptureClient` 数据包（格式通常为 48k/16k float stereo）。
- 注意：loopback 拿到的是“系统正在播放的声音”（即 Teams 对方的语音）。

### 3.2 麦克风
- 取默认**捕获**端点（`eCapture`），标准捕获方式，无 loopback 标志。

### 3.3 统一处理流水线
1. 各自解码为 f32 交叠/单声道。
2. `rubato` 重采样到 **16 kHz 单声道**（Whisper 输入要求）。
3. **分路 VAD 与音源标记**：在混音前，对系统声音、麦克风两路**分别**跑 Silero VAD；每段语音先按音源打 `self`（麦克风）/`other`（系统声音）标签，再决定是否进入 Whisper。这样初版即可天然区分自己/对方，避免混合后丢失来源。
4. Mixer：对两路做增益（用户可在设置调 `sys_gain` / `mic_gain`）后相加并软裁剪（tanh 或 clamp），合成 16k mono f32 供 Whisper 解码。
5. **TTS 回声抑制**：朗读时对自身 TTS 输出做环路静音（临时压低 loopback 增益或标记丢弃对应时段），避免朗读内容被回环再次转写。

### 3.4 终端兼容
- 个别声卡/驱动 loopback 无声 → 设置内提供设备手动选择；文档提示可用 VB-Audio 虚拟设备作为兜底。

### 3.5 录音存档（职责移至 `session` 模块）
- 混音输出落盘与按会话持久化、回听/重分析，统一由**独立 `session` 模块**负责（见 §3.6）；`audio` 仅把混音流交给 `session`。
- 相关设置（录制开关、存储路径、自动清理策略）由 `config` 提供。

---

### 3.6 会话与持久化模块（session）

- **目录布局**：`{appConfigDir}/sessions/<session_id>/`
  - `audio.wav`：混音后的会议音频（16k mono）
  - `session.json`：转写 / 说话人 / 分析的结构化数据
- **session.json 结构**（对应领域模型 §7.2）：
  ```json
  {
    "id": "sess-20260714-001",
    "startTime": "2026-07-14T10:00:00",
    "endTime": "2026-07-14T10:30:00",
    "speakers": [
      { "id": "self", "label": "自己", "color": "#3FC77A", "isSelf": true, "name": "自己" }
    ],
    "segments": [
      { "id": "seg-1", "speakerId": "other", "ja": "お疲れ様です", "zh": "辛苦了", "startMs": 0, "endMs": 3200,
        "analysis": [ { "segmentId": "seg-1", "summary": "对方在问候", "directions": [ { "title": "礼貌确认", "replyZh": "辛苦了", "replyJa": "お疲れ様です" } ] } ] }
    ]
  }
  ```
- **生命周期**：`start_session` → 建目录 / 开写；`stop_session` → 收尾写 JSON；**会话与窗口解耦**（关窗/最小化不结束，退出或「停止」才结束）。
- **默认留存**：**30 天**，按策略自动清理（设置可改）。
- **回听与重分析**：`replay()` 载入音频 + JSON；`reanalyze()` 可**独立**重跑 whisper（重新识别）/ translate（重翻译）/ llm（重分析），结果覆盖写回 `session.json`。
- **导出**：从 `session.json` 生成 txt / markdown（字段顺序见 需求 FR-08）。
- **说话人映射**：`name → 真实姓名` 存全局配置（跨会话生效）；会话内 Segment 仅引用 `speakerId`。

---

## 4. 语音识别（Whisper）

- **引擎**：`whisper-rs` 加载 `ggml` 模型（P0 先用 `whisper-small.bin` 验证，正式**默认 `whisper-medium.bin`**，设置可切换 `small`/`base` 以适配低端机）。
- **流式策略**：
  - VAD 持续检测语音活动；语音开始缓冲，静音超过阈值（如 700ms）即判定一段结束。
  - 将该段 16k mono 送入 Whisper 一次完整解码（非逐字流式，平衡延迟与准确率）。
  - 结果（日文）经 `emit("segment", ...)` 推前端。
- **语言锁定**：`whisper` 参数 `language = ja`，关闭自动检测以提速。
- **说话人初版标记**：由 §3.3 的分路 VAD 在混音前按音源标记为 `self`/`other`；精确的多人分离（diarization）留 P3。

---

## 5. LLM 服务（手动 AI 分析）

> 实时翻译（日→中）由独立 `translate` 模块负责（三级降级 + 限流队列），详见 §13.3；本节仅覆盖手动 AI 分析。

### 5.1 分析客户端（trait）
```rust
trait Analyzer {
  async fn analyze(&self, req: AnalysisRequest) -> Result<AnalysisResult>;
}
// 实现：CloudAnalyzer（DeepSeek，OpenAI 兼容）/ OllamaAnalyzer（本地）
```
- **默认 DeepSeek**：endpoint `https://api.deepseek.com/v1`，OpenAI 兼容；API Key 经 `keyring` 存 Windows 凭据管理器。
- 通过配置切换 `endpoint` / `api_key` / `model`，无需改代码。

### 5.2 分析请求结构（FR-05）
- `system`：用户自定义提示词（角色/语气/输出格式）。
- `context`：最近若干段背景（默认窗口 = 最近 6 段 ∩ 最近 2 分钟，设置可调），每段含 `speaker` + `ja` + `zh`，仅供 AI 理解背景。
- `target`：用户选中/最新段（可多段），需生成回复的部分。
- 模型输出 JSON（每个 target 段 3 个方向，结构见 §7.2 / §13.4）：
```json
{
  "results": [
    {
      "segment_id": "seg-123",
      "summary": "对方在确认本周进度",
      "directions": [
        { "title": "礼貌确认", "reply_zh": "我这边的部分已经完成。", "reply_ja": "私の担当分は完了しました。" },
        { "title": "委婉推脱", "reply_zh": "这部分可能需要再确认一下时间。", "reply_ja": "こちらはスケジュールを再確認したいです。" },
        { "title": "主动提问", "reply_zh": "下周的交付节点是怎样的？", "reply_ja": "来週の納期はいつでしょうか？" }
      ]
    }
  ]
}
```
- 多选时一次调用返回 `results` 数组（每段一个对象）；用 `response_format=json` 或 `json_schema`；解析失败则回退文本展示。三个方向须有明显差异（或取自设置中的风格模板）。

### 5.3 流式（可选）
- 云端支持 SSE 流式；前端可逐字显示例文，提升“快速响应”感。

### 5.4 触发
- 手动分析：前端点「分析」或快捷键 `Ctrl+Shift+S`（对最新段）→ `invoke("analyze", {segment_ids})` → 后端并发请求 → `emit("analysis", ...)`。
- 设置可开“自动分析”开关（默认关闭）。

---

## 6. TTS（本地语音播报）

- 使用 WinRT `Windows.Media.SpeechSynthesis.SpeechSynthesizer`：
  - 按语言选 voice：`ja-JP`（日文）、`zh-CN`（中文）。
  - `SynthesizeTextToStreamAsync` → 得到 `SpeechSynthesisStream`。
- 播放：用 `Windows.Media.Playback.MediaPlayer` 播放该流（或写出临时 wav 后播放）。
- 控制：提供 `speak(text, lang)` 与 `stop()`；朗读中按钮高亮，可中断。
- 缺语音包：启动时枚举可用 voice，缺失则 toast 提示安装对应语言包。

---

## 7. 前端架构

### 7.1 目录（同 `plan.md` 工程结构）
- `store/`：Zustand slices —— `useSegments`（段列表）、`useSpeakers`（说话人映射）、`useSettings`、`useStatus`。
- `i18n/`：`zh.ts` / `ja.ts` / `en.ts` 字典 + `useT()` hook；默认随系统区域。
- `tauri/`：`commands.ts`（`invoke` 封装）、`events.ts`（`listen` 注册）。

### 7.2 关键数据结构（前后端共享契约）
```ts
type Speaker = { id: string; label: string; color: string; isSelf: boolean; name: string };
type AnalysisDirection = { title: string; replyZh: string; replyJa: string };
type SegmentAnalysis = {
  segmentId: string;               // 对应被分析的 target 段
  summary: string;
  directions: AnalysisDirection[]; // 3 个不同方向
};
type Segment = {
  id: string; speakerId: string;
  ja: string; zh: string;             // 实时翻译，识别后即填
  analysis?: SegmentAnalysis[];       // 该段历次分析结果（可多次）
  startMs: number; endMs: number;
};
type AnalysisRequest = {
  context: Segment[];   // 上文背景
  target: Segment[];    // 待回复段（可多段，一次调用）
};
type AnalysisResult = {
  results: SegmentAnalysis[];  // 每个 target 段一段
};
```

### 7.3 事件契约（Rust → 前端）
- `segment`：`Segment`（含实时 `ja` + `zh`）
- `analysis`：`AnalysisResult`（含 `results: SegmentAnalysis[]`，可多段）
- `status`：`{ recording, llmOnline, model, translationMode: 'cloud' | 'nllb' | 'glossary' }`
- `speaker_update`：`Speaker`（重命名/拆分后广播）

### 7.4 组件（见 ui-design.md）
`FloatingWindow` / `TopBar` / `SegmentCard` / `SegmentPopup`(临时弹窗) / `AnalysisPopup` / `SpeakerLegend` / `Settings`。

---

## 8. 配置与密钥

- **普通配置**（`appConfigDir/config.json`，serde）：
  - 音频设备 ID、增益、Whisper 模型路径、LLM（endpoint/模型/超时/本地开关）、TTS 语音与语速、主题、语言、吸附边缘、提示词模板、**上下文窗口大小（段数/时长）**、**离线翻译模型（NLLB-200 ONNX）路径**、**离线术语词库路径**。
- **密钥**（API Key）：经 `keyring` 存入 **Windows 凭据管理器**，不落明文文件；读取失败提示用户去设置填写。
- 所有配置变更即时持久化，重启恢复。

---

## 9. Tauri 配置要点（`tauri.conf.json`）

```jsonc
{
  "app": { "windows": [{
    "width": 140, "height": 900,
    "alwaysOnTop": true, "decorations": false,
    "transparent": true, "resizable": true,
    "minWidth": 110, "minHeight": 600,
    "maxWidth": 200, "maxHeight": 1080
  }]},
  "permissions": ["core:event:default", "core:window:default", "core:app:default", "global-shortcut:default", "clipboard:default"]
}
```
- 毛玻璃：`transparent: true` + 前端 `backdrop-blur`；`decorations:false` 自绘标题栏（实现拖拽/置顶）。
- 贴边隐藏：前端监听窗口位置，吸附屏幕右边缘时收缩宽度（Tauri `Window` API 设置尺寸）。
- 托盘：P4 通过 `tauri-plugin-tray` 实现。

---

## 10. 性能与健壮性

| 关注点 | 措施 |
|---|---|
| 识别延迟 | VAD 短段 + Whisper small/medium；识别在独立线程，不阻塞 UI |
| 内存 | Whisper 模型常驻(~1.5G, medium) + NLLB-200 常驻(~1G, 600M)；音频环形缓冲限定长度；总内存预期 ≈ 2.5G+，低端机可降 Whisper small / 用更小 NLLB 蒸馏版 |
| 并发取消 | LLM 请求带 `tokio::JoinHandle` 可取消；切换段/停止时中止 |
| 错误 | 采集失败→红条提示；LLM 失败→重试/切本地；TTS 缺包→提示 |
| 高 DPI | Tauri 默认 DPI 感知；Tailwind 用 rem/相对单位 |

---

## 11. 构建与发布

- 开发：`tauri dev`（Vite HMR + Rust 编译）。
- 打包：`tauri build` → WiX(msi) / NSIS(exe)；建议同时出 `msi` 便于企业部署。
- 签名：CI 内用代码签名证书对安装包签名（P4）。
- 自动更新：可选 `@tauri-apps/plugin-updater`（P4）。
- Whisper 模型：首次启动引导下载或用户放置于 `models/`；不打包进安装包以减小体积。
- NLLB-200（ONNX）模型：同样首次启动引导下载或放置于 `models/`（约 600MB~1.2GB），不打包进安装包；缺失时离线翻译退化为词库查词。

---

## 12. 风险与开放问题

| 项 | 说明 / 决策建议 |
|---|---|
| Whisper 实时性 | 若 medium 卡顿，默认降 small；VAD 切短段 |
| diarization 重量 | P3 前用人工标注拆分过渡；自动分离评估 sidecar 方案 |
| WinRT TTS 播放 | 需验证 MediaPlayer 在 Tauri 窗口下的音频路由 |
| loopback 兼容性 | 提供设备选择 + 虚拟音频设备文档兜底 |
| LLM 供应商 | 默认建议 OpenAI 兼容（DeepSeek）；以用户密钥为准 |
| NLLB 离线翻译 | 质量/延迟需实测（日语→中文专有名词、长句）；必要时换更大蒸馏版或 1.2B |
| 实时翻译成本 | 每段一次云端调用，会议中调用量大；用轻量翻译模型/限流退避，或提供"仅手动翻译"开关 |
| TTS 回声抑制 | 环路静音/标记丢弃可能误伤自己说话段，需实测校准 |
| 窄条可读性 | 140px 下中文 11px 偏小，需高 DPI 适配与字号/对照密度权衡 |
| 首启体验 | 需同时下载 Whisper + NLLB 两个大模型，引导流程与体积/等待需打磨 |

---

## 13. 详细模块设计（Module Detailed Design）

> 以下为各模块的设计级接口（Rust 风格伪代码）与内部流程；实现可在保持契约前提下调整。

### 13.1 `audio` — 采集 / 分路 VAD / 混音 / 回声抑制
- **文件**：`capture.rs`（LoopbackCapture + MicCapture）、`mixer.rs`、`vad.rs`
- **核心类型**
  ```rust
  enum Source { System, Mic }
  struct VoiceSegment { source: Source, samples: Vec<f32>, start_ms: u64, end_ms: u64 }
  struct MixedFrame { samples: Vec<f32> } // 16k mono f32
  ```
- **接口**
  ```rust
  impl AudioEngine {
    fn new(cfg: &AudioConfig) -> Result<Self>;
    fn start(&mut self,
             tx_seg: Sender<VoiceSegment>,   // 送 whisper（已标 self/other）
             tx_mixed: Sender<MixedFrame>) -> Result<()>; // 送 session 落盘
    fn set_tts_active(&self, active: bool);  // 回声抑制闸门
    fn stop(&mut self);
  }
  ```
- **内部流程**
  1. 两路各自 `IAudioCaptureClient` 取包 → 解码 f32 → `rubato` 重采样 16k mono。
  2. **分路 VAD**：`vad::detect(frame)`（Silero）维护每路语音状态机；语音开始缓冲，静音超阈值（默认 700ms）切段，产出 `VoiceSegment` 并打 `source` 标签 → 送 `tx_seg`。
  3. **混音**：`mixer::mix(sys, mic, sys_gain, mic_gain)` = `(sys*g1 + mic*g2)` 后 `tanh` 软裁剪 → `MixedFrame` 送 `tx_mixed`。
  4. **回声抑制**：`set_tts_active(true)` 期间，LoopbackCapture 线程将本帧置零（避免朗读被回环再识别）。
- **错误/边界**：设备消失→重连或红条提示；首帧静音直接丢弃；增益越界 clamp。
- **配置**：`device_id_sys/mic`、`sys_gain`、`mic_gain`、`vad_silence_ms`。

### 13.2 `whisper` — 本地识别
- **文件**：`whisper/engine.rs`
- **接口**
  ```rust
  impl WhisperWorker {
    fn new(model_path: &str) -> Result<Self>;
    fn transcribe(&self, seg: &VoiceSegment) -> Result<Segment>;
  }
  ```
- **内部流程**：`whisper-rs` 加载 ggml（默认 medium）→ `language=ja`、关自动检测 → 整段解码得日文 → 组装 `Segment { id, speakerId, ja, start_ms, end_ms }`，`speakerId` 由 `seg.source` 映射（Mic→`self`，System→`other`，可经说话人映射表改写）。
- **错误/边界**：模型未加载→启动引导；解码失败→该段丢弃并记日志；长段超 whisper 上限→前置切短。
- **配置**：`model_path`、`model_size`（small/base/medium）。

### 13.3 `translate` — 实时翻译（独立模块，三级降级）
- **文件**：`translate/{mod,cloud,nllb,glossary}.rs`
- **接口**
  ```rust
  trait Translator { fn translate(&self, ja: &str) -> Result<String>; }
  struct TranslationResult { zh: String, mode: TranslateMode } // cloud | nllb | glossary
  impl TranslateService {
    fn new(cloud: Box<dyn Translator>, nllb: Option<Box<dyn Translator>>, gloss: Box<dyn Translator>) -> Self;
    async fn translate(&self, ja: &str) -> TranslationResult;
  }
  ```
- **内部流程**
  1. 入**有界队列**（`tokio::sync::Semaphore` 限并发）→ 先 `cloud.translate`；成功返 `mode=cloud`。
  2. 失败/离线→若有 `nllb` 则 `nllb.translate`，返 `mode=nllb`。
  3. 仍失败→`glossary` 词库查词，返 `mode=glossary`（可能部分）。
  4. 全程失败退避重试（指数退避，上限 3 次）；最终失败返空 `zh` + `mode=glossary` 并标记。
- **错误/边界**：限流（429）→ 退避后重排；网络抖动不阻塞后续段（每段独立）。
- **配置**：`translate_provider`（cloud/auto）、`nllb_model_path`、`glossary_path`、`manual_only`（仅手动翻译开关）。

### 13.4 `llm` — 手动 AI 分析
- **文件**：`llm/{client,prompt}.rs`
- **接口**
  ```rust
  trait Analyzer { async fn analyze(&self, req: AnalysisRequest) -> Result<AnalysisResult>; }
  // 实现：CloudAnalyzer(DeepSeek) / OllamaAnalyzer
  ```
- **内部流程**：组装 messages = `system`(用户提示词+风格模板) + `context`(历史段 ja+zh+speaker) + `target`(待回复段)；请求 `response_format=json_schema`；解析为 `AnalysisResult{results: SegmentAnalysis[]}`；解析失败→回退纯文本展示。
- **错误/边界**：超时/限流→重试或提示切 Ollama；请求带 `JoinHandle` 可取消（切换段/停止时中止）。
- **配置**：`endpoint`、`api_key`(keyring)、`model`、`timeout`、`local`（Ollama 开关）、`style_template`。

### 13.5 `tts` — 本地语音播报
- **文件**：`tts/winrt.rs`
- **接口**
  ```rust
  impl TtsEngine {
    fn speak(&self, text: &str, lang: Lang) -> Result<()>;
    fn stop(&self);
    fn on_state(&self, cb: Box<dyn Fn(bool)>); // 通知 audio 回声抑制
  }
  ```
- **内部流程**：按 `lang`（`ja-JP`/`zh-CN`）选 voice → `SynthesizeTextToStreamAsync` → `MediaPlayer` 播放；`speak` 前回调 `audio.set_tts_active(true)`，结束/停止复位。
- **错误/边界**：缺语音包→启动枚举并 toast 引导安装；播放中断→`stop()` 中止 `MediaPlayer`。
- **配置**：`voice_ja`、`voice_zh`、`rate`。

### 13.6 `session` — 会话生命周期与持久化
- **文件**：`session/{recorder,store,replay}.rs`
- **接口**
  ```rust
  impl SessionManager {
    fn start(&self) -> Result<SessionId>;
    fn record_mixed(&self, f: &MixedFrame);
    fn append_segment(&self, s: &Segment);
    fn update_segment_zh(&self, id: &str, zh: &str);
    fn append_analysis(&self, r: &AnalysisResult);
    fn stop(&self) -> Result<()>;           // 收尾写 session.json
    fn load(&self, id: &str) -> Result<Session>;
    fn reanalyze(&self, id: &str, steps: ReanalyzeSteps); // 独立重跑 whisper/translate/llm
    fn export(&self, id: &str, fmt: ExportFmt, sel: Selection) -> Result<PathBuf>;
    fn cleanup(&self);                       // 按 retention 清理
  }
  ```
- **内部流程**：`start` 建 `sessions/<id>/` 并开 wav 写入；`record_mixed` 流式写；`stop` 写 `session.json`（见 §3.6 结构）。`reanalyze` 载入音频+JSON，按 `steps` 调 whisper/translate/llm 覆盖写回。
- **错误/边界**：磁盘满→停止录制并提示；写 JSON 失败→保留 wav 并标记；并发会话仅允许一个活跃。
- **配置**：`sessions_dir`、`retention_days`（默认 30）、`export_format`。

### 13.7 `config` — 配置与密钥
- **文件**：`config.rs`
- **接口**
  ```rust
  #[derive(Serialize, Deserialize)] struct AppConfig { audio: AudioConfig, whisper: WhisperConfig,
    translate: TranslateConfig, llm: LlmConfig, tts: TtsConfig, ui: UiConfig, context: ContextWindow }
  impl AppConfig { fn load()->Result<Self>; fn save(&self)->Result<()>; }
  fn get_secret(key: &str)->Result<String>;   // keyring
  fn set_secret(key: &str, v: &str)->Result<()>;
  ```
- **说明**：普通配置 `appConfigDir/config.json`；API Key 走 Windows 凭据管理器，不落明文。变更即时持久化。

### 13.8 `app` — 编排层（组合根）
- **文件**：`app_state.rs` + `commands.rs`
- **持有**：`AudioEngine`、`WhisperWorker`、`TranslateService`、`Analyzer`、`TtsEngine`、`SessionManager`、`AppConfig`、说话人映射表、段落缓冲（用于上下文窗口）。
- **命令→路由**
  - `start_session` → `audio.start` + `session.start`
  - `analyze({ids})` → 取上下文窗口（最近 6 段 ∩ 2 分钟）→ 组 `AnalysisRequest` → `llm.analyze` → emit `analysis` + `session.append_analysis`
  - `speak`/`stop_speak` → `tts`
  - `rename_speaker`/`split_speaker` → 更新映射 → emit `speaker_update` + 持久化
  - `export` → `session.export`
- **事件→前端**：whisper 产出 `Segment` → emit `segment`（ja）→ `translate` 完成后 emit 更新（zh）+ `status.translationMode`；`analysis`；`speaker_update`。
- **上下文窗口**：维护最近段落环形缓冲，按 `context.window_segments` / `context.window_ms` 取交集。

### 13.9 前端模块（React）详细设计
- **状态层 `store/`（Zustand）**
  - `useSegments`：`Segment[]`（含 `analysis?`），以及 `selectedIds: Set<string>`（多选态）；动作 `upsertSegment`、`setZh`、`setAnalysis`、`toggleSelect`、`clearSelect`。
  - `useSpeakers`：`Map<id, Speaker>` + 重命名/拆分动作；持久化映射经 `rename_speaker` 命令落地。
  - `useSettings`：绑定设置页；`useStatus`：`recording / llmOnline / translationMode`。
- **通信层 `tauri/`**
  - `events.ts`：`listen("segment")` → `upsertSegment`（首次 ja，随后 zh 更新）；`listen("analysis")` → `setAnalysis`；`listen("status")`/`listen("speaker_update")` 更新对应 store。
  - `commands.ts`：`startSession()`/`stopSession()`/`analyze(ids)`/`speak()`/`stopSpeak()`/`renameSpeaker()`/`export()` 封装 `invoke`。
- **组件职责**
  - `FloatingWindow`：挂载 TopBar + 段流 + AnalysisPanel；负责贴边/拖拽/置顶。
  - `SegmentCard`：渲染说话人/日/中；点击左侧复选 → `toggleSelect`（未选时「分析」作用于最新段）；段操作按钮调 `commands`。
  - `AnalysisPanel`：接收 `analysis` 结果，按 `directions[]` 渲染 3 张方向卡（复制/朗读/标记已用）。
  - `Settings` / `SpeakerLegend`：读写 `useSettings` / `useSpeakers`。
- **关键前端流程**
  1. 挂载即注册 `events.ts` 监听。
  2. 实时翻译：`segment` 事件先到 ja，随后同 id 的 zh 更新自动刷新卡片。
  3. 手动分析：点「分析」或 `Ctrl+Shift+S` → `analyze(selectedIds 或 [latest])` → `analysis` 事件 → `AnalysisPanel` 展示。
  4. 多段选择仅在悬浮条内维护局部 `selectedIds`，不影响主数据流。

---

### 13.10 `app` 编排层深化（生命周期/取消）
- **状态容器**
  ```rust
  struct AppState {
    audio: Arc<AudioEngine>,
    whisper: Arc<WhisperWorker>,
    translate: Arc<TranslateService>,
    analyzer: Arc<dyn Analyzer>,
    tts: Arc<TtsEngine>,
    session: Arc<SessionManager>,
    cfg: Arc<RwLock<AppConfig>>,
    speakers: Arc<RwLock<SpeakerMap>>,        // 说话人映射（跨会话）
    segments: Arc<RwLock<SegmentRing>>,       // 上下文窗口环形缓冲
    cancel: Arc<CancelToken>,                 // 停止/切换段时取消在途 LLM
  }
  ```
- **生命周期**：Tauri `setup` 中构造各模块并 `manage(state)`；`audio.start` 在 `start_session` 命令内 spawn 采集线程；退出时 `Drop` 顺序：先 `cancel` → 停音频 → 收尾 `session.stop`。
- **取消**：分析请求携带 `CancelToken`；用户切换段/停止/新分析触发 `cancel.cancel()`，中止在途 `JoinHandle`，避免旧结果覆盖新选择。
- **事件发射**：统一封装 `emit_segment / emit_segment_zh / emit_analysis / emit_status / emit_speaker_update`，供前端 `events.ts` 监听。

### 13.11 Tauri 命令精确签名
```rust
start_session() -> Result<SessionId, AppError>
stop_session() -> Result<(), AppError>
analyze({ segment_ids: Vec<String> }) -> Result<(), AppError>   // 异步，结果经 emit("analysis")
speak({ text: String, lang: Lang }) -> Result<(), AppError>
stop_speak() -> Result<(), AppError>
rename_speaker({ id: String, name: String }) -> Result<(), AppError>
split_speaker({ id: String, count: u8 }) -> Result<Vec<SpeakerId>, AppError>  // 见 questions Q1 决议
export({ session_id: String, format: ExportFmt, selection: Selection }) -> Result<PathBuf, AppError>
update_settings({ patch: AppConfigPatch }) -> Result<(), AppError>
```
- 所有命令返回 `Result<_, AppError>`，由 Tauri 包装为 `InvokeError`；前端 `commands.ts` 统一 try/catch 并 toast。

### 13.12 统一错误体系（questions Q6 已决议）
```rust
enum AppError {
  Audio(String), Whisper(String), Translate(TranslateErr),
  Analyze(String), Tts(String), Session(String),
  Config(String), Keyring(String),
}
```
- **前端映射**：`Audio`/`Whisper` → 红条提示并建议检查设备/模型；`Translate` → 降级提示（已自动退词库）；`Analyze` → 重试/切本地 Ollama 提示；`Tts` → 语音包安装引导 toast；`Config`/`Keyring` → 设置页报错。
- 各模块内部先 `map_err` 到 `AppError`，不在前端暴露底层 crate 错误。

---

## 14. 下一步（编码起点）

1. `cargo new` + `tauri init`，落地 §9 窗口配置与毛玻璃壳。
2. 先打通 **MicCapture + Whisper** 的最小链路（控制台打印识别文本）。
3. 再叠加 **LoopbackCapture + Mixer**。
4. 前端接 `segment` 事件，渲染竖向卡片流（静态样式先行）。
5. 接入 LLM / TTS / 设置 / 说话人映射。
