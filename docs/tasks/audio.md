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

## 真实音频采集验证（P0 阻塞项 — 优先推进）

> 当前代码已就位但未在真实硬件上验证过。以下任务用于逐层确认音频链路可用性。

### 阶段 1：音频诊断命令（独立验证 cpal 可用性）
- [x] 后端：新增 `audio_probe` Tauri 命令 — 枚举输入/输出设备 + 打开麦克风 3s + 报告 RMS max/avg/peak + 检测语音帧数
- [x] 后端：`audio_probe` 同时尝试打开 loopback 流，报告系统音频是否可捕获
- [x] 后端：返回 `AudioProbeResult { input_devices, output_devices, default_input, default_output, mic_stats, loopback_stats, probe_duration_ms }`
- [x] 后端：用 `spawn_blocking` 包装避免 cpal Stream（!Send）跨 await 的问题
- [x] 前端：Settings 添加"音频诊断"按钮，调用 `audio_probe` 并展示结果
- [x] 前端：AudioProbePopup 组件 — 显示设备列表 + RMS 峰值/均值/峰值 + 语音帧数 + 状态判断（正常/信号弱/无信号/错误）
- [x] 前端：三语 i18n（zh/ja/en）全部支持

### 阶段 2：修复 loopback 实现
- [x] 修复 [capture.rs](file:///e:/01_Projects/UtterBridge/src-tauri/src/audio/capture.rs) `new_system` — 改用 cpal 在 output device 上调 `build_input_stream`，WASAPI 后端自动设置 `AUDCLNT_STREAMFLAGS_LOOPBACK`，去掉 wasapi crate 依赖
- [x] 修复 [probe.rs](file:///e:/01_Projects/UtterBridge/src-tauri/src/audio/probe.rs) `probe_loopback_blocking` — 同样从 `build_output_stream` 改为 `build_input_stream`
- [x] 删除 `wasapi_loopback.rs` 模块，从 Cargo.toml 移除 wasapi 依赖
- [x] 编译验证通过（cargo check + tsc + npm run build + cargo build --release）
- [ ] 验证 loopback 流能捕获系统正在播放的声音（播放 YouTube 视频，观察 RMS）

### 阶段 3：VAD 切分验证
- [ ] 调整 VAD 阈值（当前 `rms > 0.02` 偏低，易误判）— 改为可配置或自适应阈值
- [ ] 验证：对麦克风说话 5s，观察是否正确切段（segment 事件触发 + 段长度合理）
- [ ] 验证：静音 3s，观察是否正确结束当前段

### 阶段 4：端到端验证
- [ ] 验证：麦克风说话 → VAD 切段 → Whisper 识别 → 前端显示文字
- [ ] 验证：播放日语音频 → 系统音频 loopback → VAD → Whisper → 前端显示
- [ ] 验证：双源同时（自己说话 + 对方说话）→ 正确分路标记 self/other
