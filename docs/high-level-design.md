# UtterBridge High-Level Design（概要设计）

> 版本：v0.1（初稿）
> 日期：2026-07-14
> 状态：模块划分与关系定义
> 配套文档：`requirements.md`（v0.2）· `tech-design.md`（详细设计）· `ui-design.md` · `plan.md`

---

## 1. 设计目标与原则

本概要实现**需求 → 代码**之间的抽象层，定义系统的**模块边界、职责、依赖关系与关键流程**，不规定具体算法/ crate 实现（详见 `tech-design.md`）。

遵循原则：
- **单一职责**：每个模块只做一件事，对外暴露最小接口。
- **单向依赖**：上层（编排层）依赖下层（能力模块），下层不反向依赖 UI/编排。
- **事件驱动**：后端 → 前端仅通过 Tauri 事件推送；前端 → 后端仅通过命令（invoke）请求。
- **翻译与分解析耦**：实时翻译（每段自动）与手动 AI 分析（3 方向回复）分属不同模块。

---

## 2. 模块总览

### 2.1 后端模块（Rust）

| 模块 | 职责 | 关键接口（抽象） | 依赖 |
|---|---|---|---|
| `audio` | 采集系统声音+麦克风；重采样；**混音前分路 VAD** 打 self/other；混音；TTS 回声抑制；推送音频帧/语音段 | `start_capture()` / `stop_capture()` / 语音段回调 | `config` |
| `whisper` | 本地语音识别，日语→日文；输出带说话人标签的 Segment(ja) | `transcribe(frame)` → `Segment` | `audio`, `config` |
| `translate` | **实时翻译**（独立模块）：ja→zh 三层降级（云端 DeepSeek / 离线 NLLB-200 / 词库），含限流队列 | `translate(ja) -> zh` | `config`, `model` |
| `llm` | **手动 AI 分析**：基于上下文生成 3 方向回复例文；云端/本地 Ollama | `analyze(req) -> AnalysisResult` | `config` |
| `tts` | 本地语音合成（WinRT），朗读日/中/例文；与 `audio` 协同回声抑制 | `speak(text, lang)` / `stop()` | `audio`, `config` |
| `session` | 会话生命周期（开始/结束）；混音音频落盘 + **按会话 JSON** 持久化转写/标注/分析；回听与重分析入口；导出 | `start_session()` / `stop_session()` / `replay()` / `reanalyze()` / `export()` | `audio`, `whisper`, `translate`, `llm`, `config` |
| `model` | 模型管理：Whisper + NLLB 模型的下载、校验、加载、切换、路径管理 | `download()` / `has_model()` / `model_path()` | `config` |
| `config` | 读取/持久化配置（config.json）+ 密钥（keyring）；向各模块提供运行时设置 | `load()` / `save()` / `get_secret()` | — |
| `app`（编排层） | 组合根：持有各模块实例、接线事件/命令、维护 Tauri `AppState`、上下文窗口计算、说话人映射 | Tauri `commands` + `events` | 全部 |

> 注：`session` 模块在 `plan.md` 工程结构中原归在 `audio/` 下（录音存档），本概要将"录音 + 持久化 + 重分析"提升为独立模块以明确边界；`plan.md` 工程结构可相应更新。
> 新增 `model` 模块：统一管理 Whisper 和 NLLB 模型的下载/校验/切换，原分散在各模块的模型逻辑收敛至此。

### 2.2 前端模块（概览）

| 模块 | 职责 |
|---|---|
| `FloatingWindow`（根） | 竖向悬浮条容器；置顶/拖拽/贴边隐藏；挂载 TopBar / SegmentCard 流 / AnalysisPanel |
| `TopBar` | 状态点、计时、语言切换、设置、展开 |
| `SegmentCard` | 单段展示（说话人/日/中）、多选、段操作（分析/复制/朗读/导出） |
| `SegmentPopup` | 长段/全文临时弹窗（点外关闭） |
| `AnalysisPanel` | 3 方向回复浮层（可单独复制/朗读/标记已用） |
| `SpeakerLegend` | 说话人图例、重命名、人工拆分 |
| `Settings` | 三语设置页（音频/识别/AI/提示词/TTS/外观/快捷键） |
| `store/`（Zustand） | `useSegments` / `useSpeakers` / `useSettings` / `useStatus` |
| `tauri/` | `commands.ts`（invoke 封装）、`events.ts`（listen 注册） |
| `i18n/` | `zh/ja/en` 字典 + `useT()` |

前端仅通过 `tauri/` 与后端通信，不直接接触原生能力。

---

## 3. 模块依赖关系

```mermaid
graph TD
  UI[前端 FloatingWindow/store/tauri]
  APP[app 编排层]
  CFG[config]
  AUD[audio]
  WH[whisper]
  TR[translate]
  LLM[llm]
  TTS[tts]
  SES[session]

  UI -->|invoke 命令| APP
  APP --> AUD
  APP --> WH
  APP --> TR
  APP --> LLM
  APP --> TTS
  APP --> SES
  APP --> CFG

  AUD --> WH
  AUD --> SES
  WH --> TR
  TR --> SES
  LLM --> SES
  TTS --> AUD

  AUD --> CFG
  WH --> CFG
  TR --> CFG
  LLM --> CFG
  SES --> CFG
  TTS --> CFG

  APP -->|emit 事件| UI
```

