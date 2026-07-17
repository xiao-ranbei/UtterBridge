import { useState } from 'react';
import { useSegments } from '../store/useSegments';
import { useSpeakers } from '../store/useSpeakers';
import { speak, stopSpeaking } from '../tauri/commands';
import type { Segment } from '../store/useSegments';
import type { TtsLang } from '../tauri/commands';

interface SegmentCardProps {
  segment: Segment;
  onAnalyze: (segment: Segment) => void;
  onPopup: (segment: Segment) => void;
  /** 超过此字符数显示"展开全文"提示 */
  longTextThreshold?: number;
}

const MODE_LABEL: Record<string, string> = {
  cloud: '云端',
  nllb: '离线',
  glossary: '词库',
};

const MODE_COLOR: Record<string, string> = {
  cloud: 'text-green-400',
  nllb: 'text-blue-400',
  glossary: 'text-yellow-400',
};

export function SegmentCard({ segment, onAnalyze, onPopup, longTextThreshold = 40 }: SegmentCardProps) {
  const { toggleSelect, selectedIds } = useSegments();
  const { speakers } = useSpeakers();
  const [copied, setCopied] = useState(false);
  const [speakingLang, setSpeakingLang] = useState<TtsLang | null>(null);

  const isLong = segment.ja.length > longTextThreshold || (segment.zh && segment.zh.length > longTextThreshold);

  const speaker = speakers.find((s) => s.id === segment.speakerId);
  const isSelected = selectedIds.includes(segment.id);

  const formatTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const handleAnalyzeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onAnalyze(segment);
  };

  const handleCopyZh = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!segment.zh) return;
    try {
      await navigator.clipboard.writeText(segment.zh);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // ignore
    }
  };

  const handleSpeak = async (e: React.MouseEvent, lang: TtsLang) => {
    e.stopPropagation();
    const text = lang === 'ja' ? segment.ja : segment.zh;
    if (!text) return;

    if (speakingLang === lang) {
      // 再次点击停止
      await stopSpeaking().catch(() => {});
      setSpeakingLang(null);
      return;
    }

    try {
      setSpeakingLang(lang);
      await speak(text, lang);
      // 估一下播放时长，结束后清除状态（简化处理：3s 后清除，实际应通过事件）
      setTimeout(() => setSpeakingLang(null), Math.max(text.length * 200, 2000));
    } catch {
      setSpeakingLang(null);
    }
  };

  const handleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    onPopup(segment);
  };

  return (
    <div
      onClick={() => toggleSelect(segment.id)}
      className={`px-3 py-2 border-b border-white/5 cursor-pointer transition-colors hover:bg-white/5 group ${
        isSelected ? 'bg-blue-500/20' : ''
      }`}
    >
      <div className="flex items-center gap-2 mb-1">
        <div
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: speaker?.color || '#4C8DFF' }}
        />
        <span className="text-xs text-white/60">{speaker?.name || (segment.speakerId === 'self' ? '自己' : '对方')}</span>
        <span className="text-xs text-white/30 ml-auto">{formatTime(segment.startMs)}</span>
      </div>

      <div className="text-xs leading-relaxed">
        <p className="text-white/90 mb-1 line-clamp-2">{segment.ja}</p>
        {segment.zh ? (
          <p className="text-white/50 line-clamp-2">{segment.zh}</p>
        ) : (
          <p className="text-white/20 italic text-[10px]">翻译中...</p>
        )}
        {isLong && (
          <button
            onClick={handleExpand}
            className="text-[10px] text-blue-400/70 hover:text-blue-400 mt-1 transition-colors"
          >
            展开全文 →
          </button>
        )}
      </div>

      <div className="flex items-center justify-between mt-1.5">
        <div className="flex items-center gap-1.5">
          {segment.translateMode && segment.zh && (
            <span className={`text-[9px] ${MODE_COLOR[segment.translateMode] || 'text-white/30'}`}>
              {MODE_LABEL[segment.translateMode] || segment.translateMode}
            </span>
          )}
          {segment.analysis && (
            <span className="text-[9px] text-green-400">✓ 已分析</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => handleSpeak(e, 'ja')}
            className={`text-[9px] transition-colors ${
              speakingLang === 'ja' ? 'text-purple-400' : 'text-white/30 hover:text-purple-400'
            }`}
            title="朗读日文"
          >
            {speakingLang === 'ja' ? '♪ 日' : '🔊 日'}
          </button>
          {segment.zh && (
            <>
              <button
                onClick={(e) => handleSpeak(e, 'zh')}
                className={`text-[9px] transition-colors ${
                  speakingLang === 'zh' ? 'text-purple-400' : 'text-white/30 hover:text-purple-400'
                }`}
                title="朗读中文"
              >
                {speakingLang === 'zh' ? '♪ 中' : '🔊 中'}
              </button>
              <button
                onClick={handleCopyZh}
                className="text-[9px] text-white/30 hover:text-green-400 transition-colors"
                title="复制中文译文"
              >
                {copied ? '✓' : '复制中'}
              </button>
            </>
          )}
          <button
            onClick={handleAnalyzeClick}
            className="text-[9px] text-white/30 hover:text-blue-400 transition-colors"
            title="AI 分析"
          >
            AI
          </button>
        </div>
      </div>
    </div>
  );
}
