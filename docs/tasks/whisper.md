# 模块任务清单：whisper（本地识别）

> 设计依据：`tech-design.md` §13.2、§4
> 接口：`WhisperWorker::new/transcribe` → `Segment`

## 实现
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
