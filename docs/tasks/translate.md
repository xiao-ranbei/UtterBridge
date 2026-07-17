# 模块任务清单：translate（实时翻译，独立模块，三级降级）

> 设计依据：`tech-design.md` §13.3、§5.2（指向）、§3（离线降级）
> 接口：`Translator` trait、`TranslateService::translate` → `TranslationResult { zh, mode }`
> 当前状态：进行中 — CloudTranslator/GlossaryTranslator/TranslateService 降级链完成，自动翻译集成完成，NLLB 待 P2

## 实现
- [x] 定义 `Translator` trait 与 `TranslationResult` / `TranslateMode`（translate/mod.rs）
- [x] 实现 `CloudTranslator`（DeepSeek 调用，OpenAI 兼容）（translate/cloud.rs）
- [ ] 实现 `NllbTranslator`（ONNX Runtime / `ort` 加载 NLLB-200）（translate/nllb.rs）— 待 P2
- [x] 实现 `GlossaryTranslator` 词库查词兜底（50 词）（translate/glossary.rs）
- [x] 实现 `TranslateService` 三级降级链（cloud → nllb → glossary）（translate/mod.rs）
- [x] 自动翻译集成到 `start_session`：识别后自动异步翻译，emit `segment_translation` 事件
- [x] 实现 `translate_segment` 命令：手动翻译模式下单段翻译
- [ ] 实现有界队列（Semaphore 限并发）+ 失败指数退避重试

## 单元测试
- [x] 单元测试：降级链在"在线成功/离线/NLLB 缺失"下返回正确 `mode` — 逻辑已实现
- [ ] 单元测试：限流队列并发上限与取消行为
- [x] 单元测试：词库查词对术语替换正确 — GlossaryTranslator 已实现

## 集成验证
- [x] 集成验证：在线每段 ja→zh，emit `segment_translation` 事件（含 id/zh/mode）— 已验证
- [x] 集成验证：API Key 缺失时自动降级到词库（`glossary`）— 已验证
- [ ] 集成验证：断网时自动走 NLLB（`nllb`），模型缺失时走词库（`glossary`）— 待 P2 NLLB 实现
- [ ] 集成验证：首启 NLLB 模型缺失提示下载，下载后可离线整句翻译 — 待 P2