依赖方向：编排层依赖所有能力模块；能力模块除 `audio` 外基本单向、互不横向依赖（`whisper→translate` 是因识别结果需翻译，属数据流向而非强耦合，可由编排层转发）。

---

## 4. 模块职责详述

### 4.1 `audio`
- **输入**：系统声音（WASAPI Loopback）、麦克风（WASAPI Capture）。
- **处理**：各自重采样 16k mono → 混音前分路 Silero VAD（标 self/other）→ 增益叠加混音 → 16k mono 输出；朗读时做回声抑制。
- **输出**：混音音频流（送 `whisper` 与 `session`）；按音源切分的语音段（送 `whisper`）。
- **边界**：不含识别/翻译逻辑；设备选择、增益来自 `config`。

### 4.2 `whisper`
- **输入**：16k mono 音频帧（来自 `audio`）。
- **处理**：VAD 静音切段 → whisper-rs 解码（language=ja）→ 日文文本，沿用 `audio` 打的 self/other 标签。
- **输出**：`Segment { id, speakerId, ja, startMs, endMs }`，经编排层 emit `segment`。
- **边界**：只出日文，不做翻译。

### 4.3 `translate`（独立模块）
- **输入**：单段日文 `ja`。
- **处理**：三级降级 —— ① 在线调用云端 DeepSeek 翻译；② 离线/失败回退 NLLB-200（ONNX Runtime）整句翻译；③ 模型缺失再回退词库查词。有界队列限流、失败退避重试。
- **输出**：中文 `zh`；经编排层更新 `segment.zh` 并 emit；同时 emit `status.translationMode`（cloud/nllb/glossary）。
- **边界**：仅负责"日→中"，不含分析/例文生成。

### 4.4 `llm`
- **输入**：`AnalysisRequest { context: Segment[], target: Segment[] }`（来自前端选择 + 编排层注入上下文窗口）。
- **处理**：云端 DeepSeek（默认）或本地 Ollama；Prompt = 用户自定义系统提示词 + 上下文 + 待回复段 → 输出 3 方向例文 JSON。
- **输出**：`AnalysisResult { results: SegmentAnalysis[] }`，经编排层 emit `analysis`。
- **边界**：仅手动触发，不介入实时翻译。

### 4.5 `tts`
- **输入**：文本 + 语言（日/中/例文）。
- **处理**：WinRT `SpeechSynthesizer` 合成播放；朗读前通知 `audio` 做回声抑制。
- **边界**：只读展示内容，不改数据。

### 4.6 `session`
- **输入**：会话开始/结束信号；来自 `whisper`/`translate`/`llm` 的结果；重分析指令。
- **处理**：每场会话建目录 `appData/sessions/<id>/`，混音音频写 wav，转写/说话人/分析写 **JSON**；支持回听与"重跑识别/翻译/分析"（可独立选）。
- **输出**：持久化文件；导出（txt/markdown）数据源；历史列表。
- **边界**：持久化统一走 JSON，不引入数据库。

### 4.7 `config`
- 普通配置（设备 ID、增益、模型路径、LLM、TTS、主题、语言、上下文窗口、NLLB/词库路径）存 `config.json`；API Key 经 `keyring`。
- 所有变更即时持久化。

### 4.8 `app`（编排层）
- 持有各模块实例与共享状态；实现 Tauri `commands` 与 `events`；把后端事件转发前端；把前端命令路由到对应模块；维护说话人映射、上下文窗口取值。

---

## 5. 关键流程时序图

### 5.1 实时转写 + 翻译（核心链路）
```mermaid
sequenceDiagram
  participant A as audio
  participant W as whisper
  participant T as translate
  participant App as app(编排)
  participant UI as 前端

  A->>W: 语音段(16k, self/other)
  W->>W: whisper 解码(ja)
  W->>App: Segment(ja, speakerId)
  App->>UI: emit segment(ja)
  App->>T: translate(ja)
  T-->>App: zh (cloud/nllb/glossary)
  App->>UI: emit segment(zh) / status(translationMode)
```

### 5.2 手动 AI 分析（3 方向 + 上下文）
```mermaid
sequenceDiagram
  participant UI as 前端
  participant App as app(编排)
  participant L as llm
  participant Cfg as config

  UI->>App: invoke analyze(segment_ids)
  App->>App: 取上下文窗口(最近6段∩2分钟)
  App->>Cfg: 取系统提示词/endpoint
  App->>L: analyze({context, target})
  L-->>App: AnalysisResult(results[])
  App->>UI: emit analysis(results)
```

