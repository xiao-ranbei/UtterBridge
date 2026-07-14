import { invoke } from '@tauri-apps/api/core';
import type { AppConfig } from '../types/config';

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
