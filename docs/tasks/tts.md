# 模块任务清单：tts（本地语音播报，WinRT）

> 设计依据：`tech-design.md` §13.5、§3.4（回声抑制协同）、`questions.md` Q10
> 接口：`TtsEngine::speak(text, lang)` / `stop()` / `on_state(active: bool)`

## 实现
- [ ] 集成 WinRT `SpeechSynthesizer`（tts/winrt.rs）
- [ ] 实现 `speak(text, lang)` 按 ja/zh 选对应 voice 并播放
- [ ] 实现 `stop()` 中止当前朗读
- [ ] 实现 `on_state` 回调，朗读开始/结束通知 `audio.set_tts_active`（回声抑制 Q10）
- [ ] 实现缺失语音包时 toast 提示

## 单元测试
- [ ] 单元测试：voice 选择逻辑（ja/zh 映射）与 `MediaPlayer` 控制（mock）
- [ ] 单元测试：`on_state` 在起止点正确触发

## 集成验证
- [ ] 集成验证：朗读日文 / 中文 / 例文正常出声
- [ ] 集成验证：朗读期间 audio 回声抑制生效（见 Q10 校准）
- [ ] 集成验证：无效文本不崩溃
