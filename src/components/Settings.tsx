import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getConfig, saveConfig, getWhisperStatus, checkOllama } from '../tauri/commands';
import type { AppConfig } from '../types/config';
import type { OllamaStatus } from '../tauri/commands';
import { AudioProbePopup } from './AudioProbePopup';

interface SettingsProps {
  onClose: () => void;
}

const OLLAMA_DEFAULT_ENDPOINT = 'http://localhost:11434/v1';

export function Settings({ onClose }: SettingsProps) {
  const { t } = useTranslation();
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [whisperLoaded, setWhisperLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus | null>(null);
  const [ollamaDetecting, setOllamaDetecting] = useState(false);
  const [showAudioProbe, setShowAudioProbe] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [cfg, wh] = await Promise.all([getConfig(), getWhisperStatus()]);
        setConfig(cfg);
        setWhisperLoaded(wh.model_loaded);
      } catch (e) {
        setError(String(e));
      }
    })();
  }, []);

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    setError(null);
    try {
      await saveConfig(config);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const updateTranslate = (field: keyof AppConfig['translate'], value: string | boolean) => {
    if (!config) return;
    setConfig({ ...config, translate: { ...config.translate, [field]: value } });
  };

  const updateLlm = (field: keyof AppConfig['llm'], value: string | number | boolean | null) => {
    if (!config) return;
    setConfig({ ...config, llm: { ...config.llm, [field]: value } });
  };

  const updateWhisper = (field: keyof AppConfig['whisper'], value: string) => {
    if (!config) return;
    setConfig({ ...config, whisper: { ...config.whisper, [field]: value } });
  };

  const handleDetectOllama = async () => {
    setOllamaDetecting(true);
    setOllamaStatus(null);
    try {
      const endpoint = config?.llm.endpoint || OLLAMA_DEFAULT_ENDPOINT;
      const status = await checkOllama(endpoint);
      setOllamaStatus(status);
    } catch (e) {
      setOllamaStatus({ reachable: false, models: [], error: String(e) });
    } finally {
      setOllamaDetecting(false);
    }
  };

  const handleSwitchToOllama = () => {
    if (!config) return;
    setConfig({
      ...config,
      llm: {
        ...config.llm,
        provider: 'ollama',
        endpoint: OLLAMA_DEFAULT_ENDPOINT,
        model: config.llm.model || 'llama3',
      },
    });
    // 自动触发检测
    handleDetectOllama();
  };

  const handleSwitchToCloud = () => {
    if (!config) return;
    setConfig({
      ...config,
      llm: {
        ...config.llm,
        provider: 'cloud',
        endpoint: config.llm.endpoint === OLLAMA_DEFAULT_ENDPOINT
          ? 'https://api.deepseek.com/v1'
          : config.llm.endpoint,
      },
    });
  };

  const isOllama = config?.llm.provider === 'ollama';

  if (!config) {
    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
        <div className="text-white/60 text-sm">{t('common.loading')}</div>
      </div>
    );
  }

  const saveLabel = saving ? t('common.saving') : saved ? t('common.saved') : t('common.save');

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 overflow-auto">
      <div className="bg-gray-900/95 rounded-2xl w-[440px] max-h-[90vh] overflow-y-auto border border-white/10 my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 sticky top-0 bg-gray-900/95 backdrop-blur">
          <h2 className="text-base font-semibold text-white">{t('settings.title')}</h2>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white/80 transition-colors text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-4 space-y-6">
          {/* 翻译设置 */}
          <section>
            <h3 className="text-sm font-medium text-white/90 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 bg-green-500 rounded-full" />
              {t('settings.translate')}
            </h3>
            <div className="space-y-3">
              <label className="flex items-center justify-between text-xs text-white/60">
                <span>{t('settings.autoTranslate')}</span>
                <input
                  type="checkbox"
                  checked={config.translate.autoTranslate}
                  onChange={(e) => updateTranslate('autoTranslate', e.target.checked)}
                  className="w-4 h-4 accent-green-500"
                />
              </label>
              <div>
                <label className="block text-xs text-white/60 mb-1">{t('settings.apiBase')}</label>
                <input
                  type="text"
                  value={config.translate.cloudEndpoint}
                  onChange={(e) => updateTranslate('cloudEndpoint', e.target.value)}
                  placeholder="https://api.deepseek.com/v1"
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-green-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">{t('settings.apiKey')}</label>
                <input
                  type="password"
                  value={config.translate.cloudApiKey}
                  onChange={(e) => updateTranslate('cloudApiKey', e.target.value)}
                  placeholder="sk-..."
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-green-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">{t('settings.modelName')}</label>
                <input
                  type="text"
                  value={config.translate.cloudModel}
                  onChange={(e) => updateTranslate('cloudModel', e.target.value)}
                  placeholder="deepseek-chat"
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-green-500/50"
                />
              </div>
              <p className="text-[10px] text-white/30">{t('settings.translateHint')}</p>
            </div>
          </section>

          {/* LLM 分析设置 */}
          <section>
            <h3 className="text-sm font-medium text-white/90 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 bg-blue-500 rounded-full" />
              {t('settings.aiAnalysis')}
            </h3>
            <div className="space-y-3">
              {/* 提供方切换 */}
              <div>
                <label className="block text-xs text-white/60 mb-1">{t('settings.provider')}</label>
                <div className="flex gap-2">
                  <button
                    onClick={handleSwitchToCloud}
                    className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors border ${
                      !isOllama
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {t('settings.providerCloud')}
                  </button>
                  <button
                    onClick={handleSwitchToOllama}
                    className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors border ${
                      isOllama
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {t('settings.providerOllama')}
                  </button>
                </div>
              </div>

              {/* Ollama 专属：地址 + 检测 */}
              {isOllama && (
                <>
                  <div>
                    <label className="block text-xs text-white/60 mb-1">{t('settings.ollamaEndpoint')}</label>
                    <input
                      type="text"
                      value={config.llm.endpoint}
                      onChange={(e) => updateLlm('endpoint', e.target.value)}
                      placeholder={OLLAMA_DEFAULT_ENDPOINT}
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleDetectOllama}
                      disabled={ollamaDetecting}
                      className="px-3 py-1.5 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-white/70 rounded text-xs font-medium transition-colors"
                    >
                      {ollamaDetecting ? t('settings.ollamaDetecting') : t('settings.ollamaDetect')}
                    </button>
                    {ollamaStatus && (
                      <span className={`text-[10px] ${ollamaStatus.reachable ? 'text-green-400' : 'text-red-400'}`}>
                        {ollamaStatus.reachable
                          ? t('settings.ollamaReachable', { count: ollamaStatus.models.length })
                          : t('settings.ollamaUnreachable', { error: ollamaStatus.error ?? '' })}
                      </span>
                    )}
                  </div>
                  {/* Ollama 检测到模型时，显示模型选择下拉 */}
                  {ollamaStatus?.reachable && ollamaStatus.models.length > 0 && (
                    <div>
                      <label className="block text-xs text-white/60 mb-1">{t('settings.modelName')}</label>
                      <select
                        value={config.llm.model}
                        onChange={(e) => updateLlm('model', e.target.value)}
                        className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                      >
                        {ollamaStatus.models.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                        {/* 当前值不在列表中的兜底 */}
                        {!ollamaStatus.models.includes(config.llm.model) && (
                          <option value={config.llm.model}>{config.llm.model}</option>
                        )}
                      </select>
                    </div>
                  )}
                  {ollamaStatus?.reachable && ollamaStatus.models.length === 0 && (
                    <div>
                      <label className="block text-xs text-white/60 mb-1">{t('settings.modelName')}</label>
                      <input
                        type="text"
                        value={config.llm.model}
                        onChange={(e) => updateLlm('model', e.target.value)}
                        placeholder="llama3"
                        className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                      />
                    </div>
                  )}
                </>
              )}

              {/* 云端模式：API Key + 手动模型名 */}
              {!isOllama && (
                <>
                  <div>
                    <label className="block text-xs text-white/60 mb-1">{t('settings.apiBase')}</label>
                    <input
                      type="text"
                      value={config.llm.endpoint}
                      onChange={(e) => updateLlm('endpoint', e.target.value)}
                      placeholder="https://api.deepseek.com/v1"
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-white/60 mb-1">{t('settings.apiKey')}</label>
                    <input
                      type="password"
                      value={config.llm.apiKey}
                      onChange={(e) => updateLlm('apiKey', e.target.value)}
                      placeholder="sk-..."
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-white/60 mb-1">{t('settings.modelName')}</label>
                    <input
                      type="text"
                      value={config.llm.model}
                      onChange={(e) => updateLlm('model', e.target.value)}
                      placeholder="deepseek-chat"
                      className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                    />
                  </div>
                </>
              )}

              {/* 共通设置：自动分析 + 超时 + 自定义提示词 */}
              <label className="flex items-center justify-between text-xs text-white/60">
                <span>{t('settings.autoAnalyze')}</span>
                <input
                  type="checkbox"
                  checked={config.llm.autoAnalyze}
                  onChange={(e) => updateLlm('autoAnalyze', e.target.checked)}
                  className="w-4 h-4 accent-blue-500"
                />
              </label>
              <p className="text-[10px] text-white/30">{t('settings.autoAnalyzeHint')}</p>
              <div>
                <label className="block text-xs text-white/60 mb-1">{t('settings.timeout')}</label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={config.llm.timeoutSecs}
                  onChange={(e) => updateLlm('timeoutSecs', Number(e.target.value))}
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">{t('settings.customPrompt')}</label>
                <textarea
                  value={config.llm.customPrompt || ''}
                  onChange={(e) => updateLlm('customPrompt', e.target.value || null)}
                  placeholder={t('settings.customPromptPlaceholder')}
                  rows={3}
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50 resize-none"
                />
              </div>
            </div>
          </section>

          {/* Whisper 设置 */}
          <section>
            <h3 className="text-sm font-medium text-white/90 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 bg-purple-500 rounded-full" />
              {t('settings.speechRecognition')}
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/60">{t('settings.modelStatus')}</span>
                <span className={whisperLoaded ? 'text-green-400' : 'text-red-400'}>
                  {whisperLoaded ? t('settings.loaded') : t('settings.notLoaded')}
                </span>
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">{t('settings.modelSize')}</label>
                <select
                  value={config.whisper.modelSize}
                  onChange={(e) => updateWhisper('modelSize', e.target.value)}
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-purple-500/50"
                >
                  <option value="tiny">{t('settings.modelTiny')}</option>
                  <option value="base">{t('settings.modelBase')}</option>
                  <option value="small">{t('settings.modelSmall')}</option>
                  <option value="medium">{t('settings.modelMedium')}</option>
                </select>
                <p className="text-[10px] text-white/30 mt-1">
                  {t('settings.modelHint', { size: config.whisper.modelSize })}
                </p>
              </div>
            </div>
          </section>

          {/* 音频诊断 */}
          <section>
            <h3 className="text-sm font-medium text-white/90 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 bg-orange-500 rounded-full" />
              {t('audioProbe.title')}
            </h3>
            <button
              onClick={() => setShowAudioProbe(true)}
              className="w-full py-2 bg-white/5 hover:bg-white/10 text-white/70 rounded text-xs font-medium transition-colors"
            >
              {t('audioProbe.start')}
            </button>
          </section>

          {/* 错误提示 */}
          {error && (
            <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">
              {error}
            </div>
          )}

          {/* 操作按钮 */}
          <div className="flex gap-2 pt-2">
            <button
              onClick={onClose}
              className="flex-1 py-2 bg-white/5 hover:bg-white/10 text-white/70 rounded text-xs font-medium transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white rounded text-xs font-medium transition-colors"
            >
              {saveLabel}
            </button>
          </div>
        </div>
      </div>
      {showAudioProbe && (
        <AudioProbePopup onClose={() => setShowAudioProbe(false)} />
      )}
    </div>
  );
}
