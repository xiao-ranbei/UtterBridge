import type { Segment } from '../store/useSegments';
import { useSpeakers } from '../store/useSpeakers';
import { speak, stopSpeaking } from '../tauri/commands';
import type { TtsLang } from '../tauri/commands';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface SegmentPopupProps {
  segment: Segment;
  onClose: () => void;
}

export function SegmentPopup({ segment, onClose }: SegmentPopupProps) {
  const { t } = useTranslation();
  const { speakers } = useSpeakers();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [speakingLang, setSpeakingLang] = useState<TtsLang | null>(null);

  const speaker = speakers.find((s) => s.id === segment.speakerId);

  const formatTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const handleCopy = async (text: string, fieldId: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldId);
      setTimeout(() => setCopiedField(null), 1200);
    } catch {
      // ignore
    }
  };

  const handleSpeak = async (lang: TtsLang) => {
    const text = lang === 'ja' ? segment.ja : segment.zh;
    if (!text) return;

    if (speakingLang === lang) {
      await stopSpeaking().catch(() => {});
      setSpeakingLang(null);
      return;
    }

    try {
      setSpeakingLang(lang);
      await speak(text, lang);
      setTimeout(() => setSpeakingLang(null), Math.max(text.length * 200, 2000));
    } catch {
      setSpeakingLang(null);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 overflow-auto"
      onClick={onClose}
    >
      <div
        className="bg-gray-900/95 rounded-2xl w-[480px] max-h-[90vh] overflow-y-auto border border-white/10 my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 sticky top-0 bg-gray-900/95 backdrop-blur z-10">
          <div className="flex items-center gap-2">
            <div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: speaker?.color || '#4C8DFF' }}
            />
            <span className="text-sm text-white/80">
              {speaker?.name || (segment.speakerId === 'self' ? t('common.self') : t('common.other'))}
            </span>
            <span className="text-xs text-white/30 ml-2">{formatTime(segment.startMs)}</span>
          </div>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white/80 transition-colors text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* 日文全文 */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-medium text-white/70 flex items-center gap-1">
                <span className="text-blue-400">●</span> {t('segmentPopup.jaText')}
              </h3>
              <div className="flex gap-1">
                <button
                  onClick={() => handleSpeak('ja')}
                  className={`text-[10px] px-2 py-0.5 rounded transition-colors ${
                    speakingLang === 'ja'
                      ? 'text-purple-400 bg-purple-500/10'
                      : 'text-white/40 hover:text-purple-400'
                  }`}
                  title={t('segmentPopup.speakJa')}
                >
                  {speakingLang === 'ja' ? t('common.speaking') : t('common.speak')}
                </button>
                <button
                  onClick={() => handleCopy(segment.ja, 'ja')}
                  className="text-[10px] text-white/40 hover:text-white/80 px-2 py-0.5 rounded transition-colors"
                  title={t('segmentPopup.copyJa')}
                >
                  {copiedField === 'ja' ? t('common.copied') : t('common.copy')}
                </button>
              </div>
            </div>
            <p className="text-sm text-white/90 bg-black/20 rounded p-3 leading-relaxed whitespace-pre-wrap break-all">
              {segment.ja}
            </p>
          </section>

          {/* 中文译文 */}
          {segment.zh && (
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-medium text-white/70 flex items-center gap-1">
                  <span className="text-green-400">●</span> {t('segmentPopup.zhText')}
                </h3>
                <div className="flex gap-1">
                  <button
                    onClick={() => handleSpeak('zh')}
                    className={`text-[10px] px-2 py-0.5 rounded transition-colors ${
                      speakingLang === 'zh'
                        ? 'text-purple-400 bg-purple-500/10'
                        : 'text-white/40 hover:text-purple-400'
                    }`}
                    title={t('segmentPopup.speakZh')}
                  >
                    {speakingLang === 'zh' ? t('common.speaking') : t('common.speak')}
                  </button>
                  <button
                    onClick={() => handleCopy(segment.zh!, 'zh')}
                    className="text-[10px] text-white/40 hover:text-white/80 px-2 py-0.5 rounded transition-colors"
                    title={t('segmentPopup.copyZh')}
                  >
                    {copiedField === 'zh' ? t('common.copied') : t('common.copy')}
                  </button>
                </div>
              </div>
              <p className="text-sm text-white/80 bg-black/20 rounded p-3 leading-relaxed whitespace-pre-wrap break-all">
                {segment.zh}
              </p>
            </section>
          )}

          {/* 元信息 */}
          <section className="text-[10px] text-white/30 space-y-1 pt-2 border-t border-white/5">
            <div>{t('segmentPopup.segmentId', { id: segment.id })}</div>
            <div>
              {t('segmentPopup.timeRange', { start: formatTime(segment.startMs), end: formatTime(segment.endMs) })}
            </div>
            {segment.translateMode && (
              <div>{t('segmentPopup.translateMode', { mode: segment.translateMode })}</div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
