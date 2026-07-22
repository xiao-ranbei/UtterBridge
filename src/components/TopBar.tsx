import { useTranslation } from 'react-i18next';
import { useStatus } from '../store/useStatus';
import { startSession, stopSession } from '../tauri/commands';

interface TopBarProps {
  onOpenMenu: () => void;
}

export function TopBar({
  onOpenMenu,
}: TopBarProps) {
  const { t } = useTranslation();
  const { isRecording, recordingTime, setRecording } = useStatus();

  const formatTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const remainingSeconds = seconds % 60;
    const remainingMinutes = minutes % 60;

    if (hours > 0) {
      return `${hours}:${remainingMinutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    }
    return `${remainingMinutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const handleToggleRecording = async () => {
    if (isRecording) {
      await stopSession();
      setRecording(false);
    } else {
      await startSession();
      setRecording(true);
    }
  };

  return (
    <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/10">
      <div className="flex items-center gap-1.5">
        <div
          className={`w-2 h-2 rounded-full ${
            isRecording ? 'bg-red-500 animate-pulse' : 'bg-gray-500'
          }`}
        />
        <span className="text-[10px] text-white/70">{isRecording ? t('topbar.recording') : t('topbar.idle')}</span>
        <span className="text-[10px] text-white/40">{formatTime(recordingTime)}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={handleToggleRecording}
          className={`px-2.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
            isRecording
              ? 'bg-red-500/80 text-white hover:bg-red-500'
              : 'bg-green-500/80 text-white hover:bg-green-500'
          }`}
        >
          {isRecording ? t('topbar.stop') : t('topbar.start')}
        </button>
        <button
          onClick={onOpenMenu}
          className="text-white/50 hover:text-white/90 text-sm leading-none transition-colors px-1 py-0.5 rounded hover:bg-white/5"
          title={t('topbar.menu')}
        >
          ☰
        </button>
      </div>
    </div>
  );
}
