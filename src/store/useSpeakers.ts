import { create } from 'zustand';
import { listSpeakers, renameSpeaker } from '../tauri/commands';
import type { SpeakerMap } from '../types/config';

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
  loaded: boolean;
  /** 从后端加载全局说话人映射 */
  loadSpeakers: () => Promise<void>;
  addSpeaker: (speaker: Speaker) => void;
  /** 重命名并持久化到 config.json */
  renameSpeaker: (id: string, name: string) => Promise<void>;
  setCurrentSpeaker: (id: string) => void;
}

const DEFAULT_SPEAKERS: Speaker[] = [
  { id: 'self', label: '自己', color: '#3FC77A', isSelf: true, name: '自己' },
  { id: 'other', label: '对方', color: '#4C8DFF', isSelf: false, name: '对方' },
];

function mapFromConfig(s: SpeakerMap): Speaker {
  return {
    id: s.id,
    label: s.name,
    color: s.color,
    isSelf: s.isSelf,
    name: s.name,
  };
}

export const useSpeakers = create<SpeakersState>((set, get) => ({
  speakers: DEFAULT_SPEAKERS,
  currentSpeakerId: 'other',
  loaded: false,
  loadSpeakers: async () => {
    try {
      const list = await listSpeakers();
      if (list.length > 0) {
        set({ speakers: list.map(mapFromConfig), loaded: true });
      } else {
        set({ loaded: true });
      }
    } catch {
      set({ loaded: true });
    }
  },
  addSpeaker: (speaker) => set((state) => ({
    speakers: [...state.speakers, speaker],
  })),
  renameSpeaker: async (id, name) => {
    // 乐观更新
    set((state) => ({
      speakers: state.speakers.map((s) =>
        s.id === id ? { ...s, name, label: name } : s,
      ),
    }));
    try {
      await renameSpeaker(id, name);
    } catch (e) {
      // 失败时回滚到后端数据
      console.error('renameSpeaker failed:', e);
      await get().loadSpeakers();
      throw e;
    }
  },
  setCurrentSpeaker: (id) => set({ currentSpeakerId: id }),
}));
