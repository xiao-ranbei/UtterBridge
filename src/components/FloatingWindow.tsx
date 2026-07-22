import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { TopBar } from './TopBar';
import { SidePanel } from './SidePanel';
import { SegmentCard } from './SegmentCard';
import { Settings } from './Settings';
import { AnalysisPopup } from './AnalysisPopup';
import { ExportDialog } from './ExportDialog';
import { SegmentPopup } from './SegmentPopup';
import { SpeakerLegend } from './SpeakerLegend';
import { useSegments } from '../store/useSegments';
import { useStatus } from '../store/useStatus';
import { useSpeakers } from '../store/useSpeakers';
import type { Segment } from '../store/useSegments';
import type { ThemeMode } from '../hooks/useTheme';
import type { AppLanguage } from '../i18n';

// 上下文窗口：取最近 N 段作为分析背景
const CONTEXT_WINDOW = 6;
// 超过此字符数视为长段，点击可展开全文
const LONG_TEXT_THRESHOLD = 40;

interface FloatingWindowProps {
  /** 当前吸附边缘（none/left/right） */
  docked: 'none' | 'left' | 'right';
  /** 是否已收缩为细条 */
  collapsed: boolean;
  /** 是否因悬停而临时展开 */
  hoverExpanded: boolean;
  /** 解除吸附回调 */
  onUndock: () => void;
  /** 当前主题模式 */
  themeMode: ThemeMode;
  /** 当前界面语言 */
  language: AppLanguage;
  /** 切换主题 */
  onToggleTheme: () => void;
  /** 切换语言 */
  onToggleLanguage: () => void;
}

export function FloatingWindow({
  docked,
  collapsed,
  hoverExpanded,
  onUndock,
  themeMode,
  language,
  onToggleTheme,
  onToggleLanguage,
}: FloatingWindowProps) {
  const { t } = useTranslation();
  const { segments } = useSegments();
  const { isRecording, recordingStartedAt } = useStatus();
  const { loadSpeakers } = useSpeakers();
  const [showSettings, setShowSettings] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showSpeakers, setShowSpeakers] = useState(false);
  const [showSidePanel, setShowSidePanel] = useState(false);
  const [analyzeTarget, setAnalyzeTarget] = useState<Segment | null>(null);
  const [popupTarget, setPopupTarget] = useState<Segment | null>(null);

  // 首次挂载时加载全局说话人映射
  useEffect(() => {
    loadSpeakers();
  }, [loadSpeakers]);

  // 自动滚动：新段到达时滚到底部，用户手动上滚则暂停
  const scrollRef = useRef<HTMLDivElement>(null);
  const [userScrolledUp, setUserScrolledUp] = useState(false);

  // 监听用户滚动行为：判断是否在底部
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    setUserScrolledUp(!atBottom);
  }, []);

  // 新段到达时自动滚到底部（除非用户主动上滚过）
  useEffect(() => {
    if (!userScrolledUp) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [segments.length, userScrolledUp]);

  const handleAnalyze = useCallback((segment: Segment) => {
    setAnalyzeTarget(segment);
  }, []);

  const handlePopup = useCallback((segment: Segment) => {
    setPopupTarget(segment);
  }, []);

  // 取目标段之前的最近若干段作为上下文
  const contextSegments = analyzeTarget
    ? segments
        .filter((s) => s.startMs < analyzeTarget.startMs)
        .slice(-CONTEXT_WINDOW)
    : [];

  // 收起态：细条 UI（16px 宽，垂直显示状态点 + 录制时间 + 最近段摘要 tooltip）
  const isCollapsedUI = collapsed && !hoverExpanded;

  // 最近一段摘要（用于 tooltip）
  const latestSummary = useMemo(() => {
    const latest = segments[segments.length - 1];
    if (!latest) return '';
    const text = latest.zh || latest.ja || '';
    return text.length > 24 ? text.slice(0, 24) + '…' : text;
  }, [segments]);

  // 录制计时
  const elapsedSec = recordingStartedAt
    ? Math.floor((Date.now() - recordingStartedAt) / 1000)
    : 0;
  const elapsedLabel = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`;

  if (isCollapsedUI) {
    const dockTitle = docked === 'right' ? t('floating.dockedRight') : t('floating.dockedLeft');
    return (
      <div
        className="utterbridge-window utterbridge-collapsed h-screen flex flex-col items-center justify-between py-2 overflow-hidden"
        title={latestSummary || dockTitle}
      >
        {/* 顶部状态点 + 解除吸附 */}
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={onUndock}
            className="w-3 h-3 rounded-full bg-white/20 hover:bg-white/40 transition-colors"
            title={t('floating.undock')}
            aria-label={t('floating.undock')}
          />
          <span
            className={`w-2 h-2 rounded-full ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-white/30'}`}
          />
        </div>

        {/* 中部竖向录制时间 */}
        <div
          className="text-white/50 text-[10px]"
          style={{ writingMode: 'vertical-rl' }}
        >
          {isRecording ? elapsedLabel : t('floating.dormant')}
        </div>

        {/* 底部摘要首字 */}
        <div className="text-white/30 text-[10px]">
          {latestSummary ? latestSummary[0] : '—'}
        </div>
      </div>
    );
  }

  return (
    <div className="utterbridge-window h-screen flex flex-col overflow-hidden">
      <TopBar
        onOpenMenu={() => setShowSidePanel(true)}
      />

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto scrollbar-thin"
      >
        {segments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-white/30">
            <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-4">
              <span className="text-2xl">🎤</span>
            </div>
            <p className="text-xs">{t('floating.emptyHint')}</p>
            <p className="text-[10px] mt-1">{t('floating.emptySubHint')}</p>
          </div>
        ) : (
          segments.map((segment) => (
            <SegmentCard
              key={segment.id}
              segment={segment}
              onAnalyze={handleAnalyze}
              onPopup={handlePopup}
              longTextThreshold={LONG_TEXT_THRESHOLD}
            />
          ))
        )}
      </div>

      {/* 吸附展开态：右下角显示解除吸附按钮 */}
      {collapsed && hoverExpanded && (
        <button
          onClick={onUndock}
          className="absolute bottom-2 right-2 px-2 py-1 text-[10px] rounded bg-white/10 hover:bg-white/20 text-white/70 transition-colors"
          title={t('floating.undock')}
        >
          {t('floating.undock')}
        </button>
      )}

      {showSettings && <Settings onClose={() => setShowSettings(false)} />}
      {showExport && <ExportDialog onClose={() => setShowExport(false)} />}
      {showSpeakers && <SpeakerLegend onClose={() => setShowSpeakers(false)} />}
      <SidePanel
        open={showSidePanel}
        onClose={() => setShowSidePanel(false)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenExport={() => setShowExport(true)}
        onOpenSpeakers={() => setShowSpeakers(true)}
        onToggleTheme={onToggleTheme}
        onToggleLanguage={onToggleLanguage}
        themeMode={themeMode}
        language={language}
      />
      {popupTarget && (
        <SegmentPopup
          segment={popupTarget}
          onClose={() => setPopupTarget(null)}
        />
      )}
      {analyzeTarget && (
        <AnalysisPopup
          segment={analyzeTarget}
          contextSegments={contextSegments}
          onClose={() => setAnalyzeTarget(null)}
        />
      )}
    </div>
  );
}
