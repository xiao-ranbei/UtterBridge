import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSpeakers } from '../store/useSpeakers';

interface SpeakerLegendProps {
  onClose: () => void;
}

export function SpeakerLegend({ onClose }: SpeakerLegendProps) {
  const { t } = useTranslation();
  const { speakers, loadSpeakers, renameSpeaker } = useSpeakers();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!useSpeakers.getState().loaded) {
      loadSpeakers();
    }
  }, [loadSpeakers]);

  const startEdit = (id: string, currentName: string) => {
    setEditingId(id);
    setEditValue(currentName);
    setError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValue('');
  };

  const saveEdit = async (id: string) => {
    const trimmed = editValue.trim();
    if (!trimmed) {
      setError(t('speakerLegend.nameEmpty'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await renameSpeaker(id, trimmed);
      setEditingId(null);
      setEditValue('');
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-gray-900/95 rounded-2xl w-[400px] max-h-[80vh] overflow-y-auto border border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 sticky top-0 bg-gray-900/95 backdrop-blur z-10">
          <h2 className="text-base font-semibold text-white">{t('speakerLegend.title')}</h2>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white/80 transition-colors text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-4 space-y-3">
          {error && (
            <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">
              {error}
            </div>
          )}

          {speakers.map((s) => (
            <div
              key={s.id}
              className="flex items-center gap-3 p-3 bg-black/20 rounded-lg border border-white/5"
            >
              <div
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <div className="flex-1 min-w-0">
                {editingId === s.id ? (
                  <input
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEdit(s.id);
                      if (e.key === 'Escape') cancelEdit();
                    }}
                    autoFocus
                    disabled={saving}
                    className="w-full bg-black/40 border border-blue-500/30 rounded px-2 py-1 text-sm text-white outline-none focus:border-blue-500"
                    placeholder={t('speakerLegend.namePlaceholder')}
                  />
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-white/90">{s.name}</span>
                    {s.isSelf && (
                      <span className="text-[9px] text-green-400 bg-green-500/10 px-1.5 py-0.5 rounded">
                        {t('common.self')}
                      </span>
                    )}
                    <span className="text-[10px] text-white/30 font-mono">#{s.id}</span>
                  </div>
                )}
              </div>
              {editingId === s.id ? (
                <div className="flex gap-1 flex-shrink-0">
                  <button
                    onClick={() => saveEdit(s.id)}
                    disabled={saving}
                    className="text-[10px] px-2 py-1 bg-blue-500/80 hover:bg-blue-500 disabled:opacity-50 text-white rounded transition-colors"
                  >
                    {t('common.save')}
                  </button>
                  <button
                    onClick={cancelEdit}
                    disabled={saving}
                    className="text-[10px] px-2 py-1 bg-white/5 hover:bg-white/10 text-white/60 rounded transition-colors"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => startEdit(s.id, s.name)}
                  className="text-[10px] text-white/40 hover:text-blue-400 px-2 py-1 transition-colors flex-shrink-0"
                  title={t('speakerLegend.rename')}
                >
                  {t('speakerLegend.rename')}
                </button>
              )}
            </div>
          ))}

          <div className="text-[10px] text-white/30 mt-2 pt-2 border-t border-white/5">
            {t('speakerLegend.hint')}
          </div>
        </div>
      </div>
    </div>
  );
}
