import { create } from 'zustand';

export interface Speaker {
  id: string;
  label: string;
  color: string;
  isSelf: boolean;
  name: string;
}

interface SpeakersState {
  speakers: Speaker[];
  currentSpeakerId: string;
  addSpeaker: (speaker: Speaker) => void;
  renameSpeaker: (id: string, name: string) => void;
  setCurrentSpeaker: (id: string) => void;
}

export const useSpeakers = create<SpeakersState>((set) => ({
  speakers: [
    { id: 'self', label: '自己', color: '#3FC77A', isSelf: true, name: '自己' },
    { id: 'other', label: '对方', color: '#4C8DFF', isSelf: false, name: '对方' },
  ],
  currentSpeakerId: 'other',
  addSpeaker: (speaker) => set((state) => ({
    speakers: [...state.speakers, speaker],
  })),
  renameSpeaker: (id, name) => set((state) => ({
    speakers: state.speakers.map((s) => (s.id === id ? { ...s, name } : s)),
  })),
  setCurrentSpeaker: (id) => set({ currentSpeakerId: id }),
}));
