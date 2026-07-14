# 模块任务清单：session（会话生命周期与持久化）

> 设计依据：`tech-design.md` §13.6、§13.7（写入者）、§7.2（数据契约）
> 接口：`SessionManager::start/append_segment/update_segment_zh/append_analysis/mark_direction_used/stop/load/reanalyze/export/cleanup`

## 实现
- [ ] 实现 `SessionManager::start` 建目录与 `wav` 混音写入（recorder.rs）
- [ ] 实现 `append_segment` / `update_segment_zh` / `append_analysis`（store.rs）
- [ ] **新增**：实现 `mark_direction_used` 更新 `usedDirections` 字段
- [ ] 实现 `stop` 写 `session.json`（含 segments + analyses + speakers + usedDirections）
- [ ] 实现 `load` 读会话 + `reanalyze` 独立重跑 whisper/translate/llm 并覆盖写（replay.rs）
- [ ] 实现 `export(txt/markdown)` 选定内容导出（export.rs）
  - 导出格式见 `tech-design.md` §3.6（含时间/说话人/原文/译文/理解要点/例文/已用标记）
- [ ] 实现 `cleanup` 默认 30 天留存策略
- [ ] 实现并发约束：仅允许一个活跃会话

## 单元测试
- [ ] 单元测试：`session.json` 读写往返与字段正确（含 `usedDirections`）
- [ ] 单元测试：导出格式（txt/markdown）与选定范围
- [ ] 单元测试：留存清理按时间戳删除
- [ ] **新增**：单元测试：`usedDirections` 标记与取消标记

## 集成验证
- [ ] 集成验证：一场会话落盘 + 回听 + 重分析覆盖写回
- [ ] 集成验证：会话与窗口解耦（关窗不结束，收托盘）
- [ ] 集成验证：导出文件可被外部打开（编码正确、字段完整）
- [ ] **新增**：集成验证：标记已用后导出含标记
