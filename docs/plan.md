# UtterBridge 开发计划（Plan）

> 配套文档：`docs/requirements.md`
> 目标：从 0 到 MVP 再到完整功能的落地路线
> 技术总栈：**Tauri 2.x (Rust) + React + TypeScript + Tailwind CSS**

---

## 0. 关键架构决策（先锁定）

| 决策点 | 选定方案 | 理由 |
|---|---|---|
| 桌面框架 | Tauri 2.x | 体积小、原生能力强（音频/置顶/托盘）、Rust 性能 |
| 前端 | React 18 + Vite + Tailwind | 生态成熟、UI 开发快 |
| 系统声音采集 | Windows WASAPI Loopback（Rust `windows` crate） | 捕获“听到的声音” |
| 麦克风采集 | WASAPI Capture / CPAL | 与系统声音统一后端 |
| 混音 | Rust 内重采样到 16kHz 单声道后叠加；**混音前对两路分别做 VAD 并按音源打 self/other 标签** | Whisper 输入要求 + 初版天然区分自己/对方 |
| 识别 | `whisper-rs`（whisper.cpp 绑定）+ Silero VAD | 本地、流式、日语 |
| LLM | `reqwest` 调 OpenAI 兼容 API；本地走 Ollama | 可切换 |
| TTS | WinRT `SpeechSynthesizer`（Rust `windows` crate） | 本地日/中 |
| 存储 | 本地配置文件 + 系统凭据（密钥加密） | 设置持久化 |
| 窗体形态 | 竖向悬浮条 140×900，默认吸附右边缘，可拖动，贴边自动隐藏（细条+悬停展开） | 不挡 Teams 主区 |
| 主题/语言 | 默认跟随系统主题；UI 中/日/英三语可选（i18n） | 详见 `ui-design.md` |

**前提假设**：目标机为 Windows 10/11 x64，已安装对应日/中 TTS 语音包；AI 分析阶段可联网（或已部署 Ollama）。

---

## 1. 工程结构（建议）

```
UtterBridge/
├─ src/                      # 前端 (React + Vite)
│  ├─ main.tsx
│  ├─ App.tsx
│  ├─ components/
│  │  ├─ FloatingWindow.tsx     # 悬浮主窗
│  │  ├─ SegmentCard.tsx        # 单段卡片(日/中/例文)
│  │  ├─ AnalysisPanel.tsx      # AI 分析结果区
│  │  ├─ Toolbar.tsx            # 开始/停止/设置/置顶
│  │  └─ Settings.tsx           # 设置窗口
│  ├─ hooks/                    # useTranscription, useLLM ...
│  ├─ store/                    # 状态(zustand)
│  └─ styles/
├─ src-tauri/                 # Rust 后端
│  ├─ Cargo.toml
│  ├─ tauri.conf.json
│  ├─ capabilities/            # Tauri2 权限
│  └─ src/
│     ├─ main.rs
│     ├─ app_state.rs           # 编排层：持有模块实例、接线 commands/events
│     ├─ audio/
│     │  ├─ capture.rs          # WASAPI loopback + mic
│     │  ├─ mixer.rs            # 重采样 + 混音（分路 VAD 见 vad.rs）
│     │  └─ vad.rs              # Silero VAD 分路打 self/other
│     ├─ whisper/
│     │  └─ engine.rs           # whisper-rs 封装(流式)
│     ├─ translate/             # 实时翻译（独立模块，三级降级）
│     │  ├─ mod.rs
│     │  ├─ cloud.rs            # 云端 DeepSeek
│     │  ├─ nllb.rs             # 离线 NLLB-200 (ONNX)
│     │  └─ glossary.rs         # 词库兜底
│     ├─ llm/
│     │  ├─ client.rs           # OpenAI 兼容 / Ollama（手动分析）
│     │  └─ prompt.rs           # 系统提示词模板
│     ├─ tts/
│     │  └─ winrt.rs            # Windows TTS
│     ├─ session/               # 会话生命周期 + 按会话 JSON 持久化 + 重分析
│     │  ├─ recorder.rs         # 混音音频落盘 wav
│     │  ├─ store.rs            # session.json 读写
│     │  └─ replay.rs           # 回听 / 重跑识别·翻译·分析
│     ├─ config.rs              # 配置/密钥
│     └─ commands.rs            # Tauri commands + events
└─ docs/
   ├─ requirements.md
   └─ plan.md
```

