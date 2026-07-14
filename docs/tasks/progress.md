# 总体进度清单

> 各模块任务明细见 `docs/tasks/<module>.md`。
> 图例：`[ ]` 未开始 · `[~]` 进行中 · `[x]` 完成

## 模块进度
- [~] audio — 音频采集 / 分路 VAD / 混音 / 回声抑制（`audio.md`）— cpal 集成完成，模拟音频生成+RMS VAD验证通过，待集成真实音频采集
- [ ] whisper — 本地识别（`whisper.md`）— 等待 LLVM/libclang 环境
- [ ] translate — 实时翻译三级降级（`translate.md`）
- [ ] llm — 手动 AI 分析（`llm.md`）
- [ ] tts — 本地语音播报（`tts.md`）
- [ ] session — 会话生命周期与持久化（`session.md`）
- [ ] model — 模型管理：下载/校验/切换（`model.md`）
- [~] config — 配置与密钥（`config.md`）— 结构定义/load/save/窗口持久化/首启进度已完成，密钥存储未实现
- [~] app — 编排层：命令/事件/上下文（`app.md`）— AppState/基础命令/事件推送已完成，高级命令/错误体系未实现
- [~] ui — 前端悬浮窗与交互（`ui.md`）— 工程壳/基础组件/store/通信层/窗口持久化/事件监听已完成，完整功能未实现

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
- [x] 前端：React 壳 + 基础组件骨架（FloatingWindow/TopBar/SegmentCard/Onboarding）
- [x] 前端：Zustand store（useSegments/useStatus/useSpeakers）
- [x] 前端：Tauri 通信层（commands.ts/events.ts/window.ts）
- [x] 前端：窗口状态持久化（位置/尺寸/置顶恢复与保存）
- [x] 前端：首启引导骨架（隐私声明弹窗）
- [x] 前端：事件监听（segment/status）完成，数据映射正确
- [x] 前端：开始/停止控制 + 状态显示
- [x] **项目编译成功**（`npm run tauri build` 通过）
- [ ] Rust：WASAPI loopback 捕获系统声音（需集成真实音频）
- [ ] Rust：麦克风捕获 + 混音到 16k 单声道
- [ ] 集成 whisper-rs + Silero VAD（等待 LLVM/libclang）
- [ ] 语音段送入 Whisper → 日文文本 → Tauri event 推前端
- [ ] 前端：完整悬浮窗样式（透明/无边框/置顶）

### P1 — 实时翻译 + AI 例文
- [ ] translate 三级降级链
- [ ] llm 手动分析 + 自定义提示词
- [ ] model 模型管理模块
- [ ] 前端 AnalysisPanel / Settings / 完整 Onboarding

### P2 — 输出能力（复制 / TTS / 导出）
- [ ] tts 本地语音播报
- [ ] session 会话持久化 + 导出
- [ ] 前端复制/朗读交互

### P3 — 本地模型切换 + 体验增强
- [ ] Ollama 离线模式
- [ ] 说话人拆分/重命名
- [ ] 贴边隐藏 / 托盘 / 三语 i18n

### P4 — 效率与发布
- [ ] 全局快捷键
- [ ] 自动分析
- [ ] 打包签名 / 自动更新

## 当前阻塞项
- **LLVM/libclang 缺失**：`whisper-rs` 的 bindgen 需要 `libclang.dll`，需安装 LLVM 或设置 `LIBCLANG_PATH`
- **方案**：cpal 音频捕获已恢复，使用模拟音频生成进行核心流程验证，待 LLVM 就绪后集成 whisper-rs

## 开放项跟踪
- `questions.md` Q10（TTS 回声校准）：于 `tts.md` / `audio.md` 集成验证中落地
- `questions.md` Q18（Whisper 延迟）：于 `whisper.md` 集成验证中评估是否切流式
- `questions.md` Q19（NLLB 术语注入）：于 `translate.md` 实现中落地
- `questions.md` Q20（窄条可读性）：于 `ui.md` 集成验证中评估密度切换
- `questions.md` Q21（托盘状态可见性）：于 `ui.md` 托盘交互中落地
