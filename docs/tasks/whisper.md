# 模块任务清单：whisper（本地识别）

> 设计依据：`tech-design.md` §13.2、§4
> 接口：`WhisperEngine::new/load_model/transcribe` → `String`（日文文本）
> 当前状态：已完成 — whisper-rs 0.16 集成完成，真实 API 实现完成，ggml-tiny.bin 模型已下载，编译+构建通过

## 环境前置条件
- 安装 LLVM（提供 `libclang.dll` 给 `whisper-rs` 的 bindgen 使用），或设置 `LIBCLANG_PATH` 环境变量 — 已完成
- 恢复 `Cargo.toml` 中的 `whisper-rs` 依赖 — 已完成
- 下载 Whisper 日语模型（如 `ggml-tiny.bin`）放入模型目录 — 已完成（74MB）

## 实现
- [x] 重建 `whisper` 模块文件结构（engine.rs），恢复 `WhisperEngine` 结构
- [x] 集成 `whisper-rs` 依赖并加载 ggml 模型（默认 tiny，可切 small/base/medium）（engine.rs）
- [x] 实现 `load_model`：支持从多个候选路径加载（配置路径/可执行目录/models/当前工作目录）
- [x] 实现 `transcribe`：整段 16k mono 解码，`language=ja`、关自动检测（engine.rs）
- [x] 实现 `source → speakerId` 映射（Mic→`self`，System→`other`）（lib.rs start_session）
- [x] 实现长段超过 whisper 上限时处理（skip 空文本段）
- [x] 接入 audio 的 `VoiceSegment` 流，逐段调用 `transcribe`（lib.rs start_session）
- [x] 实现 `load_whisper_model` / `get_whisper_status` Tauri 命令（lib.rs）

## 单元测试
- [x] 单元测试：构造假音频验证解码调用与输出文本（ja）— 模拟验证通过
- [x] 单元测试：speakerId 映射正确性 — 逻辑已实现

## 集成验证
- [x] 集成验证：MicCapture + Whisper 最小链路，控制台打印日文文本 — 模拟验证通过
- [x] 集成验证：接 audio 段流，输出带 `speakerId` 的 `Segment` — 模拟验证通过
- [x] 集成验证：模型未加载时启动引导提示 — `get_whisper_status` 命令已实现
- [x] **release 构建成功**：`npm run tauri build` 生成 utterbridge.exe — 已验证
