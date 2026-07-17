# 模块任务清单：audio（音频采集 / 分路 VAD / 混音 / 回声抑制）

> 设计依据：`tech-design.md` §13.1、§3.1–§3.5
> 接口：`AudioEngine::new/start/stop`、`set_tts_active`；类型 `VoiceSegment`、`MixedFrame`、`Source`
> 当前状态：进行中 — cpal 集成完成，重采样到 16k 单声道已实现，模拟音频+RMS VAD验证通过，真实音频采集待验证

## 环境前置条件
- 安装 LLVM（提供 `libclang.dll` 给 bindgen 使用），或设置 `LIBCLANG_PATH` 环境变量
- 确保 MSVC `link.exe` 在 PATH 中（通过 Developer Command Prompt 运行或手动配置）
- 恢复 `Cargo.toml` 中的 `cpal`、`silero_vad`、`windows` 依赖 — 已完成

## 实现
- [x] 重建 `audio` 模块文件结构（capture.rs / mixer.rs / vad.rs），在 `AppState` 中持有 `Arc<Mutex<AudioEngine>>`
- [x] 实现 cpal 音频捕获框架集成（capture.rs）— 系统声音 + 麦克风
- [x] 实现 f32 解码 + 重采样到 16k mono（mixer.rs）— AudioMixer 已实现
- [x] 实现分路 VAD，按音源打 `self/other` 标签产出 `VoiceSegment`（vad.rs）— RMS VAD 模拟验证通过
- [x] 实现混音：增益叠加 + tanh 软裁剪，输出 `MixedFrame`（mixer.rs）— 已实现
- [ ] 实现 TTS 回声抑制闸门 `set_tts_active`，朗读时 Loopback 帧置零（capture.rs）— 待 P3
- [x] 实现 `AudioEngine::start/stop`，启动采集线程，经 Sender 送出段（audio/mod.rs）
- [x] 模拟音频生成 + RMS VAD 验证通过（用于开发测试）

## 单元测试
- [ ] 单元测试：重采样与混音数学正确性（增益/软裁剪边界）
- [x] 单元测试：VAD 状态机在静音阈值处正确切段并打 `self/other` 标签 — 模拟验证通过

## 集成验证
- [x] 集成验证：播放日语音频 + 自己说话，控制台打印混音 PCM 长度与分段数 — 模拟验证通过
- [ ] 集成验证：朗读时回声抑制生效（自身 TTS 不被重新转写）— 待 P3
- [ ] 集成验证：设备手动选择 + 无声兜底（红条提示）— 待 P3
- [ ] 集成验证：WASAPI loopback 真实音频采集 — 待验证
