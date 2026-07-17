# 模块任务清单：config（配置与密钥）

> 设计依据：`tech-design.md` §13.7、§7.2（Settings）
> 接口：`AppConfig::load/save`、`get_secret/set_secret`（keyring）
> 当前状态：已完成 — 结构定义/load/save/窗口持久化/首启进度/translate+llm配置/密钥存储已完成

## 实现
- [x] 定义 `AppConfig` 及子配置结构（`lib.rs`）
  - `audio`：设备 ID、增益、VAD 参数
  - `whisper`：模型路径、模型大小
  - `context`：maxSegments、maxSeconds
  - `window`：位置/尺寸/吸附/置顶/展开/collapsed/dock/first_close_hinted
  - `onboarding`：completed、last_step
  - `ui`：theme、language
  - `translate`：cloud_endpoint、cloud_api_key（keyring）、cloud_model、auto_translate
  - `llm`：endpoint、api_key（keyring）、model、timeout_secs、custom_prompt
  - `session`：retention_days、record_audio
  - `speakers`：Vec<SpeakerMap>（全局说话人映射，跨会话生效）
- [x] 实现 `load` / `save`（`config.json`，含默认值合并）（`lib.rs`）
- [x] 实现 `get_secret` / `set_secret` 经 keyring / 系统凭据存 API Key（`secret.rs`）
- [x] 实现敏感度分级（公开配置 vs 密钥分离）— API Key 在 config.json 中标记 `#[serde(skip_serializing)]`
- [x] 实现窗口状态持久化（`window` 节点）— 后端结构已定义，前端保存逻辑已实现
- [x] 实现首启引导进度保存（`onboarding` 节点）
- [x] 实现全局说话人映射持久化（`speakers` 节点）— `#[serde(default)]` 兼容旧配置

## 单元测试
- [ ] 单元测试：默认值、序列化往返、字段缺省合并
- [x] 单元测试：密钥不落明文 `config.json` — API Key 存入 Windows 凭据管理器，config.json 不含密钥
- [ ] 单元测试：窗口状态防抖保存逻辑

## 集成验证
- [x] 集成验证：修改设置即时持久化，重启恢复 — 已实现
- [x] 集成验证：API Key 仅经密钥库存取，UI 不回显明文 — keyring 方案验证通过
- [x] 集成验证：窗口位置/尺寸/置顶状态重启恢复 — 已验证
- [x] 集成验证：首启引导进度跨启动保持 — 已实现
- [x] 集成验证：说话人映射跨会话持久化 — 已验证
- [x] 集成验证：吸附/收起状态持久化 — 已验证