---

## 2. 分阶段任务清单

### 阶段 P0 — MVP（识别 + 分段 + 悬浮窗）
**目标**：Teams 会议中实时出日文字幕。

- [ ] 初始化 Tauri 2 + React + Vite + Tailwind 工程
- [ ] 配置 `tauri.conf.json`：竖向置顶窗（140×900）、透明毛玻璃、无边框、可拖动、默认吸附右边缘
- [ ] Rust：WASAPI loopback 捕获系统声音（验证能拿到 PCM）
- [ ] Rust：麦克风捕获（WASAPI/CPAL），与系统声音混音到 16k 单声道
- [ ] 集成 `whisper-rs`，加载日语模型（先用 `small` 验证）
- [ ] 集成 Silero VAD，按语音活动切段（**系统声音/麦克风两路分别 VAD**，混音前按音源打 self/other）
- [ ] 语音段送入 Whisper → 日文文本 → 通过 Tauri event 推前端
- [ ] 前端：悬浮窗 + 分段卡片流（先只显示日文）
- [ ] 开始/停止控制、错误提示

**完成标准**：开会时能实时看到对方+自己的日文字幕。

### 阶段 P1 — 实时翻译 + AI 例文（3 方向）+ 自定义提示词
**目标**：实时出中文，一键得到 3 个不同方向的回复例文。

- [ ] Rust：`llm/client.rs` 封装 OpenAI 兼容请求（含流式）；拆分 `translate`（实时）与 `analyze`（手动）两链路
- [ ] **实时翻译**：每段识别后自动调用翻译，随 segment 事件下发中文；在线走 DeepSeek，离线走本地 NLLB-200（模型缺失再退化为词库查词）
- [ ] 集成离线翻译引擎 **NLLB-200（ONNX Runtime / `ort`）**：首启引导下载模型，离线整句翻译，模型缺失退词库
- [ ] 设计 Prompt：输入 {上文 context + 待回复 target} → 输出 {理解要点, 3 个不同方向回复例文(中主/日次)}
- [ ] 前端「AI 分析」按钮 / `Ctrl+Shift+S` → 触发对最新段或选中多段的分析（自动带上下文窗口）→ 展示 3 方向结果
- [ ] 设置：API Base/Key/模型名，密钥走系统凭据存储；上下文窗口大小；离线术语词库
- [ ] 自定义系统提示词 UI（文本框 + 预设模板保存）
- [ ] 区分“对方/自己”发言的标记显示（来自分路 VAD 的 self/other）

**完成标准**：说话即出中文；点一下就能看到 3 个不同方向、可直接用的回复例文（含上下文），提示词可改。

### 阶段 P2 — 输出能力（复制 / TTS / 导出）
- [ ] 单段「复制」译文/例文到剪贴板
- [ ] Rust WinRT TTS：朗读日文/中文/例文，语速/语音可选，可停止
- [ ] 导出选中或全部为 `txt` / `markdown`
- [ ] 朗读按钮接入 TTS

### 阶段 P3 — 本地模型切换 + 体验增强
- [ ] LLM 切换本地 Ollama（相同接口，改 endpoint）；AI 分析离线走 Ollama（翻译离线已固定走 NLLB-200，自动降级）
- [ ] 离线模式开关：AI 分析失败时提示/降级
- [ ] 说话人区分（两层）：
  - 初版：麦克风(自己) vs 系统声音(对方) 天然二分 ✅
  - **人工标注拆分**：用户可将「对方」手动拆分为多人并指定段落归属（diarization 前过渡）✅
  - 增强：对方内部自动 diarization（whisperX/pyannote 思路，Rust 侧 sidecar/ONNX）⚠️
  - 说话人图例 + 重命名 + **持久映射**（跨会话/会议生效）
