import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { audioProbe } from '../tauri/commands';
import type { AudioProbeResult, ProbeStats } from '../tauri/commands';

interface AudioProbePopupProps {
  onClose: () => void;
}

export function AudioProbePopup({ onClose }: AudioProbePopupProps) {
  const { t } = useTranslation();
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<AudioProbeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleStart = async () => {
    setTesting(true);
    setError(null);
    setResult(null);
    try {
      const r = await audioProbe();
      setResult(r);
    } catch (e) {
      setError(String(e));
    } finally {
      setTesting(false);
    }
  };

  const statusClass = (stats: ProbeStats | null): string => {
    if (!stats) return 'text-white/40';
    if (stats.error) return 'text-red-400';
    if (stats.rmsMax === 0) return 'text-red-400';
    if (stats.rmsMax < 0.02) return 'text-yellow-400';
    return 'text-green-400';
  };

  const statusText = (stats: ProbeStats | null): string => {
    if (!stats) return t('audioProbe.noData');
    if (stats.error) return t('audioProbe.statusError', { error: stats.error });
    if (stats.rmsMax === 0) return t('audioProbe.statusNoSignal');
    if (stats.rmsMax < 0.02) return t('audioProbe.statusLow');
    return t('audioProbe.statusOk');
  };

  const duration = result ? (result.probeDurationMs / 1000).toFixed(1) : '3.0';

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 overflow-auto"
      onClick={onClose}
    >
      <div
        className="bg-gray-900/95 rounded-2xl w-[500px] max-h-[90vh] overflow-y-auto border border-white/10 my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 sticky top-0 bg-gray-900/95 backdrop-blur z-10">
          <h2 className="text-base font-semibold text-white">{t('audioProbe.title')}</h2>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white/80 transition-colors text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-4 space-y-5">
          <p className="text-[11px] text-white/40">{t('audioProbe.hint')}</p>

          {/* 开始按钮 */}
          <button
            onClick={handleStart}
            disabled={testing}
            className="w-full py-2.5 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white rounded text-xs font-medium transition-colors"
          >
            {testing ? t('audioProbe.testing') : t('audioProbe.start')}
          </button>

          {error && (
            <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">
              {error}
            </div>
          )}

          {result && (
            <>
              {/* 输入设备 */}
              <section>
                <h3 className="text-xs font-medium text-white/70 mb-2">
                  {t('audioProbe.inputDevices')}
                </h3>
                <div className="space-y-1.5">
                  {result.inputDevices.length === 0 && (
                    <div className="text-[11px] text-white/40 italic">—</div>
                  )}
                  {result.inputDevices.map((d) => (
                    <div
                      key={d.name}
                      className={`text-[11px] px-2 py-1.5 rounded ${
                        d.isDefault
                          ? 'bg-blue-500/10 border border-blue-500/20'
                          : 'bg-white/5'
                      }`}
                    >
                      <div className="text-white/80">
                        {d.isDefault
                          ? t('audioProbe.deviceNameDefault', { name: d.name })
                          : d.name}
                      </div>
                      <div className="text-white/40 text-[10px]">
                        {t('audioProbe.deviceInfo', {
                          sampleRate: d.sampleRate,
                          channels: d.channels,
                          format: d.sampleFormat,
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 输出设备 */}
              <section>
                <h3 className="text-xs font-medium text-white/70 mb-2">
                  {t('audioProbe.outputDevices')}
                </h3>
                <div className="space-y-1.5">
                  {result.outputDevices.length === 0 && (
                    <div className="text-[11px] text-white/40 italic">—</div>
                  )}
                  {result.outputDevices.map((d) => (
                    <div
                      key={d.name}
                      className={`text-[11px] px-2 py-1.5 rounded ${
                        d.isDefault
                          ? 'bg-green-500/10 border border-green-500/20'
                          : 'bg-white/5'
                      }`}
                    >
                      <div className="text-white/80">
                        {d.isDefault
                          ? t('audioProbe.deviceNameDefault', { name: d.name })
                          : d.name}
                      </div>
                      <div className="text-white/40 text-[10px]">
                        {t('audioProbe.deviceInfo', {
                          sampleRate: d.sampleRate,
                          channels: d.channels,
                          format: d.sampleFormat,
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 麦克风测试结果 */}
              <section>
                <h3 className="text-xs font-medium text-white/70 mb-2 flex items-center justify-between">
                  <span>{t('audioProbe.micStats', { duration })}</span>
                  <span className={statusClass(result.micStats)}>
                    {statusText(result.micStats)}
                  </span>
                </h3>
                {result.micStats && !result.micStats.error && (
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <StatRow label={t('audioProbe.rmsMax')} value={result.micStats.rmsMax.toFixed(4)} />
                    <StatRow label={t('audioProbe.rmsAvg')} value={result.micStats.rmsAvg.toFixed(4)} />
                    <StatRow label={t('audioProbe.peak')} value={result.micStats.peak.toFixed(4)} />
                    <StatRow label={t('audioProbe.frames')} value={String(result.micStats.framesCollected)} />
                    <StatRow label={t('audioProbe.speechFrames')} value={String(result.micStats.speechFrames)} />
                  </div>
                )}
              </section>

              {/* 系统音频回送测试结果 */}
              <section>
                <h3 className="text-xs font-medium text-white/70 mb-2 flex items-center justify-between">
                  <span>{t('audioProbe.loopbackStats', { duration })}</span>
                  <span className={statusClass(result.loopbackStats)}>
                    {statusText(result.loopbackStats)}
                  </span>
                </h3>
                {result.loopbackStats && !result.loopbackStats.error && (
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <StatRow label={t('audioProbe.rmsMax')} value={result.loopbackStats.rmsMax.toFixed(4)} />
                    <StatRow label={t('audioProbe.rmsAvg')} value={result.loopbackStats.rmsAvg.toFixed(4)} />
                    <StatRow label={t('audioProbe.peak')} value={result.loopbackStats.peak.toFixed(4)} />
                    <StatRow label={t('audioProbe.frames')} value={String(result.loopbackStats.framesCollected)} />
                    <StatRow label={t('audioProbe.speechFrames')} value={String(result.loopbackStats.speechFrames)} />
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between bg-white/5 rounded px-2 py-1">
      <span className="text-white/50">{label}</span>
      <span className="text-white/80 font-mono">{value}</span>
    </div>
  );
}
