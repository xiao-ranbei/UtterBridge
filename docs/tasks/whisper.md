# 模块任务清单：whisper（本地识别）

> 设计依据：`tech-design.md` §13.2、§4
> 接口：`WhisperWorker::new/transcribe` → `Segment`
> 当前状态：未开始 — 之前有代码框架但因依赖问题（LLVM/libclang）暂时移除，待环境就绪后重建

## 环境前置条件
- 安装 LLVM（提供 `libclang.dll` 给 `whisper-rs` 的 bindgen 使用），或设置 `LIBCLANG_PATH` 环境变量
- 恢复 `Cargo.toml` 中的 `whisper-rs` 依赖
- 下载 Whisper 日语模型（如 `ggml-small.bin`）放入模型目录

## 实现
- [ ] 重建 `whisper` 模块文件结构（engine.rs），恢复 `WhisperEngine` 结构
- [ ] 集成 `whisper-rs` 依赖并加载 ggml 模型（默认 medium，可切 small/base）（engine.rs）
- [ ] 实现 `transcribe`：整段 16k mono 解码，`language=ja`、关自动检测（engine.rs）
- [ ] 实现 `source → speakerId` 映射（Mic→`self`，System→`other`）（engine.rs）
- [ ] 实现长段超过 whisper 上限时前置切短
- [ ] 接入 audio 的 `VoiceSegment` 流，逐段调用 `transcribe`

## 单元测试
- [ ] 单元测试：构造假音频验证解码调用与 `Segment` 字段组装（ja / speakerId / 时间）
- [ ] 单元测试：speakerId 映射正确性

## 集成验证
- [ ] 集成验证：MicCapture + Whisper 最小链路，控制台打印日文文本
- [ ] 集成验证：接 audio 段流，输出带 `speakerId` 的 `Segment`
- [ ] 集成验证：模型未加载时启动引导提示
