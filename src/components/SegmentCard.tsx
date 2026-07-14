import { useSegments } from '../store/useSegments';
import { useSpeakers } from '../store/useSpeakers';
import type { Segment } from '../store/useSegments';

interface SegmentCardProps {
  segment: Segment;
}

export function SegmentCard({ segment }: SegmentCardProps) {
  const { toggleSelect, selectedIds } = useSegments();
  const { speakers } = useSpeakers();

  const speaker = speakers.find((s) => s.id === segment.speakerId);
  const isSelected = selectedIds.includes(segment.id);

  const formatTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  return (
    <div
      onClick={() => toggleSelect(segment.id)}
      className={`px-3 py-2 border-b border-white/5 cursor-pointer transition-colors hover:bg-white/5 ${
        isSelected ? 'bg-blue-500/20' : ''
      }`}
    >
      <div className="flex items-center gap-2 mb-1">
        <div
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: speaker?.color || '#4C8DFF' }}
        />
        <span className="text-xs text-white/60">{speaker?.name || '未知'}</span>
        <span className="text-xs text-white/30 ml-auto">{formatTime(segment.startMs)}</span>
      </div>

      <div className="text-xs leading-relaxed">
        <p className="text-white/90 mb-1 line-clamp-2">{segment.ja}</p>
        {segment.zh && (
          <p className="text-white/50 line-clamp-2">{segment.zh}</p>
        )}
      </div>

      {segment.analysis && (
        <div className="mt-2 flex items-center gap-1">
          <span className="text-[10px] text-green-400">✓ 已分析</span>
        </div>
      )}
    </div>
  );
}
