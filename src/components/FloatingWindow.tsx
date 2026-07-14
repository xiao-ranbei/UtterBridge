import { TopBar } from './TopBar';
import { SegmentCard } from './SegmentCard';
import { useSegments } from '../store/useSegments';

export function FloatingWindow() {
  const { segments } = useSegments();

  return (
    <div className="utterbridge-window dark h-screen flex flex-col overflow-hidden">
      <TopBar />

      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {segments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-white/30">
            <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-4">
              <span className="text-2xl">🎤</span>
            </div>
            <p className="text-xs">点击开始录制</p>
            <p className="text-[10px] mt-1">支持日语语音识别</p>
          </div>
        ) : (
          segments.map((segment) => (
            <SegmentCard key={segment.id} segment={segment} />
          ))
        )}
      </div>
    </div>
  );
}
