import { invoke } from '@tauri-apps/api/core';
import type { AppConfig, SpeakerMap } from '../types/config';
import type {
  ExportFormat,
  Session,
  SessionListItem,
} from '../types/session';

export async function startSession(): Promise<boolean> {
  return invoke('start_session');
}

export async function stopSession(): Promise<boolean> {
  return invoke('stop_session');
}

export async function isRecording(): Promise<boolean> {
  return invoke('is_recording');
}

export async function getConfig(): Promise<AppConfig> {
  return invoke('get_config');
}

export async function saveConfig(config: AppConfig): Promise<boolean> {
  return invoke('save_config', { config });
}

export interface WhisperStatus {
  model_loaded: boolean;
  model_path: string;
}

export async function loadWhisperModel(modelPath: string): Promise<boolean> {
  return invoke('load_whisper_model', { modelPath });
}

export async function getWhisperStatus(): Promise<WhisperStatus> {
  return invoke('get_whisper_status');
}

export type TranslateMode = 'cloud' | 'nllb' | 'glossary';

export interface TranslationUpdate {
  id: string;
  zh: string;
  mode: TranslateMode;
}

export async function translateSegment(segmentId: string, ja: string): Promise<TranslationUpdate> {
  return invoke('translate_segment', { segmentId, ja });
}

export interface ContextSegment {
  speaker_id: string;
  ja: string;
  zh: string | null;
}

export interface DirectionResult {
  label: string;
  zh: string;
  ja: string;
}

export interface AnalysisResult {
  understanding: string;
  directions: DirectionResult[];
}

export interface AnalysisEvent {
  segment_id: string;
  result: AnalysisResult | null;
  error: string | null;
}

export async function analyzeSegment(
  segmentId: string,
  context: ContextSegment[],
  target: ContextSegment,
  customPrompt: string | null,
): Promise<boolean> {
  return invoke('analyze_segment', { segmentId, context, target, customPrompt });
}

export async function cancelAnalysis(): Promise<boolean> {
  return invoke('cancel_analysis');
}

// ============ 会话（P2） ============

export async function listSessions(): Promise<SessionListItem[]> {
  return invoke('list_sessions');
}

export async function loadSession(id: string): Promise<Session> {
  return invoke('load_session', { id });
}

export async function deleteSession(id: string): Promise<boolean> {
  return invoke('delete_session', { id });
}

/**
 * 导出会话为 txt / markdown
 * @param id 会话 ID
 * @param format 'txt' | 'md' | 'markdown'
 * @param outputDir 保存目录（文件名自动生成）
 * @returns 生成的文件绝对路径
 */
export async function exportSession(
  id: string,
  format: ExportFormat,
  outputDir: string,
): Promise<string> {
  return invoke('export_session', { id, format, outputDir });
}

export async function toggleDirectionUsed(
  segmentId: string,
  directionLabel: string,
): Promise<boolean> {
  return invoke('toggle_direction_used', { segmentId, directionLabel });
}

// ============ 说话人管理（P3） ============

export async function renameSpeaker(speakerId: string, name: string): Promise<boolean> {
  return invoke('rename_speaker', { speakerId, name });
}

export async function listSpeakers(): Promise<SpeakerMap[]> {
  return invoke('list_speakers');
}

// ============ TTS（P2） ============

export type TtsLang = 'ja' | 'zh';

export async function speak(text: string, lang: TtsLang): Promise<boolean> {
  return invoke('speak', { text, lang });
}

export async function stopSpeaking(): Promise<boolean> {
  return invoke('stop_speaking');
}

export async function isSpeaking(): Promise<boolean> {
  return invoke('is_speaking');
}

// ============ 系统托盘（P3） ============

export async function showMainWindow(): Promise<boolean> {
  return invoke('show_main_window');
}

export async function hideMainWindow(): Promise<boolean> {
  return invoke('hide_main_window');
}

export async function quitApp(): Promise<boolean> {
  return invoke('quit_app');
}

// ============ Ollama 连通性检测（P3） ============

export interface OllamaStatus {
  reachable: boolean;
  models: string[];
  error: string | null;
}

export async function checkOllama(endpoint: string): Promise<OllamaStatus> {
  return invoke('check_ollama', { endpoint });
}

// ============ 音频诊断（P0 验证） ============

export interface AudioDeviceInfo {
  name: string;
  isDefault: boolean;
  sampleRate: number;
  channels: number;
  sampleFormat: string;
}

export interface ProbeStats {
  rmsMax: number;
  rmsAvg: number;
  peak: number;
  framesCollected: number;
  speechFrames: number;
  error: string | null;
}

export interface AudioProbeResult {
  inputDevices: AudioDeviceInfo[];
  outputDevices: AudioDeviceInfo[];
  defaultInput: AudioDeviceInfo | null;
  defaultOutput: AudioDeviceInfo | null;
  micStats: ProbeStats | null;
  loopbackStats: ProbeStats | null;
  probeDurationMs: number;
}

export async function audioProbe(): Promise<AudioProbeResult> {
  return invoke('audio_probe');
}
