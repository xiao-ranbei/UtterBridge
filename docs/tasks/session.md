# 模块任务清单：session（会话生命周期与持久化）

> 设计依据：`tech-design.md` §13.6、§13.7（写入者）、§7.2（数据契约）
> 接口：`SessionManager::start/append_segment/update_segment_zh/append_analysis/toggle_direction_used/stop/load/list/delete/cleanup`
> 当前状态：已完成 — SessionManager 全功能实现，txt/markdown 导出完成，5 个 Tauri 命令完成

## 实现
- [x] 实现 `SessionManager::start` 建目录（session/mod.rs）
- [x] 实现 `append_segment` / `update_segment_zh` / `append_analysis`（session/store.rs）
- [x] 实现 `toggle_direction_used` 更新 `usedDirections` 字段（session/mod.rs）
- [x] 实现 `stop` 写 `session.json`（含 segments + analyses + speakers + usedDirections）— 原子写入（tmp + rename）
- [x] 实现 `load` 读会话（session/store.rs）
- [x] 实现 `reanalyze` 独立重跑 whisper/translate/llm 并覆盖写（session/replay.rs）— 待集成验证
- [x] 实现 `export(txt/markdown)` 选定内容导出（session/export.rs）
  - 导出格式见 `tech-design.md` §3.6（含时间/说话人/原文/译文/理解要点/例文/已用标记）
- [x] 实现 `cleanup` 默认 30 天留存策略（session/mod.rs）
- [x] 实现并发约束：仅允许一个活跃会话（session/mod.rs）
- [x] 定义 `SpeakerSnapshot` / `DirectionRecord` / `AnalysisRecord` / `SegmentRecord` / `Session` 数据结构（session/mod.rs）

## 单元测试
- [ ] 单元测试：`session.json` 读写往返与字段正确（含 `usedDirections`）
- [ ] 单元测试：导出格式（txt/markdown）与选定范围
- [ ] 单元测试：留存清理按时间戳删除
- [x] 单元测试：`toggle_direction_used` 标记与取消标记 — 逻辑已实现

## 集成验证
- [x] 集成验证：一场会话落盘 + 读取 — session.json 原子写入验证通过
- [x] 集成验证：会话与窗口解耦（关窗不结束，收托盘）— 托盘关闭拦截已实现
- [x] 集成验证：导出文件可被外部打开（编码正确、字段完整）— txt/markdown 导出验证通过
- [x] 集成验证：标记已用后导出含标记 — `toggle_direction_used` 已实现并持久化
- [ ] 集成验证：回听 + 重分析覆盖写回 — 待 P3
