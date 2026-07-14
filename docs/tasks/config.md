# 模块任务清单：config（配置与密钥）

> 设计依据：`tech-design.md` §13.7、§7.2（Settings）
> 接口：`AppConfig::load/save`、`get_secret/set_secret`（keyring）

## 实现
- [ ] 定义 `AppConfig` 及子配置结构（model / translate / analysis / tts / audio / ui）（config.rs）
- [ ] 实现 `load` / `save`（`config.json`，含默认值合并）
- [ ] 实现 `get_secret` / `set_secret` 经 keyring / 系统凭据存 API Key
- [ ] 实现敏感度分级（公开配置 vs 密钥分离）

## 单元测试
- [ ] 单元测试：默认值、序列化往返、字段缺省合并
- [ ] 单元测试：密钥不落明文 `config.json`

## 集成验证
- [ ] 集成验证：修改设置即时持久化，重启恢复
- [ ] 集成验证：API Key 仅经密钥库存取，UI 不回显明文