- [ ] 历史记录管理（会话列表、回看、含说话人标注）
- [ ] 主题：默认**跟随系统** + 浅/深可选；毛玻璃视觉打磨
- [ ] UI 语言 **中/日/英 三语切换**（i18n）
- [ ] 贴边自动隐藏（默认吸附**右边缘**，收细条+悬停展开）；窗口可自主拖动
- [ ] 长段/AI 结果采用**临时弹窗**（点窗外关闭）

### 阶段 P4 — 效率与发布
- [ ] 全局快捷键：分析 = `Ctrl+Shift+S`、开始/停止 = `Ctrl+Shift+R`、复制 = `Ctrl+Shift+C`（已定，见 questions Q2）
- [ ] 系统托盘 + 后台运行
- [ ] 自动分析开关（默认关闭）
- [ ] 会议录音存档 + 回听 + 重新分析（FR-10，需求已确认需要）
- [ ] `docx` 导出（可选）
- [ ] 打包签名（msi/nsis）、自动更新（可选）
- [ ] 安装包体积与内存优化

---

## 3. 关键技术风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| WASAPI loopback 在某些声卡/驱动下无信号 | 收不到系统声音 | 提供设备选择；备选：虚拟音频设备(VB-Audio)说明 |
| Whisper 实时性不足（大模型卡顿） | 延迟高 | 默认 `small`；VAD 切短段；可调模型 |
| WinRT TTS 缺日/中语音包 | 无法朗读 | 安装指南；检测缺失并提示下载 |
| 云端 LLM 延迟/费用 | 体验/成本 | 本地 Ollama 兜底；手动触发控制调用量 |
| Tauri2 Windows 权限配置复杂 | 音频/置顶受限 | 早期验证 capabilities 配置 |
| 混音相位/音量不平衡 | 某路听不清 | 提供两路增益调节滑块 |
| 实时翻译 API 成本/限流 | 每段一次调用，会议中量大 | 轻量翻译模型/限流退避/"仅手动翻译"开关 |

---

## 4. 验证与演示脚本（每阶段自检）

1. **P0 自检**：播放一段日语视频 + 自己说话 → 悬浮窗实时出日文。
2. **P1 自检**：点「AI 分析」→ 出中文翻译 + 例文；改提示词后效果变化。
3. **P2 自检**：复制成功；TTS 朗读对应语言；导出文件内容正确。
4. **P3 自检**：断网切 Ollama 仍能分析；断网时翻译走本地 NLLB-200 整句翻译，模型缺失退词库；主题切换正常。
5. **P4 自检**：快捷键/托盘可用；安装包可正常安装运行。

---

## 5. 下一步建议（立即可做）

1. 确认目标机 Windows 版本与是否已有日/中 TTS 语音包。
2. 申请一个 OpenAI 兼容 API Key（如 DeepSeek）用于 P1 联调；或先装 Ollama 跑本地模型。
3. 下载一个 Whisper 日语模型（如 `whisper-small.bin`）放入 `src-tauri/models/`。
4. 我可随即搭建 P0 工程骨架（Tauri 初始化 + 音频采集 PoC）并开始编码。

---

## 6. 已确认决策汇总（详见 `requirements.md` v0.2）

- LLM 默认 **DeepSeek**；录音**需要存档**（一次会话=一次手动开始/结束，约 30 分钟）。
- Whisper 默认 **medium 可切换**（P0 用 small 验证）。
- **需要**全局快捷键，`Ctrl+Shift+S` = 对最新段快速 AI 分析（3 方向回复）。
- 翻译**实时自动**（日→中）；AI 回复例文**手动触发**，输出 3 个不同方向并自动带上下文。
- 说话人初版靠**混音前分路 VAD** 区分自己/对方；UI 语言 **中/日/英** 三语。
- 离线翻译优先用 **NLLB-200（600M 蒸馏, ONNX Runtime）** 整句翻译，模型缺失时退化为**本地词库查词**兜底。

---

## 7. 待你确认

- 是否现在就开始 **P0 工程骨架**搭建与编码？
- 是否需要我把计划拆成 GitHub Issues / 看板式任务？
