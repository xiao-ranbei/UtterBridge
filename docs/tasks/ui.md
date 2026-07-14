# 模块任务清单：ui（前端悬浮窗与交互）

> 设计依据：`ui-design.md` v0.4、`tech-design.md` §13.9
> 接口：`events.ts`（Tauri 监听）、`commands.ts`（invoke）、store（`useSegments/useSpeakers/useSettings/useStatus`）

## 实现
- [ ] 初始化 React + Vite + Tailwind + Tauri 壳，毛玻璃悬浮窗 `FloatingWindow`（置顶/拖拽）
- [ ] 实现 store：状态切片 `useSegments/useSpeakers/useSettings/useStatus` 与 reducer
- [ ] 实现通信层 `events.ts`（监听 segment/analysis/status/speaker_update）+ `commands.ts`（invoke）
- [ ] 实现 `TopBar`：实时状态指示 / 会话计时 / 语言切换（中/日/英）/ 设置入口
- [ ] 实现 `SegmentCard`：日文 / 中文，多选（selectedIds），段操作（复制 / 朗读 / 标记）
- [ ] 实现 `SegmentPopup`：长段点击放大弹窗
- [ ] 实现 `AnalysisPanel`：3 方向卡（复制 / 朗读 / 标记已用）
- [ ] 实现 `SpeakerLegend`：speaker 重命名 / 拆分
- [ ] 实现 `Settings` 三语设置页（模型 / 翻译 / 分析 / TTS / 音频 / 界面）
- [ ] 接入全局快捷键 Ctrl+Shift+S 分析 / Ctrl+Shift+R 开始·停止 / Ctrl+Shift+C 复制
- [ ] 实现三语 i18n 文案切换

## 单元测试
- [ ] 单元测试：store reducer（`toggleSelect` / `setAnalysis` / `setStatus` 正确）
- [ ] 单元测试：i18n 文案按语言切换

## 集成验证
- [ ] 集成验证：接 `segment` 事件实时渲染日/中
- [ ] 集成验证：点「分析」展示 3 方向例文，复制/朗读可用
- [ ] 集成验证：Ctrl+Shift+S 触发分析；窗口最小化收托盘；贴边隐藏
