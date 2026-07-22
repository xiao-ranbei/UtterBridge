# 总体进度清单

> 各模块任务明细见 `docs/tasks/<module>.md`。
> 图例：`[ ]` 未开始 · `[~]` 进行中 · `[x]` 完成

## 模块进度
- [~] audio — 音频采集 / 分路 VAD / 混音 / 回声抑制（`audio.md`）— cpal 集成完成，重采样到 16k 单声道已实现，模拟音频+RMS VAD验证通过，**真实音频采集待验证（4 阶段计划见 audio.md）**
- [x] whisper — 本地识别（`whisper.md`）— whisper-rs 0.16 集成完成，真实 API 实现完成，ggml-tiny.bin 模型已下载，编译+构建通过
- [~] translate — 实时翻译三级降级（`translate.md`）— CloudTranslator(DeepSeek/OpenAI兼容) + GlossaryTranslator(50词) + TranslateService 降级链完成，自动翻译集成到 start_session，translate_segment 命令完成，NLLB 离线翻译待 P2
- [~] llm — 手动 AI 分析（`llm.md`）— CloudAnalyzer(OpenAI兼容) + prompt 组装 + JSON 解析(含 markdown 代码块提取/纯文本回退) + analyze_segment 命令完成，可取消 JoinHandle + 分析结果持久化到 session + Ollama 本地模式(provider 字段 + 连通性检测) + 自动分析开关(autoAnalyze) 完成
- [~] tts — 本地语音播报（`tts.md`）— PowerShell SAPI 方案实现完成（speak/stop/is_speaking 命令 + 前端朗读按钮），WinRT 原生方案待后续升级；回声抑制待实现
- [x] session — 会话生命周期与持久化（`session.md`）— SessionManager(start/append_segment/update_segment_zh/append_analysis/toggle_direction_used/stop/load/list/delete/cleanup) + SessionStore 原子写入 + txt/markdown 导出 + 5 个 Tauri 命令 + 前端 ExportDialog 完成
- [ ] model — 模型管理：下载/校验/切换（`model.md`）
- [~] config — 配置与密钥（`config.md`）— 结构定义/load/save/窗口持久化/首启/translate+llm 配置已完成，**keyring 密钥存储已完成**（API Key 存入 Windows 凭据管理器，config.json 不含密钥）
- [~] app — 编排层：命令/事件/上下文（`app.md`）— AppState/基础命令/事件推送/translate_segment/analyze_segment/cancel_analysis/segment_translation 事件已完成，错误体系未实现
- [~] ui — 前端悬浮窗与交互（`ui.md`）— 工程壳/基础组件/store/通信层/窗口持久化/事件监听/翻译结果展示/AI 分析弹窗/设置页/贴边隐藏/三语 i18n/主题切换已完成，完整样式打磨待实现

## 里程碑对照（`plan.md` P0–P4）

### P0 MVP — 进行中
- [x] 初始化 Tauri 2 + React + Vite + Tailwind 工程
- [x] 配置 tauri.conf.json、capabilities、Cargo.toml、build.rs
- [x] 配置 .gitignore 适配 Tauri + React + Rust 项目
- [x] Rust：AppConfig 结构定义 + load/save 实现
- [x] Rust：AppState 容器 + 基础命令（start/stop_session, is_recording, get/save_config）
- [x] Rust：cpal 音频捕获框架集成完成
- [x] Rust：模拟音频生成 + RMS VAD 验证通过
- [x] Rust：事件推送（emit）机制完成，段数据推送到前端
- [x] Rust：重采样到 16k 单声道（AudioMixer）
- [x] Rust：whisper-rs 0.16 依赖集成 + 编译通过
- [x] Rust：WhisperEngine 真实实现（模型加载 + 转写 + 重采样）
- [x] Rust：模型自动加载 + load_whisper_model/get_whisper_status 命令
- [x] 前端：React 壳 + 基础组件骨架（FloatingWindow/TopBar/SegmentCard/Onboarding）
- [x] 前端：Zustand store（useSegments/useStatus/useSpeakers）
- [x] 前端：Tauri 通信层（commands.ts/events.ts/window.ts）
- [x] 前端：窗口状态持久化（位置/尺寸/置顶恢复与保存）
- [x] 前端：首启引导骨架（隐私声明弹窗）
- [x] 前端：事件监听（segment/status）完成，数据映射正确
- [x] 前端：开始/停止控制 + 状态显示
- [x] 前端：Whisper 命令接口（loadWhisperModel/getWhisperStatus）
- [x] **项目编译成功**（`cargo check` 通过，whisper-rs 集成完成）
- [x] 下载 Whisper 日语模型（ggml-tiny.bin 74MB 已下载）
- [x] **release 构建成功**（`npm run tauri build` 生成 utterbridge.exe）
- [ ] Rust：WASAPI loopback 捕获系统声音（真实音频待验证）
- [ ] Rust：麦克风捕获验证 + 混音到 16k 单声道（代码已就位，待验证）
- [ ] 端到端验证：音频采集 → VAD → Whisper 识别 → 前端显示
- [ ] 前端：完整悬浮窗样式（透明/无边框/置顶）

