# 模块任务清单：ui（前端悬浮窗与交互）

> 设计依据：`ui-design.md` v0.4、`tech-design.md` §13.9、§14（首启引导）
> 接口：`events.ts`（Tauri 监听）、`commands.ts`（invoke）、store（`useSegments/useSpeakers/useStatus`）
> 当前状态：进行中 — 基础组件/store/通信层/设置页/分析弹窗/贴边隐藏/托盘已完成，完整样式打磨待实现

## 实现 — 已完成
- [x] 初始化 React + Vite + Tailwind + Tauri 壳，悬浮窗 `FloatingWindow`（置顶/拖拽）
- [x] 实现 store：`useSegments`（addSegment/updateSegmentTranslation）
- [x] 实现 store：`useStatus`（isRecording/isAnalyzing/isTranslating/recordingTime/recordingStartedAt）
- [x] 实现 store：`useSpeakers`（loadSpeakers/addSpeaker/renameSpeaker/setCurrentSpeaker，默认 self/other 两人，乐观更新 + 回滚）
- [x] 实现通信层 `events.ts`（监听 segment/segment_translation/analysis/status/tray-toggle-recording）
- [x] 实现通信层 `commands.ts`（全部 Tauri 命令封装：session/speaker/tts/window）
- [x] 实现 `window.ts`（getWindowPosition/setWindowPosition/getWindowSize/setWindowSize/setAlwaysOnTop）
- [x] 实现 `types/config.ts`（AppConfig 及子配置 TypeScript 类型，含 speakers/WindowConfig 扩展）
- [x] 实现 `types/session.ts`（SpeakerSnapshot/DirectionRecord/AnalysisRecord/SegmentRecord/Session/SessionListItem/ExportFormat）
- [x] 实现窗口状态持久化（位置/尺寸/置顶/吸附/收起状态自动保存与恢复）
- [x] 实现 `Onboarding` 首启引导骨架（隐私声明弹窗）
- [x] 实现 `FloatingWindow` 基础布局（TopBar + 分段卡片流 + 空状态提示 + 贴边收起态 UI）
- [x] 实现 `TopBar` 组件：实时状态指示 / 会话计时 / 开始/停止按钮 / 导出 / 说话人管理 / 设置入口
- [x] 实现 `SegmentCard` 组件：日文 / 中文，翻译模式标签，段操作（复制/朗读/AI 分析/展开全文）
  - 复制：复制中文译文
  - 状态指示：翻译模式标签（云端/离线/词库）
  - 长段截断：超过 40 字符显示"展开全文"按钮
- [x] 实现 `SegmentPopup`：长段点击放大弹窗（日文/中文全文 + 朗读 + 复制 + 元信息）
- [x] 实现 `AnalysisPopup`：3 方向卡（复制中+日 / 朗读 / 上下文预览）
- [x] 实现 `SpeakerLegend`：speaker 重命名（内联编辑 + Enter 保存 / Escape 取消）/ 持久化到 config.json
- [x] 实现 `Settings` 设置页（翻译/LLM/Whisper 配置，API Key 输入）
- [x] 实现 `ExportDialog`：会话列表 + 格式选择（md/txt）+ 删除 + 导出结果路径显示
- [x] 实现贴边自动隐藏（`useEdgeDock` hook）
  - ≤20px 吸附阈值
  - 收起为 16px 细条，显示状态点 + 竖向时间 + 摘要首字
  - 鼠标悬停 200ms 后展开，移出收回
  - 悬停 tooltip 显示最近段摘要
  - 解除吸附按钮
- [x] 实现托盘交互（前端）
  - 监听 `tray-toggle-recording` 事件，切换开始/停止录制
  - 窗口关闭收托盘（后端拦截）

## 实现 — 待完成
- [ ] 实现 `useOnboarding` store 管理首启引导进度
- [ ] 完善 `Onboarding` 首启引导组件
  - 步骤：隐私声明 → 基础设置 → 模型下载 → LLM 设置 → TTS 检测 → 完成
  - 每步可跳过（隐私除外）
  - 进度保存，下次从未完成步骤继续
- [x] 实现三语 i18n 文案切换（zh/ja/en）（i18next + react-i18next + src/i18n/locales/{zh,ja,en}.ts + TopBar 语言切换按钮 + 所有组件 useTranslation + config.ui.language 持久化）
- [x] 实现主题切换（跟随系统 + 浅/深可选）（src/hooks/useTheme.ts + localStorage 持久化 + matchMedia 监听系统主题 + TopBar 主题切换按钮 + index.css 浅色模式覆盖 + config.ui.theme 持久化）
- [ ] 接入全局快捷键 Ctrl+Shift+S 分析 / Ctrl+Shift+R 开始·停止 / Ctrl+Shift+C 复制

## 单元测试
- [ ] 单元测试：store reducer（`updateSegmentTranslation` / `renameSpeaker` 正确）
- [ ] 单元测试：i18n 文案按语言切换
- [ ] 单元测试：首启引导步骤状态管理

## 集成验证
- [x] 集成验证：接 `segment` 事件实时渲染日/中 — 已验证
- [x] 集成验证：点「分析」展示 3 方向例文，复制/朗读可用 — 已验证
- [x] 集成验证：窗口最小化收托盘 — 已验证
- [x] 集成验证：贴边隐藏/展开、细条 tooltip 正常 — 已验证
- [x] 集成验证：托盘图标状态切换、右键菜单、首次关窗提示 — 已验证
- [x] 集成验证：窗口位置/尺寸重启恢复 — 已验证
- [x] 集成验证：说话人重命名持久化 — 已验证
- [x] 集成验证：长段截断 + 全文弹窗 — 已验证
