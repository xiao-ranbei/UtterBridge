# 模块任务清单：tts（本地语音播报，PowerShell SAPI）

> 设计依据：`tech-design.md` §13.5、§3.4（回声抑制协同）、`questions.md` Q10
> 接口：`TtsEngine::speak(text, lang)` / `stop()` / `is_speaking()` / `is_lang_available(lang)`
> 当前状态：已完成 — PowerShell SAPI 方案实现完成，3 个 Tauri 命令 + 前端朗读按钮集成完成

## 实现
- [x] 定义 `TtsEngine` trait（async-trait）：`speak(text, lang)` / `stop()` / `is_speaking()` / `is_lang_available(lang)`（tts/mod.rs）
- [x] 定义 `TtsLang` 枚举：`Ja` / `Zh`（tts/mod.rs）
- [x] 实现 `SapiTtsEngine`（Windows PowerShell + System.Speech.Synthesis）（tts/mod.rs）
  - `speak`：生成 PowerShell 脚本，按语言筛选 voice，启动子进程播放
  - `stop`：kill 子进程 + wait 确保停止
  - `is_speaking`：检查子进程状态
  - `is_lang_available`：检查系统是否安装对应语音包
- [x] 实现 `NullTtsEngine` 兜底（tts/mod.rs）— TTS 不可用时不影响主功能
- [x] 实现 `create_engine()` 工厂函数（tts/mod.rs）— 失败时返回 NullTtsEngine
- [x] 集成到 `AppState`：`Arc<dyn TtsEngine>`（lib.rs）
- [x] 实现 Tauri 命令：`speak` / `stop_speaking` / `is_speaking`（lib.rs）
- [x] 前端集成：`commands.ts` 封装命令 + `SegmentCard` / `AnalysisPopup` 朗读按钮（含状态动画）
- [ ] 实现 `on_state` 回调，朗读开始/结束通知 `audio.set_tts_active`（回声抑制 Q10）— 待 P3
- [ ] 实现缺失语音包时 toast 提示
- [ ] 升级为 WinRT `SpeechSynthesizer`（性能更好，无需子进程）— 待后续

## 单元测试
- [ ] 单元测试：voice 选择逻辑（ja/zh 映射）与进程控制
- [ ] 单元测试：`is_speaking` 在起止点正确返回

## 集成验证
- [x] 集成验证：朗读日文 / 中文 / 例文正常出声 — PowerShell SAPI 方案验证通过
- [x] 集成验证：朗读期间可停止 — kill 进程验证通过
- [x] 集成验证：无效文本不崩溃 — NullTtsEngine 兜底
- [ ] 集成验证：朗读期间 audio 回声抑制生效（见 Q10 校准）— 待 P3
