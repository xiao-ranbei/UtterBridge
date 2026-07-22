export interface WindowConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  dock: string;
  collapsed: boolean;
  alwaysOnTop: boolean;
  expanded: boolean;
  /** 首次关闭窗口提示是否已展示（true=不再提示） */
  firstCloseHinted: boolean;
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

export interface TranslateConfig {
  cloudEndpoint: string;
  cloudApiKey: string;
  cloudModel: string;
  autoTranslate: boolean;
}

export interface LlmConfig {
  provider: string;  // "cloud" | "ollama"
  endpoint: string;
  apiKey: string;
  model: string;
  timeoutSecs: number;
  customPrompt: string | null;
  autoAnalyze: boolean;  // P4: 自动分析开关
}

export interface SessionConfig {
  retentionDays: number;
  recordAudio: boolean;
}

export interface SpeakerMap {
  id: string;
  name: string;
  color: string;
  isSelf: boolean;
}

export interface AppConfig {
  audio: AudioConfig;
  whisper: WhisperConfig;
  translate: TranslateConfig;
  llm: LlmConfig;
  context: ContextConfig;
  session: SessionConfig;
  speakers: SpeakerMap[];
  window: WindowConfig;
  onboarding: OnboardingConfig;
  ui: UiConfig;
}
