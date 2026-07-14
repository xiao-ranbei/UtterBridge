# 模块任务清单：translate（实时翻译，独立模块，三级降级）

> 设计依据：`tech-design.md` §13.3、§5.2（指向）、§3（离线降级）
> 接口：`Translator` trait、`TranslateService::translate` → `TranslationResult { zh, mode }`

## 实现
- [ ] 定义 `Translator` trait 与 `TranslationResult` / `TranslateMode`（mod.rs）
- [ ] 实现 `CloudTranslator`（DeepSeek 调用）（cloud.rs）
- [ ] 实现 `NllbTranslator`（ONNX Runtime / `ort` 加载 NLLB-200）（nllb.rs）
- [ ] 实现 `GlossaryTranslator` 词库查词兜底（glossary.rs）
- [ ] 实现 `TranslateService` 三级降级链（cloud → nllb → glossary）
- [ ] 实现有界队列（Semaphore 限并发）+ 失败指数退避重试

## 单元测试
- [ ] 单元测试：降级链在"在线成功/离线/NLLB 缺失"下返回正确 `mode`
- [ ] 单元测试：限流队列并发上限与取消行为
- [ ] 单元测试：词库查词对术语替换正确

## 集成验证
- [ ] 集成验证：在线每段 ja→zh，emit `segment.zh` + `status.translationMode=cloud`
- [ ] 集成验证：断网时自动走 NLLB（`nllb`），模型缺失时走词库（`glossary`）
- [ ] 集成验证：首启 NLLB 模型缺失提示下载，下载后可离线整句翻译
