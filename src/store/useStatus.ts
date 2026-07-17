import { create } from 'zustand';

interface StatusState {
  isRecording: boolean;
  isAnalyzing: boolean;
  isTranslating: boolean;
  /** 录制开始时间戳（ms），用于计算已录制时长 */
  recordingStartedAt: number | null;
  /** 最近一次 updateRecordingTime 设置的时间戳，用于驱动 UI 刷新 */
  recordingTime: number;
  setRecording: (recording: boolean) => void;
  setAnalyzing: (analyzing: boolean) => void;
  setTranslating: (translating: boolean) => void;
  updateRecordingTime: (time: number) => void;
}

export const useStatus = create<StatusState>((set) => ({
  isRecording: false,
  isAnalyzing: false,
  isTranslating: false,
  recordingStartedAt: null,
  recordingTime: 0,
  setRecording: (recording) =>
    set({
      isRecording: recording,
      recordingStartedAt: recording ? Date.now() : null,
    }),
  setAnalyzing: (analyzing) => set({ isAnalyzing: analyzing }),
  setTranslating: (translating) => set({ isTranslating: translating }),
  updateRecordingTime: (time) => set({ recordingTime: time }),
}));
