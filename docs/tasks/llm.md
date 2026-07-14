# 模块任务清单：llm（手动 AI 分析，OpenAI 兼容 / Ollama）

> 设计依据：`tech-design.md` §13.4
> 接口：`Analyzer` trait、`analyze(req)` → `AnalysisResult { directions: [3] }`

## 实现
- [ ] 定义 `Analyzer` trait 与 `AnalysisRequest` / `AnalysisResult`（client.rs）
- [ ] 实现 `CloudAnalyzer`（DeepSeek）组 prompt：`context` + `target` + `directions` 3 个（client.rs）
- [ ] 实现 `OllamaAnalyzer` 本地端点（client.rs）
- [ ] 实现 `json_schema` 解析，失败回退纯文本（client.rs）
- [ ] 实现可取消 `JoinHandle`（取消时中止请求/丢弃结果）

## 单元测试
- [ ] 单元测试：prompt 组装中 `context` + `target` + 方向数量结构正确
- [ ] 单元测试：JSON 解析成功与失败回退路径
- [ ] 单元测试：取消后不调用回调

## 集成验证
- [ ] 集成验证：点「分析」返回 3 方向例文，含上下文
- [ ] 集成验证：API Key 缺失提示设置；本地 Ollama 可达时走本地
- [ ] 集成验证：取消正在进行的分析不崩溃
