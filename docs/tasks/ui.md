# 模块任务清单：ui（前端悬浮窗与交互）

> 设计依据：`ui-design.md` v0.4、`tech-design.md` §13.9、§14（首启引导）
> 接口：`events.ts`（Tauri 监听）、`commands.ts`（invoke）、store（`useSegments/useSpeakers/useSettings/useStatus/useOnboarding`）
> 当前状态：进行中 — 工程壳/基础组件骨架/store/通信层/窗口持久化已完成，完整功能未实现

## 实现 — 已完成
- [x] 初始化 React + Vite + Tailwind + Tauri 壳，悬浮窗 `FloatingWindow`（置顶/拖拽）
- [x] 实现 store：`useSegments`（addSegment/updateSegmentZh/appendAnalysis/markDirectionUsed/toggleSelect）
- [x] 实现 store：`useStatus`（isRecording/isAnalyzing/isTranslating/recordingTime）
- [x] 实现 store：`useSpeakers`（addSpeaker/renameSpeaker/setCurrentSpeaker，默认 self/other 两人）
- [x] 实现通信层 `events.ts`（监听 segment/analysis/status/speaker_update）
- [x] 实现通信层 `commands.ts`（invoke: start/stop_session, is_recording, get/save_config）
- [x] 实现 `window.ts`（getWindowPosition/setWindowPosition/getWindowSize/setWindowSize/setAlwaysOnTop）
- [x] 实现 `types/config.ts`（AppConfig 及子配置 TypeScript 类型）
- [x] 实现窗口状态持久化（位置/尺寸/置顶状态自动保存与恢复）
- [x] 实现 `Onboarding` 首启引导骨架（隐私声明弹窗，3 步简化版）
- [x] 实现 `FloatingWindow` 基础布局（TopBar + 分段卡片流 + 空状态提示）
- [x] 实现 `TopBar` 组件骨架
- [x] 实现 `SegmentCard` 组件骨架

## 实现 — 待完成
- [ ] 实现 `useOnboarding` store 管理首启引导进度
- [ ] 完善 `TopBar`：实时状态指示 / 会话计时 / 语言切换（中/日/英）/ 设置入口
- [ ] 完善 `SegmentCard`：日文 / 中文，多选（selectedIds），段操作（复制/朗读/更多）
  - 复制：默认中文，长按/右键可选日文/双语
  - 状态指示：翻译中/分析中/已分析/失败
- [ ] 实现 `SegmentPopup`：长段点击放大弹窗（日 2 行 + 中 2 行后截断）
- [ ] 实现 `AnalysisPanel`：3 方向卡（复制中+日组合 / 朗读 / 标记已用）
- [ ] 实现 `SpeakerLegend`：speaker 重命名 / 拆分（2~9 人）/ 当前发言人设置 / 历史段改派
- [ ] 实现 `Settings` 三语设置页（模型 / 翻译 / 分析 / TTS / 音频 / 界面 / 隐私）
- [ ] 完善 `Onboarding` 首启引导组件
  - 步骤：隐私声明 → 基础设置 → 模型下载 → LLM 设置 → TTS 检测 → 完成
  - 每步可跳过（隐私除外）
  - 进度保存，下次从未完成步骤继续
- [ ] 实现托盘交互
  - 关窗收托盘，不退出应用
  - 托盘图标颜色区分状态（灰=空闲/红=录制）
  - 托盘右键菜单：显示/隐藏、开始/停止、设置、退出
  - 首次关窗弹窗提示（可勾选不再提示）
- [ ] 实现贴边自动隐藏
  - ≤20px 吸附阈值
  - 收起为 16px 细条，显示状态点+竖向时间
  - 鼠标移入展开，移出延时 500ms 收起
  - 悬停 tooltip 显示最近段摘要
- [ ] 接入全局快捷键 Ctrl+Shift+S 分析 / Ctrl+Shift+R 开始·停止 / Ctrl+Shift+C 复制
- [ ] 实现三语 i18n 文案切换（zh/ja/en）

## 单元测试
- [ ] 单元测试：store reducer（`toggleSelect` / `setAnalysis` / `setStatus` / `markDirectionUsed` 正确）
- [ ] 单元测试：i18n 文案按语言切换
- [ ] 单元测试：首启引导步骤状态管理

## 集成验证
- [ ] 集成验证：接 `segment` 事件实时渲染日/中
- [ ] 集成验证：点「分析」展示 3 方向例文，复制/朗读/标记已用可用
- [ ] 集成验证：Ctrl+Shift+S 触发分析；窗口最小化收托盘
- [ ] 集成验证：首启引导流程完整，跳过后可进入主界面
- [ ] 集成验证：贴边隐藏/展开、细条 tooltip 正常
- [ ] 集成验证：托盘图标状态切换、右键菜单、首次关窗提示
- [ ] 集成验证：窗口位置/尺寸重启恢复
