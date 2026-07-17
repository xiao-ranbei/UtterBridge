import { useState, useEffect } from 'react';
import { getConfig, saveConfig, getWhisperStatus } from '../tauri/commands';
import type { AppConfig } from '../types/config';

interface SettingsProps {
  onClose: () => void;
}

export function Settings({ onClose }: SettingsProps) {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [whisperLoaded, setWhisperLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const updateLlm = (field: keyof AppConfig['llm'], value: string | number | null) => {
    if (!config) return;
    setConfig({ ...config, llm: { ...config.llm, [field]: value } });
  };

  const updateWhisper = (field: keyof AppConfig['whisper'], value: string) => {
    if (!config) return;
    setConfig({ ...config, whisper: { ...config.whisper, [field]: value } });
  };

  if (!config) {
    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
        <div className="text-white/60 text-sm">加载配置中...</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 overflow-auto">
      <div className="bg-gray-900/95 rounded-2xl w-[440px] max-h-[90vh] overflow-y-auto border border-white/10 my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 sticky top-0 bg-gray-900/95 backdrop-blur">
          <h2 className="text-base font-semibold text-white">设置</h2>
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
              实时翻译（日→中）
            </h3>
            <div className="space-y-3">
              <label className="flex items-center justify-between text-xs text-white/60">
                <span>自动翻译</span>
                <input
                  type="checkbox"
                  checked={config.translate.autoTranslate}
                  onChange={(e) => updateTranslate('autoTranslate', e.target.checked)}
                  className="w-4 h-4 accent-green-500"
                />
              </label>
              <div>
                <label className="block text-xs text-white/60 mb-1">API Base</label>
                <input
                  type="text"
                  value={config.translate.cloudEndpoint}
                  onChange={(e) => updateTranslate('cloudEndpoint', e.target.value)}
                  placeholder="https://api.deepseek.com/v1"
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-green-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">API Key</label>
                <input
                  type="password"
                  value={config.translate.cloudApiKey}
                  onChange={(e) => updateTranslate('cloudApiKey', e.target.value)}
                  placeholder="sk-..."
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-green-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">模型名</label>
                <input
                  type="text"
                  value={config.translate.cloudModel}
                  onChange={(e) => updateTranslate('cloudModel', e.target.value)}
                  placeholder="deepseek-chat"
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-green-500/50"
                />
              </div>
              <p className="text-[10px] text-white/30">
                未填写 API Key 时自动降级到词库查词。翻译失败不阻塞识别。
              </p>
            </div>
          </section>

          {/* LLM 分析设置 */}
          <section>
            <h3 className="text-sm font-medium text-white/90 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 bg-blue-500 rounded-full" />
              AI 分析（手动触发）
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-white/60 mb-1">API Base</label>
                <input
                  type="text"
                  value={config.llm.endpoint}
                  onChange={(e) => updateLlm('endpoint', e.target.value)}
                  placeholder="https://api.deepseek.com/v1"
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">API Key</label>
                <input
                  type="password"
                  value={config.llm.apiKey}
                  onChange={(e) => updateLlm('apiKey', e.target.value)}
                  placeholder="sk-..."
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">模型名</label>
                <input
                  type="text"
                  value={config.llm.model}
                  onChange={(e) => updateLlm('model', e.target.value)}
                  placeholder="deepseek-chat"
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-blue-500/50"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">超时（秒）</label>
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
                <label className="block text-xs text-white/60 mb-1">自定义提示词（可选）</label>
                <textarea
                  value={config.llm.customPrompt || ''}
                  onChange={(e) => updateLlm('customPrompt', e.target.value || null)}
                  placeholder="留空使用默认提示词..."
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
              语音识别
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/60">模型状态</span>
                <span className={whisperLoaded ? 'text-green-400' : 'text-red-400'}>
                  {whisperLoaded ? '已加载' : '未加载'}
                </span>
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">模型大小</label>
                <select
                  value={config.whisper.modelSize}
                  onChange={(e) => updateWhisper('modelSize', e.target.value)}
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded text-xs text-white/90 focus:outline-none focus:border-purple-500/50"
                >
                  <option value="tiny">tiny（最快，~77MB）</option>
                  <option value="base">base（平衡，~142MB）</option>
                  <option value="small">small（更准，~466MB）</option>
                  <option value="medium">medium（最准，~1.5GB）</option>
                </select>
                <p className="text-[10px] text-white/30 mt-1">
                  切换模型后需重启应用生效。模型文件放在 models/ggml-{`{size}`}.bin
                </p>
              </div>
            </div>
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
              取消
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white rounded text-xs font-medium transition-colors"
            >
              {saving ? '保存中...' : saved ? '已保存 ✓' : '保存'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
