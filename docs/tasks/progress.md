# 总体进度清单

> 各模块任务明细见 `docs/tasks/<module>.md`。
> 图例：`[ ]` 未开始 · `[~]` 进行中 · `[x]` 完成。

## 模块进度
- [ ] audio — 音频采集 / 分路 VAD / 混音 / 回声抑制（`audio.md`）
- [ ] whisper — 本地识别（`whisper.md`）
- [ ] translate — 实时翻译三级降级（`translate.md`）
- [ ] llm — 手动 AI 分析（`llm.md`）
- [ ] tts — 本地语音播报（`tts.md`）
- [ ] session — 会话生命周期与持久化（`session.md`）
- [ ] config — 配置与密钥（`config.md`）
- [ ] app — 编排层：命令/事件/上下文（`app.md`）
- [ ] ui — 前端悬浮窗与交互（`ui.md`）

## 里程碑对照（`plan.md` P0–P4）
- P0 MVP：audio + whisper + ui（基础）+ app（最小命令）
- P1：translate + llm + config + ui（分析面板）
- P2：tts + session（导出）+ ui（复制/朗读）
- P3：session（重分析）+ ui（三语/贴边/说话人拆分）+ 全局快捷键/托盘
- P4：自动分析 + 发布 + 用户文档

## 开放项跟踪
- `questions.md` Q10（TTS 回声校准）：于 `tts.md` / `audio.md` 集成验证中落地
