import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { Segment } from '../store/useSegments';
import { analyzeSegment, cancelAnalysis, speak, stopSpeaking } from '../tauri/commands';
import type { AnalysisResult, TtsLang } from '../tauri/commands';
import { onAnalysis } from '../tauri/events';

interface AnalysisPopupProps {
  segment: Segment;
  contextSegments: Segment[];
  onClose: () => void;
}

export function AnalysisPopup({ segment, contextSegments, onClose }: AnalysisPopupProps) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [speakingDir, setSpeakingDir] = useState<string | null>(null); // `${idx}-${lang}`

  // 监听 analysis 事件，匹配当前 segmentId
  useEffect(() => {
    const unlisten = onAnalysis((event) => {
      if (event.segment_id !== segment.id) return;
      setLoading(false);
      if (event.error) {
        setError(event.error);
      } else if (event.result) {
        setResult(event.result);
        setError(null);
      }
    });
    return () => {
      unlisten.then((unlistenFn) => unlistenFn());
    };
  }, [segment.id]);

  // 关闭时取消正在进行的分析
  useEffect(() => {
    return () => {
      cancelAnalysis().catch(() => {});
    };
  }, []);

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const context = contextSegments.map((s) => ({
        speaker_id: s.speakerId,
        ja: s.ja,
        zh: s.zh || null,
      }));
      const target = {
        speaker_id: segment.speakerId,
        ja: segment.ja,
        zh: segment.zh || null,
      };
      await analyzeSegment(segment.id, context, target, null);
      // 结果通过 analysis 事件返回
    } catch (e) {
      setLoading(false);
      setError(String(e));
    }
  };

  const handleCancel = async () => {
    await cancelAnalysis();
    setLoading(false);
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

  const handleSpeakDir = async (text: string, lang: TtsLang, key: string) => {
    if (speakingDir === key) {
      await stopSpeaking().catch(() => {});
      setSpeakingDir(null);
      return;
    }
    try {
      setSpeakingDir(key);
      await speak(text, lang);
      setTimeout(() => setSpeakingDir(null), Math.max(text.length * 200, 2000));
    } catch {
      setSpeakingDir(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 overflow-auto">
      <div className="bg-gray-900/95 rounded-2xl w-[440px] max-h-[90vh] overflow-y-auto border border-white/10 my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 sticky top-0 bg-gray-900/95 backdrop-blur z-10">
          <h2 className="text-base font-semibold text-white">{t('analysisPopup.title')}</h2>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white/80 transition-colors text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* 目标段 */}
          <section className="bg-black/30 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                segment.speakerId === 'self'
                  ? 'bg-green-500/20 text-green-400'
                  : 'bg-blue-500/20 text-blue-400'
              }`}>
                {segment.speakerId === 'self' ? t('common.self') : t('common.other')}
              </span>
              <span className="text-[10px] text-white/30">{t('analysisPopup.pending')}</span>
            </div>
            <p className="text-xs text-white/90 mb-1">{segment.ja}</p>
            {segment.zh && (
              <p className="text-xs text-white/50">{segment.zh}</p>
            )}
          </section>

          {/* 分析按钮 / 加载中 / 结果 */}
          {!result && !loading && !error && (
            <button
              onClick={handleAnalyze}
              className="w-full py-2.5 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition-colors"
            >
              {t('analysisPopup.startAnalyze')}
            </button>
          )}

          {loading && (
            <div className="space-y-3">
              <div className="flex flex-col items-center py-6">
                <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mb-3" />
                <p className="text-xs text-white/50">{t('analysisPopup.analyzing')}</p>
              </div>
              <button
                onClick={handleCancel}
                className="w-full py-2 bg-white/5 hover:bg-white/10 text-white/60 rounded text-xs font-medium transition-colors"
              >
                {t('common.cancel')}
              </button>
            </div>
          )}

          {error && (
            <div className="space-y-3">
              <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">
                {error}
              </div>
              <button
                onClick={handleAnalyze}
                className="w-full py-2 bg-white/5 hover:bg-white/10 text-white/70 rounded text-xs font-medium transition-colors"
              >
                {t('common.retry')}
              </button>
            </div>
          )}

          {result && (
            <>
              {/* 理解 */}
              {result.understanding && (
                <section>
                  <h3 className="text-xs font-medium text-white/70 mb-2 flex items-center gap-1">
                    <span className="text-blue-400">●</span> {t('analysisPopup.aiUnderstanding')}
                  </h3>
                  <p className="text-xs text-white/80 bg-black/20 rounded p-3 leading-relaxed">
                    {result.understanding}
                  </p>
                </section>
              )}

              {/* 回复方向 */}
              {result.directions.length > 0 && (
                <section>
                  <h3 className="text-xs font-medium text-white/70 mb-2 flex items-center gap-1">
                    <span className="text-green-400">●</span>{' '}
                    {t('analysisPopup.replySuggestions', { count: result.directions.length })}
                  </h3>
                  <div className="space-y-2">
                    {result.directions.map((dir, idx) => (
                      <div
                        key={idx}
                        className="bg-black/20 border border-white/5 rounded-lg p-3"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] px-1.5 py-0.5 bg-blue-500/20 text-blue-300 rounded">
                            {dir.label}
                          </span>
                          <div className="flex gap-0.5">
                            <button
                              onClick={() => handleSpeakDir(dir.zh, 'zh', `${idx}-zh`)}
                              className={`text-[10px] px-1 py-0.5 rounded transition-colors ${
                                speakingDir === `${idx}-zh`
                                  ? 'text-purple-400'
                                  : 'text-white/40 hover:text-purple-400'
                              }`}
                              title={t('segmentPopup.speakZh')}
                            >
                              {speakingDir === `${idx}-zh` ? t('common.speakingZh') : t('common.speakZh')}
                            </button>
                            <button
                              onClick={() => handleSpeakDir(dir.ja, 'ja', `${idx}-ja`)}
                              className={`text-[10px] px-1 py-0.5 rounded transition-colors ${
                                speakingDir === `${idx}-ja`
                                  ? 'text-purple-400'
                                  : 'text-white/40 hover:text-purple-400'
                              }`}
                              title={t('segmentPopup.speakJa')}
                            >
                              {speakingDir === `${idx}-ja` ? t('common.speakingJa') : t('common.speakJa')}
                            </button>
                            <div className="w-px h-3 bg-white/10 self-center mx-0.5" />
                            <button
                              onClick={() => handleCopy(dir.zh, `${idx}-zh`)}
                              className="text-[10px] text-white/40 hover:text-white/80 px-1 py-0.5 rounded transition-colors"
                              title={t('segmentPopup.copyZh')}
                            >
                              {copiedField === `${idx}-zh` ? t('common.copied') : t('common.copy')}
                            </button>
                            <button
                              onClick={() => handleCopy(dir.ja, `${idx}-ja`)}
                              className="text-[10px] text-white/40 hover:text-white/80 px-1 py-0.5 rounded transition-colors"
                              title={t('segmentPopup.copyJa')}
                            >
                              {copiedField === `${idx}-ja` ? t('common.copied') : t('common.copy')}
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-white/90 mb-1">{dir.zh}</p>
                        <p className="text-xs text-white/50">{dir.ja}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 重新分析 */}
              <button
                onClick={handleAnalyze}
                disabled={loading}
                className="w-full py-2 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-white/60 rounded text-xs font-medium transition-colors"
              >
                {t('analysisPopup.reanalyze')}
              </button>
            </>
          )}

          {/* 上下文信息 */}
          {contextSegments.length > 0 && (
            <details className="text-xs">
              <summary className="text-white/40 cursor-pointer hover:text-white/60">
                {t('analysisPopup.contextTitle', { count: contextSegments.length })}
              </summary>
              <div className="mt-2 space-y-1 pl-2 border-l border-white/10">
                {contextSegments.map((s) => (
                  <div key={s.id} className="text-white/40">
                    <span className={s.speakerId === 'self' ? 'text-green-400/60' : 'text-blue-400/60'}>
                      {s.speakerId === 'self' ? t('common.self') : t('common.other')}
                    </span>
                    ：{s.ja}
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
