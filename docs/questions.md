# UtterBridge Open Questions / 待定项

> 记录需求/设计文档中未最终确定或延期细化的条目。
> 状态：`跟踪` = 实现时留意的风险；`已决议` = 已定方案（见归档，可追溯）。
> 关联文档：`requirements.md` · `high-level-design.md` · `tech-design.md` · `ui-design.md` · `plan.md`

---

## 一、跟踪风险（实现时留意）

### Q10. TTS 回声抑制校准
- 环路静音/标记丢弃可能误伤自己说话段；实现时实测增益闸门时长与边界，避免漏识自己发言。

---

## 二、已决议归档（全部采纳推荐，可追溯）

| 原项 | 决议 | 落点 |
|---|---|---|
| Q1 说话人拆分 | 拆分出 N 个子说话人；图例设"当前发言人"决定后续归属，历史段可右键改派 | tech-design §13.8 / §13.11 `split_speaker` |
| Q2 全局快捷键 | 分析 = `Ctrl+Shift+S`；开始/停止 = `Ctrl+Shift+R`；复制最新译文 = `Ctrl+Shift+C`（采纳推荐默认） | plan P4 / tech-design §13.11 |
| Q3 首启引导 | 非阻塞渐进式设置页（API Key + 模型下载进度 + TTS 检测），允许跳过进离线词库模式 | plan P0/P1 自检 |
| Q4 自动分析 | 开启时静音后防抖 3s 触发一次、用较便宜模型、每分钟调用上限 | requirements FR-09 |
| Q5 标记已用 | 会话内持久化高亮，导出含标记，不跨会话 | ui-design §5.4 |
| Q6 错误体系 | 统一 `AppError` 枚举，前端按 variant 映射提示 | tech-design §13.12 |
| Q7 多段上下文锚定 | 以最早选中段为锚，取其之前窗口内背景段；不连续时取各选中段之前窗口并集 | requirements FR-05 |
| Q8 模型下载 | 后台下载 + 进度 + hash 校验 + 失败重试，失败回退词库 | tech-design §11 |
| Q9 实时翻译限流 | 并发信号量=4、重试 3 次指数退避、默认轻量翻译模型、`manual_only` 默认关 | tech-design §13.3 |
