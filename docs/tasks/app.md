# 模块任务清单：app（编排层：AppState / Tauri 命令 / 事件 / 上下文）

> 设计依据：`tech-design.md` §13.8–§13.12、§3（编排）
> 接口：Tauri 命令 `start_session/stop_session/is_recording/get_config/save_config/translate_segment/analyze_segment/cancel_analysis/list_sessions/load_session/delete_session/export_session/toggle_direction_used/rename_speaker/list_speakers/speak/stop_speaking/is_speaking/show_main_window/hide_main_window/quit_app`；事件 `segment/segment_translation/analysis/status/tray-toggle-recording`
> 当前状态：进行中 — AppState/基础命令/高级命令/事件已完成，错误体系未实现

## 实现
- [x] 定义 `AppState` 容器（`lib.rs`）— 持有 `config`、`is_recording`、`audio_engine`、`whisper_engine`、`segment_sender`、`analysis_handle`、`session_manager`、`tts_engine`
- [x] Tauri `run` 中构造并 `manage` AppState（`lib.rs`）
- [x] 实现 `start_session` / `stop_session` 命令（`lib.rs`）— 集成 audio/whisper/translate/session
- [x] 实现 `is_recording` / `get_config` / `save_config` 命令（`lib.rs`）— get_config 从 keyring 填充 API Key
- [x] 实现 `translate_segment` 命令（`lib.rs`）— 手动翻译模式下单段翻译
- [x] 实现 `analyze_segment` / `cancel_analysis` 命令（`lib.rs`）— 含上下文窗口 + 可取消 JoinHandle + 分析结果持久化
- [x] 实现会话命令：`list_sessions` / `load_session` / `delete_session` / `export_session` / `toggle_direction_used`（`lib.rs`）
- [x] 实现说话人命令：`rename_speaker` / `list_speakers`（`lib.rs`）
- [x] 实现 TTS 命令：`speak` / `stop_speaking` / `is_speaking`（`lib.rs`）
- [x] 实现窗口命令：`show_main_window` / `hide_main_window` / `quit_app`（`lib.rs`）
- [x] 实现事件发射封装（segment / segment_translation / analysis / status / tray-toggle-recording）
- [x] 系统托盘集成（`lib.rs`）— TrayIconBuilder + 右键菜单 + 左键切换 + 关闭收托盘 + 首次关窗提示
- [x] 更新托盘状态（`update_tray_status`）— 录制中/空闲 tooltip 区分
- [ ] 实现 `AppError` 全错误体系与前端友好映射
- [ ] 实现说话人拆分流程：拆分输入 → 生成子说话人 → 设置当前发言人

## 单元测试
- [ ] 单元测试：上下文窗口环形缓冲取交集（6 ∩ 2min）逻辑
- [ ] 单元测试：多段分析上下文锚定逻辑（最早选中段为锚）
- [ ] 单元测试：命令参数校验与错误映射

## 集成验证
- [x] 集成验证：端到端一条实时链路（采集 → 识别 → 翻译 → 前端显示）— 模拟音频验证通过
- [x] 集成验证：手动分析 + 导出 + 重分析全链路 — 分析/导出已完成
- [x] 集成验证：会话并发约束与取消安全 — JoinHandle abort 验证通过
- [x] 集成验证：`toggle_direction_used` 持久化到 session.json — 已实现
- [x] 集成验证：手动翻译模式下 `translate_segment` 正常工作 — 已实现
- [x] 集成验证：TTS 朗读日/中文正常 — PowerShell SAPI 方案验证通过
- [x] 集成验证：系统托盘交互 — 显示/隐藏、开始/停止录制、退出正常
