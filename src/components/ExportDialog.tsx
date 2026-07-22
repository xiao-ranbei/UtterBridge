import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { listSessions, deleteSession, exportSession } from '../tauri/commands';
import type { SessionListItem, ExportFormat } from '../types/session';

interface ExportDialogProps {
  onClose: () => void;
}

export function ExportDialog({ onClose }: ExportDialogProps) {
  const { t } = useTranslation();
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [format, setFormat] = useState<ExportFormat>('markdown');
  const [exporting, setExporting] = useState(false);
  const [exportedPath, setExportedPath] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listSessions();
      setSessions(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleExport = async () => {
    if (!selectedId) return;
    setExporting(true);
    setError(null);
    setExportedPath(null);
    try {
      const path = await exportSession(selectedId, format, '');
      setExportedPath(path);
    } catch (e) {
      setError(String(e));
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    if (!confirm(t('exportDialog.deleteConfirm'))) return;
    try {
      await deleteSession(selectedId);
      setSelectedId(null);
      await refresh();
    } catch (e) {
      setError(String(e));
    }
  };

  const formatTime = (iso: string): string => {
    try {
      const d = new Date(iso);
      return d.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 overflow-auto">
      <div className="bg-gray-900/95 rounded-2xl w-[480px] max-h-[90vh] overflow-y-auto border border-white/10 my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 sticky top-0 bg-gray-900/95 backdrop-blur z-10">
          <h2 className="text-base font-semibold text-white">{t('exportDialog.title')}</h2>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white/80 transition-colors text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          {loading && (
            <div className="flex items-center justify-center py-8">
              <div className="w-6 h-6 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
            </div>
          )}

          {error && (
            <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">
              {error}
            </div>
          )}

          {!loading && sessions.length === 0 && (
            <div className="text-center py-8 text-white/40 text-sm">
              {t('exportDialog.emptyHint')}
              <p className="text-[10px] mt-1 text-white/30">{t('exportDialog.emptySubHint')}</p>
            </div>
          )}

          {!loading && sessions.length > 0 && (
            <>
              {/* 会话列表 */}
              <section>
                <h3 className="text-xs font-medium text-white/70 mb-2">{t('exportDialog.selectSession')}</h3>
                <div className="space-y-1 max-h-60 overflow-y-auto scrollbar-thin">
                  {sessions.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full text-left px-3 py-2 rounded text-xs transition-colors ${
                        selectedId === s.id
                          ? 'bg-blue-500/20 text-white border border-blue-500/30'
                          : 'bg-black/20 text-white/60 hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <div className="font-mono text-[11px]">{s.id}</div>
                      <div className="text-[10px] text-white/40 mt-0.5">
                        {formatTime(s.startTime)}
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* 格式选择 */}
              <section>
                <h3 className="text-xs font-medium text-white/70 mb-2">{t('exportDialog.exportFormat')}</h3>
                <div className="flex gap-2">
                  {(['markdown', 'txt'] as ExportFormat[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFormat(f)}
                      className={`px-3 py-1.5 rounded text-xs transition-colors ${
                        format === f
                          ? 'bg-blue-500 text-white'
                          : 'bg-white/5 text-white/60 hover:bg-white/10'
                      }`}
                    >
                      {f === 'markdown' ? t('exportDialog.formatMarkdown') : t('exportDialog.formatTxt')}
                    </button>
                  ))}
                </div>
              </section>

              {/* 操作按钮 */}
              <div className="flex gap-2 pt-2">
                <button
                  onClick={handleExport}
                  disabled={!selectedId || exporting}
                  className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded text-xs font-medium transition-colors"
                >
                  {exporting ? t('common.exporting') : t('common.export')}
                </button>
                <button
                  onClick={handleDelete}
                  disabled={!selectedId}
                  className="px-3 py-2 bg-red-500/20 hover:bg-red-500/30 disabled:opacity-50 text-red-400 rounded text-xs font-medium transition-colors"
                  title={t('exportDialog.deleteSession')}
                >
                  {t('common.delete')}
                </button>
              </div>

              {/* 导出结果 */}
              {exportedPath && (
                <div className="text-xs text-green-400 bg-green-500/10 border border-green-500/20 rounded px-3 py-2">
                  <div className="font-medium mb-1">{t('exportDialog.exportSuccess')}</div>
                  <div className="text-[10px] text-white/60 break-all font-mono">{exportedPath}</div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
