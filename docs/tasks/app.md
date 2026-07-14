# 模块任务清单：app（编排层：AppState / Tauri 命令 / 事件 / 上下文）

> 设计依据：`tech-design.md` §13.8–§13.12、§3（编排）
> 接口：Tauri 命令 `start_session/stop_session/analyze/speak/stop_speak/rename_speaker/split_speaker/export/update_settings`；事件 `segment/analysis/status/speaker_update`

## 实现
- [ ] 定义 `AppState` 容器与 `CancelToken`（app_state.rs）
- [ ] Tauri `setup` 中构造并 `manage` 各模块（`audio/whisper/translate/llm/tts/session/config`）
- [ ] 实现 `start_session` / `stop_session` 命令（commands.rs）
- [ ] 实现 `analyze` 命令：取上下文窗口（环形缓冲，最近 6 段 ∩ 2 分钟）+ 组请求 + emit（commands.rs）
- [ ] 实现 `speak` / `stop_speak` / `rename_speaker` / `split_speaker` / `export` / `update_settings`
- [ ] 实现事件发射封装（segment / analysis / status / speaker_update）
- [ ] 实现 `AppError` 全错误体系与前端友好映射

## 单元测试
- [ ] 单元测试：上下文窗口环形缓冲取交集（6 ∩ 2min）逻辑
- [ ] 单元测试：命令参数校验与错误映射

## 集成验证
- [ ] 集成验证：端到端一条实时链路（采集 → 识别 → 翻译 → 前端显示）
- [ ] 集成验证：手动分析 + 导出 + 重分析全链路
- [ ] 集成验证：会话并发约束与取消安全
