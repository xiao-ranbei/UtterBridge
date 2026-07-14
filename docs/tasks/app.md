# 模块任务清单：app（编排层：AppState / Tauri 命令 / 事件 / 上下文）

> 设计依据：`tech-design.md` §13.8–§13.12、§3（编排）
> 接口：Tauri 命令 `start_session/stop_session/analyze/speak/stop_speak/rename_speaker/split_speaker/export/update_settings/mark_direction_used/translate_segment`；事件 `segment/analysis/status/speaker_update/model_progress`
> 当前状态：进行中 — AppState/基础命令已完成，高级命令/事件/错误体系未实现

## 实现
- [x] 定义 `AppState` 容器（`lib.rs`）— 持有 `config` 和 `is_recording`
- [x] Tauri `run` 中构造并 `manage` AppState（`lib.rs`）
- [x] 实现 `start_session` / `stop_session` 命令（`lib.rs`）
- [x] 实现 `is_recording` / `get_config` / `save_config` 命令（`lib.rs`）
- [ ] 扩展 `AppState`：持有 `audio/whisper/translate/llm/tts/session/model` 模块实例
- [ ] 实现 `analyze` 命令：取上下文窗口（环形缓冲，最近 6 段 ∩ 2 分钟）+ 组请求 + emit
- [ ] 实现 `speak` / `stop_speak` / `rename_speaker` / `split_speaker` / `export` / `update_settings`
- [ ] **新增**：实现 `mark_direction_used` 命令：更新 `usedDirections` 并持久化
- [ ] **新增**：实现 `translate_segment` 命令：手动翻译模式下单段翻译
- [ ] 实现事件发射封装（segment / analysis / status / speaker_update / model_progress）
- [ ] 实现 `AppError` 全错误体系与前端友好映射
- [ ] 实现上下文窗口环形缓冲取交集逻辑（单段/多段）
- [ ] 实现说话人拆分流程：拆分输入 → 生成子说话人 → 设置当前发言人

## 单元测试
- [ ] 单元测试：上下文窗口环形缓冲取交集（6 ∩ 2min）逻辑
- [ ] 单元测试：多段分析上下文锚定逻辑（最早选中段为锚）
- [ ] 单元测试：命令参数校验与错误映射

## 集成验证
- [ ] 集成验证：端到端一条实时链路（采集 → 识别 → 翻译 → 前端显示）
- [ ] 集成验证：手动分析 + 导出 + 重分析全链路
- [ ] 集成验证：会话并发约束与取消安全
- [ ] 集成验证：`mark_direction_used` 持久化到 session.json
- [ ] 集成验证：手动翻译模式下 `translate_segment` 正常工作
