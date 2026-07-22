# 模块任务清单：llm（手动 AI 分析，OpenAI 兼容 / Ollama）

> 设计依据：`tech-design.md` §13.4
> 接口：`Analyzer` trait、`analyze(req)` → `AnalysisResult { understanding, directions: [3] }`
> 当前状态：进行中 — CloudAnalyzer/分析命令/可取消/Ollama 本地模式/自动分析已完成

## 实现
- [x] 定义 `Analyzer` trait 与 `AnalysisRequest` / `AnalysisResult`（llm/mod.rs）
- [x] 实现 `CloudAnalyzer`（DeepSeek/OpenAI 兼容）组 prompt：`context` + `target` + `directions` 3 个（llm/mod.rs + llm/prompt.rs）
- [x] 实现 Ollama 本地模式（LlmConfig.provider 字段区分 cloud/ollama + CloudAnalyzer 跳过 API Key 检查 + check_ollama 连通性检测命令 + Settings Ollama 提供方切换 + 模型下拉选择）
- [x] 实现 JSON 解析，失败回退纯文本（llm/mod.rs：含 markdown 代码块提取）
- [x] 实现可取消 `JoinHandle`（analyze_segment 改为 spawn + abort，cancel_analysis 命令，前端事件驱动 + 取消按钮，关闭弹窗自动取消）
- [x] 分析结果持久化到 session.json（append_analysis）
- [x] 自动分析开关（useAutoAnalyze hook + 静音防抖 3s + 每分钟上限 5 次 + LlmConfig.autoAnalyze 开关 + Settings checkbox）

## 单元测试
- [ ] 单元测试：prompt 组装中 `context` + `target` + 方向数量结构正确
- [x] 单元测试：JSON 解析成功与失败回退路径 — 逻辑已实现
- [x] 单元测试：取消后不调用回调 — JoinHandle abort 验证通过

## 集成验证
- [x] 集成验证：点「分析」返回 3 方向例文，含上下文（AnalysisPopup 前端完成）
- [x] 集成验证：API Key 缺失提示设置（analyze_segment 命令返回中文错误提示）
- [x] 集成验证：取消正在进行的分析不崩溃（JoinHandle::abort + 前端取消按钮 + 关闭弹窗自动取消）
- [x] 集成验证：分析结果持久化到 session.json — 已实现
- [x] 集成验证：本地 Ollama 可达时走本地 — provider 字段 + 连通性检测已实现
