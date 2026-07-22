import { listen } from '@tauri-apps/api/event';
import type { UnlistenFn } from '@tauri-apps/api/event';
import type { Segment } from '../store/useSegments';
import type { TranslationUpdate, AnalysisEvent } from './commands';

interface BackendSegment {
  id: string;
  speaker_id: string;
  ja: string;
  zh: string | null;
  start_time_ms: number;
  end_time_ms: number;
  status: string;
}

export function onSegment(callback: (segment: Segment) => void): Promise<UnlistenFn> {
  return listen<BackendSegment>('segment', (event) => {
    const payload = event.payload;
    const segment: Segment = {
      id: payload.id,
      speakerId: payload.speaker_id,
      ja: payload.ja,
      zh: payload.zh || '',
      startMs: payload.start_time_ms,
      endMs: payload.end_time_ms,
    };
    callback(segment);
  });
}

export function onSegmentTranslation(callback: (update: TranslationUpdate) => void): Promise<UnlistenFn> {
  return listen<TranslationUpdate>('segment_translation', (event) => {
    callback(event.payload);
  });
}

export function onAnalysis(callback: (event: AnalysisEvent) => void): Promise<UnlistenFn> {
  return listen<AnalysisEvent>('analysis', (event) => {
    callback(event.payload);
  });
}

export function onStatus(callback: (status: string) => void): Promise<UnlistenFn> {
  return listen<string>('status', (event) => {
    callback(event.payload);
  });
}

export function onSpeakerUpdate(callback: (speaker: unknown) => void): Promise<UnlistenFn> {
  return listen('speaker_update', (event) => {
    callback(event.payload);
  });
}

/**
 * 托盘"开始/停止录制"菜单项被点击时触发，前端据此调用 start/stop_session 命令
 */
export function onTrayToggleRecording(callback: () => void): Promise<UnlistenFn> {
  return listen('tray-toggle-recording', () => {
    callback();
  });
}

/**
 * 全局快捷键 Ctrl+Shift+R：切换录制
 */
export function onGlobalToggleRecording(callback: () => void): Promise<UnlistenFn> {
  return listen('global-shortcut:toggle-recording', () => {
    callback();
  });
}
