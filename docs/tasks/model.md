# 模块任务清单：model（模型管理）

> 设计依据：`tech-design.md` §13.13
> 接口：`ModelManager::new/has_whisper/has_nllb/download_whisper/download_nllb/whisper_path/nllb_path`

## 实现
- [ ] 定义 `ModelManager` 结构与 `ModelMeta`（manager.rs）
- [ ] 实现 `has_whisper` / `has_nllb` 检查模型文件是否存在
- [ ] 实现 `whisper_path` / `nllb_path` 获取模型路径
- [ ] 实现 `download_whisper`：流式下载 + 进度回调 + SHA256 校验 + 失败重试（最多 3 次）
- [ ] 实现 `download_nllb`：同上
- [ ] 实现断点续传支持（HTTP Range）
- [ ] 实现 `model_progress` 事件推前端（进度百分比）
- [ ] 定义默认模型来源 URL（huggingface / 预配置 CDN）
- [ ] 实现模型目录初始化（`{appConfigDir}/models/`）

## 单元测试
- [ ] 单元测试：模型元信息正确性（URL、大小、hash）
- [ ] 单元测试：路径生成逻辑（不同模型名）
- [ ] 单元测试：进度回调正确触发

## 集成验证
- [ ] 集成验证：首启引导中下载 Whisper 模型，进度显示正常
- [ ] 集成验证：首启引导中下载 NLLB 模型，进度显示正常
- [ ] 集成验证：下载中断后恢复（断点续传）
- [ ] 集成验证：校验失败自动重试
- [ ] 集成验证：跳过下载后，应用可进入离线词库模式
- [ ] 集成验证：模型切换（small → medium）正常加载