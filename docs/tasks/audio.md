# 模块任务清单：audio（音频采集 / 分路 VAD / 混音 / 回声抑制）

> 设计依据：`tech-design.md` §13.1、§3.1–§3.5
> 接口：`AudioEngine::new/start/stop`、`set_tts_active`；类型 `VoiceSegment`、`MixedFrame`、`Source`

## 实现
- [ ] 初始化 `audio` 模块文件结构（capture.rs / mixer.rs / vad.rs），在 `AppState` 中持有 `Arc<AudioEngine>`
- [ ] 实现 WASAPI Loopback 捕获系统声音，取得 `IAudioCaptureClient` PCM 包（capture.rs）
- [ ] 实现 WASAPI 麦克风捕获（capture.rs）
- [ ] 实现 f32 解码 + rubato 重采样到 16k mono（mixer.rs）
- [ ] 实现分路 Silero VAD，按音源打 `self/other` 标签产出 `VoiceSegment`（vad.rs）
- [ ] 实现混音：增益叠加 + tanh 软裁剪，输出 `MixedFrame`（mixer.rs）
- [ ] 实现 TTS 回声抑制闸门 `set_tts_active`，朗读时 Loopback 帧置零（capture.rs）
- [ ] 实现 `AudioEngine::start/stop`，启动 2 采集线程 + 混音线程，经 Sender 送出段/帧

## 单元测试
- [ ] 单元测试：重采样与混音数学正确性（增益/软裁剪边界）
- [ ] 单元测试：VAD 状态机在静音阈值处正确切段并打 `self/other` 标签

## 集成验证
- [ ] 集成验证：播放日语音频 + 自己说话，控制台打印混音 PCM 长度与分段数
- [ ] 集成验证：朗读时回声抑制生效（自身 TTS 不被重新转写）
- [ ] 集成验证：设备手动选择 + 无声兜底（红条提示）
