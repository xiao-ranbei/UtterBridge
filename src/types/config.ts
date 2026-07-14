export interface WindowConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  dock: string;
  collapsed: boolean;
  alwaysOnTop: boolean;
  expanded: boolean;
}

export interface OnboardingConfig {
  completed: boolean;
  lastStep: number;
}

export interface AudioConfig {
  deviceId: string | null;
  gain: number;
  vadSilenceThreshold: number;
}

export interface WhisperConfig {
  modelPath: string;
  modelSize: string;
}

export interface ContextConfig {
  maxSegments: number;
  maxSeconds: number;
}

export interface UiConfig {
  theme: string;
  language: string;
}

export interface AppConfig {
  audio: AudioConfig;
  whisper: WhisperConfig;
  context: ContextConfig;
  window: WindowConfig;
  onboarding: OnboardingConfig;
  ui: UiConfig;
}