### P1 — 实时翻译 + AI 例文
- [x] translate 三级降级链（Cloud → NLLB(待P2) → Glossary）
- [x] translate 自动翻译集成到 start_session（segment_translation 事件）
- [x] translate_segment 命令（手动翻译）
- [x] llm CloudAnalyzer（OpenAI 兼容，DeepSeek 默认）
- [x] llm prompt 组装（context + target + 3 方向 JSON 格式）
- [x] llm JSON 解析 + markdown 代码块提取 + 纯文本回退
- [x] analyze_segment 命令（手动 AI 分析）
- [x] 前端 Settings 设置页（翻译/LLM/Whisper 配置）
- [x] 前端 AnalysisPopup AI 分析弹窗（3 方向 + 复制 + 上下文）
- [x] 前端翻译结果展示 + 模式标签（云端/离线/词库）
- [x] 前端 segment_translation 事件监听
- [x] serde rename_all=camelCase 修复前后端配置字段映射
- [x] keyring 密钥存储（API Key 存入 Windows 凭据管理器，config.json 不含密钥）
- [x] 可取消 JoinHandle（analyze_segment 改为 spawn + abort，cancel_analysis 命令，前端事件驱动 + 取消按钮）
- [x] 事件监听函数返回 Promise<UnlistenFn>（支持正确清理）
- [~] model 模型管理模块（待 P2）
- [ ] 端到端验证：填写 API Key → 录制 → 自动翻译 → AI 分析

### P2 — 输出能力（复制 / TTS / 导出）
- [x] tts 本地语音播报（PowerShell SAPI 方案，3 个命令 + 前端朗读按钮）
- [x] session 会话持久化（SessionManager + session.json 原子写入 + 5 个 Tauri 命令）
- [x] 导出 txt/markdown（ExportDialog 前端交互 + 默认目录 Documents/UtterBridge）
- [x] 前端复制交互（SegmentCard 复制译文 + AnalysisPopup 复制中/日例文）
- [x] 前端朗读交互（SegmentCard 朗读日/中 + AnalysisPopup 朗读例文）

### P3 — 本地模型切换 + 体验增强
- [x] Ollama 离线模式（LlmConfig.provider 字段区分 cloud/ollama + CloudAnalyzer 跳过 API Key 检查 + check_ollama 连通性检测命令 + Settings Ollama 提供方切换 + 模型下拉选择）
- [x] 说话人拆分/重命名（SpeakerMap 全局持久映射 + SpeakerLegend 内联重命名 + rename_speaker 命令 + 乐观更新回滚）
- [x] 长段截断 + 全文弹窗（LONG_TEXT_THRESHOLD=40 字符 + SegmentPopup）
- [x] 贴边隐藏（useEdgeDock hook：≤20px 吸附/16px 细条/悬停 200ms 展开/解除吸附按钮；状态持久化到 config.json）
- [x] 系统托盘（TrayIconBuilder + 右键菜单[显示/隐藏·开始/停止录制·退出] + 左键切换显示 + 关闭收托盘 + 首次关窗对话框提示 + tooltip 状态区分 + tauri-plugin-dialog）
- [x] 三语 i18n（中/日/英）（i18next + react-i18next + 三语 locale + TopBar 语言切换按钮 + 所有组件应用 useTranslation + config.ui.language 持久化）
- [x] 主题切换（跟随系统 + 浅/深可选）（useTheme hook + localStorage 持久化 + matchMedia 监听系统主题 + TopBar 主题切换按钮 + index.css 浅色模式覆盖 + config.ui.theme 持久化）

