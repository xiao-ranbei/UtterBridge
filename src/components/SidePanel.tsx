import { useTranslation } from 'react-i18next';
import type { ThemeMode } from '../hooks/useTheme';
import type { AppLanguage } from '../i18n';

interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  onOpenExport: () => void;
  onOpenSpeakers: () => void;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  themeMode: ThemeMode;
  language: AppLanguage;
}

const THEME_ICON: Record<ThemeMode, string> = {
  system: '🖥',
  light: '☀',
  dark: '🌙',
};

const THEME_LABEL: Record<ThemeMode, string> = {
  system: 'theme.system',
  light: 'theme.light',
  dark: 'theme.dark',
};

const LANG_LABEL: Record<AppLanguage, string> = {
  zh: '中文',
  ja: '日本語',
  en: 'English',
};

export function SidePanel({
  open,
  onClose,
  onOpenSettings,
  onOpenExport,
  onOpenSpeakers,
  onToggleTheme,
  onToggleLanguage,
  themeMode,
  language,
}: SidePanelProps) {
  const { t } = useTranslation();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* 遮罩 */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      {/* 侧边栏面板 */}
      <div className="relative w-[220px] h-full bg-gray-900/95 backdrop-blur-xl border-l border-white/10 flex flex-col animate-slide-in-right">
        {/* 头部 */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <span className="text-sm font-medium text-white/90">{t('topbar.menu')}</span>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white/80 transition-colors text-lg leading-none"
          >
            ×
          </button>
        </div>

        {/* 菜单项 */}
        <div className="flex-1 overflow-y-auto py-2">
          <MenuItem
            icon="⚙"
            label={t('topbar.settings')}
            onClick={() => { onClose(); onOpenSettings(); }}
          />
          <MenuItem
            icon="📋"
            label={t('topbar.export')}
            onClick={() => { onClose(); onOpenExport(); }}
          />
          <MenuItem
            icon="👥"
            label={t('topbar.speakers')}
            onClick={() => { onClose(); onOpenSpeakers(); }}
          />

          {/* 分割线 */}
          <div className="mx-4 my-2 border-t border-white/10" />

          {/* 语言切换 */}
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs text-white/60">{t('topbar.language')}</span>
            <button
              onClick={onToggleLanguage}
              className="text-xs text-white/80 hover:text-white px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 transition-colors"
            >
              {LANG_LABEL[language]}
            </button>
          </div>

          {/* 主题切换 */}
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs text-white/60">{t('topbar.theme') || t('theme.title')}</span>
            <button
              onClick={onToggleTheme}
              className="text-sm text-white/80 hover:text-white px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 transition-colors"
            >
              {THEME_ICON[themeMode]} {t(THEME_LABEL[themeMode])}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MenuItem({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full px-4 py-2.5 flex items-center gap-3 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors text-left"
    >
      <span className="text-sm">{icon}</span>
      <span>{label}</span>
    </button>
  );
}
