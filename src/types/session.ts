/// 会话相关前后端共享类型（与 Rust `session::` 模块对应，字段均为 camelCase）

export interface SpeakerSnapshot {
  id: string;
  label: string;
  color: string;
  isSelf: boolean;
  name: string;
}

export interface DirectionRecord {
  label: string;
  zh: string;
  ja: string;
}

export interface AnalysisRecord {
  segmentId: string;
  understanding: string;
  directions: DirectionRecord[];
  usedDirections: string[];
  /** ISO 8601 时间字符串 */
  createdAt: string;
}

export interface SegmentRecord {
  id: string;
  speakerId: string;
  ja: string;
  zh: string | null;
  translateMode: string | null;
  startMs: number;
  endMs: number;
  analyses: AnalysisRecord[];
}

export interface Session {
  id: string;
  /** ISO 8601 时间字符串 */
  startTime: string;
  /** ISO 8601 时间字符串，会话进行中为 null */
  endTime: string | null;
  speakers: SpeakerSnapshot[];
  segments: SegmentRecord[];
}

export interface SessionListItem {
  id: string;
  /** ISO 8601 时间字符串 */
  startTime: string;
}

export type ExportFormat = 'txt' | 'md' | 'markdown';
