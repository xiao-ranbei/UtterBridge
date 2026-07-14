import { create } from 'zustand';

interface StatusState {
  isRecording: boolean;
  isAnalyzing: boolean;
  isTranslating: boolean;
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
  recordingTime: 0,
  setRecording: (recording) => set({ isRecording: recording }),
  setAnalyzing: (analyzing) => set({ isAnalyzing: analyzing }),
  setTranslating: (translating) => set({ isTranslating: translating }),
  updateRecordingTime: (time) => set({ recordingTime: time }),
}));
