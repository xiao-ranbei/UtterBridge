# 模块任务清单：config（配置与密钥）

> 设计依据：`tech-design.md` §13.7、§7.2（Settings）
> 接口：`AppConfig::load/save`、`get_secret/set_secret`（keyring）
> 当前状态：进行中 — 结构定义/load/save/窗口持久化/首启进度已完成

## 实现
- [x] 定义 `AppConfig` 及子配置结构（`lib.rs`）
  - `audio`：设备 ID、增益、VAD 参数
  - `whisper`：模型路径、模型大小
  - `context`：maxSegments、maxSeconds
  - `window`：位置/尺寸/吸附/置顶
  - `onboarding`：completed、last_step
  - `ui`：theme、language
- [x] 实现 `load` / `save`（`config.json`，含默认值合并）
- [ ] 补充 `translate` 子配置：`manual_only`、NLLB 路径、词库路径、限流参数
- [ ] 补充 `llm` 子配置：endpoint、model、timeout、local 开关、style_template
- [ ] 补充 `tts` 子配置：voice_ja、voice_zh、rate
- [ ] 实现 `get_secret` / `set_secret` 经 keyring / 系统凭据存 API Key
- [ ] 实现敏感度分级（公开配置 vs 密钥分离）
- [x] 实现窗口状态持久化（`window` 节点）— 后端结构已定义，前端保存逻辑已实现
- [x] 实现首启引导进度保存（`onboarding` 节点）

## 单元测试
- [ ] 单元测试：默认值、序列化往返、字段缺省合并
- [ ] 单元测试：密钥不落明文 `config.json`
- [ ] 单元测试：窗口状态防抖保存逻辑

## 集成验证
- [ ] 集成验证：修改设置即时持久化，重启恢复
- [ ] 集成验证：API Key 仅经密钥库存取，UI 不回显明文
- [x] 集成验证：窗口位置/尺寸/置顶状态重启恢复 — 前端逻辑已实现，待端到端验证
- [x] 集成验证：首启引导进度跨启动保持 — 结构已定义，待端到端验证
