import { useStatus } from '../store/useStatus';
import { startSession, stopSession } from '../tauri/commands';

interface TopBarProps {
  onOpenSettings: () => void;
  onOpenExport: () => void;
  onOpenSpeakers: () => void;
}

export function TopBar({ onOpenSettings, onOpenExport, onOpenSpeakers }: TopBarProps) {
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
    <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
      <div className="flex items-center gap-2">
        <div
          className={`w-2 h-2 rounded-full ${
            isRecording ? 'bg-red-500 animate-pulse' : 'bg-gray-500'
          }`}
        />
        <span className="text-xs text-white/70">{isRecording ? '录制中' : '空闲'}</span>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs text-white/50">{formatTime(recordingTime)}</span>
        <button
          onClick={handleToggleRecording}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
            isRecording
              ? 'bg-red-500/80 text-white hover:bg-red-500'
              : 'bg-green-500/80 text-white hover:bg-green-500'
          }`}
        >
          {isRecording ? '停止' : '开始'}
        </button>
        <button
          onClick={onOpenExport}
          className="text-white/40 hover:text-white/80 text-sm leading-none transition-colors"
          title="会话管理 / 导出"
        >
          📋
        </button>
        <button
          onClick={onOpenSpeakers}
          className="text-white/40 hover:text-white/80 text-sm leading-none transition-colors"
          title="说话人管理"
        >
          👥
        </button>
        <button
          onClick={onOpenSettings}
          className="text-white/40 hover:text-white/80 text-sm leading-none transition-colors"
          title="设置"
        >
          ⚙
        </button>
      </div>
    </div>
  );
}