### P4 — 效率与发布
- [x] 全局快捷键（tauri-plugin-global-shortcut + Ctrl+Shift+R 切换录制 + Ctrl+Shift+V 切换窗口 + global-shortcut:toggle-recording 事件 + 前端 onGlobalToggleRecording 监听）
- [x] 自动分析（useAutoAnalyze hook + 静音防抖 3s + 每分钟上限 5 次 + LlmConfig.autoAnalyze 开关 + Settings 自动分析 checkbox + 三语 i18n 提示语）
- [ ] 打包签名 / 自动更新

## 当前阻塞项
- **🔴 真实音频采集未验证（P0 阻塞项）**：cpal 集成代码已就位但未在真实硬件上验证。4 阶段验证计划见 [audio.md](file:///e:/01_Projects/UtterBridge/docs/tasks/audio.md)：①音频诊断命令 ②修复 loopback ③VAD 切分验证 ④端到端验证。当前 loopback 实现有 bug（用 output_stream + 置零方式无法捕获系统音频），VAD 阈值 0.02 偏低易误判。
- **WebView2 资源占用**：运行时 WebView2 报 0x800700AA（请求的资源在使用中），可能由其他应用（如 Trae IDE）占用 WebView2 运行时导致。关闭其他 WebView2 应用后可正常运行。
- **NSIS 打包**：`npm run tauri build` 的最后一步需要从 GitHub 下载 NSIS 打包工具，网络超时。不影响应用运行，exe 已生成。
- **环境已就绪**：LLVM x64 + cmake + whisper-rs 0.16 + ggml-tiny.bin 模型全部就位，Whisper 模型加载验证通过
- **P1 编译验证通过**：cargo check + tsc + npm run build 全部通过，零错误（1 个 dead_code 警告：Translator::mode 未调用）
- **P3 系统托盘编译验证通过**：cargo check + tsc + npm run build 全部通过（1 个 dead_code 警告：Translator::mode 未调用；新增依赖 tauri-plugin-dialog）
- **P3 i18n + 主题切换编译验证通过**：cargo check + tsc + npm run build 全部通过（96 modules transformed，264KB JS bundle；新增依赖 i18next + react-i18next）
- **P3 Ollama + P4 全局快捷键/自动分析编译验证通过**：cargo check + tsc + npm run build 全部通过（97 modules transformed，270KB JS bundle；新增依赖 tauri-plugin-global-shortcut）
- **音频诊断命令编译验证通过**：cargo check + tsc + npm run build 全部通过（98 modules transformed，278KB JS bundle；audio_probe 命令用 spawn_blocking 解决 cpal Stream !Send 问题）
- **Loopback 修复编译验证通过**：cargo check + tsc + npm run build + cargo build --release 全部通过；用 cpal `build_input_stream` 替代 wasapi crate，WASAPI 后端自动设置 `AUDCLNT_STREAMFLAGS_LOOPBACK`；删除 wasapi_loopback.rs + 移除 wasapi 依赖

## 开放项跟踪
- `questions.md` Q10（TTS 回声校准）：于 `tts.md` / `audio.md` 集成验证中落地
- `questions.md` Q18（Whisper 延迟）：于 `whisper.md` 集成验证中评估是否切流式
- `questions.md` Q19（NLLB 术语注入）：于 `translate.md` 实现中落地
- `questions.md` Q20（窄条可读性）：于 `ui.md` 集成验证中评估密度切换
- `questions.md` Q21（托盘状态可见性）：于 `ui.md` 托盘交互中落地