### 5.3 离线降级（翻译）
```mermaid
sequenceDiagram
  participant T as translate
  participant Net as 网络/模型
  T->>Net: 云端 DeepSeek 翻译
  alt 在线且成功
    Net-->>T: zh (translationMode=cloud)
  else 离线/失败
    T->>T: NLLB-200 本地整句翻译
    alt NLLB 可用
      T-->>T: zh (translationMode=nllb)
    else 模型缺失
      T->>T: 词库查词兜底
      T-->>T: zh (translationMode=glossary)
    end
  end
```

### 5.4 回听与重分析
```mermaid
sequenceDiagram
  participant UI as 前端
  participant S as session
  participant W as whisper
  participant T as translate
  participant L as llm

  UI->>S: replay / reanalyze(session_id)
  S->>S: 载入存档音频+JSON
  opt 重跑识别
    S->>W: 音频帧
    W-->>S: Segment(ja)
  end
  opt 重翻译
    S->>T: translate(ja)
    T-->>S: zh
  end
  opt 重分析
    S->>L: analyze(req)
    L-->>S: AnalysisResult
  end
  S->>S: 覆盖写回 JSON
```

---

## 6. 领域数据模型

```mermaid
classDiagram
  class Session {
    id: string
    startTime: datetime
    endTime: datetime
    audioPath: string
    retentionDays: int
  }
  class Segment {
    id: string
    speakerId: string
    ja: string
    zh: string
    startMs: number
    endMs: number
    analysis: SegmentAnalysis[]
  }
  class Speaker {
    id: string
    label: string
    color: string
    isSelf: boolean
    name: string
  }
  class SegmentAnalysis {
    segmentId: string
    summary: string
    directions: AnalysisDirection[]
    usedDirections: string[]
    createdAt: number
  }
  class AnalysisDirection {
    title: string
    replyZh: string
    replyJa: string
  }
  Session "1" *-- "0..*" Segment
  Segment "1" --> "1" Speaker
  Segment "1" *-- "0..*" SegmentAnalysis
  SegmentAnalysis "1" *-- "3" AnalysisDirection
```

- **持久化**：每个 `Session` 一个目录，含 `audio.wav` + `session.json`（内嵌 Segments / Speakers / Analyses）。
- **Speaker 映射**：`name→真实姓名` 持久化于全局配置（跨会话生效），会话内 Segment 仅引用 `speakerId`。

（详细字段与前后端共享契约见 `tech-design.md` §7.2。）

---

## 7. 需求 → 模块追溯矩阵

| 需求 | 主要负责模块 | 协作模块 |
|---|---|---|
| FR-01 音频采集 | `audio` | `config` |
| FR-02 语音识别 | `whisper` | `audio`, `model` |
| FR-03 翻译（实时+离线降级） | `translate` | `config`, `app`, `model` |
| FR-04 分段显示/说话人 | 前端 `SegmentCard`/`SpeakerLegend` | `session`（持久化）, `whisper`（标签）, `app`（映射） |
| FR-05 AI 分析（3 方向+上下文） | `llm` | `app`（上下文窗口）, `config` |
| FR-06 大模型服务 | `llm`, `translate`, `config` | `app`, `model` |
| FR-07 语音播报 | `tts` | `audio`（回声抑制） |
| FR-08 输出与导出 | 前端 + `session` | `app` |
| FR-09 触发与处理模式 | `app`（编排） | 全部 |
| FR-10 会议录音存档 | `session` | `audio`, `whisper`, `translate`, `llm` |
| FR-11 隐私与安全 | `config` + 前端 | `session`（数据清理）, 全部（日志脱敏） |
| FR-12 首启引导 | 前端 + `model` + `config` | `tts`（检测） |
| FR-13 窗口与状态 | 前端 + `config` | `app`（托盘） |

---

## 8. 接口契约摘要

前后端仅通过以下边界通信（完整结构见 `tech-design.md` §7.2/7.3）：

**Tauri 命令（前端 → 后端）**
- `start_session()` / `stop_session()`
- `analyze({ segment_ids })` → 触发 `llm`
- `speak({ text, lang })` / `stop_speak()`
- `rename_speaker({ id, name })` / `split_speaker({ id, parts })`
- `export({ session_id, format, selection })`
- `update_settings({ ... })`

**Tauri 事件（后端 → 前端）**
- `segment`：`Segment`（含实时 `ja` + `zh`）
- `analysis`：`AnalysisResult`（多段 `results[]`）
- `status`：`{ recording, llmOnline, model, translationMode }`
- `speaker_update`：`Speaker`

---

## 9. 开放问题 / 后续

- 本概要与 `tech-design.md` 分工：本文件定**模块边界与关系**，`tech-design.md` 定**实现细节**；二者冲突以 `tech-design.md` 为准并回同步本文件。
- `plan.md` 工程结构建议将"录音+持久化+重分析"从 `audio/` 提升为 `session/` 模块。
- 详细类/函数级设计、第三方 crate 选型、错误码规范在 `tech-design.md` 与各模块实现阶段展开。
