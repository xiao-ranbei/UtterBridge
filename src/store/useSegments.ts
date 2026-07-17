import { create } from 'zustand';
import type { TranslateMode } from '../tauri/commands';

export interface Segment {
  id: string;
  speakerId: string;
  ja: string;
  zh: string;
  translateMode?: TranslateMode;
  startMs: number;
  endMs: number;
  analysis?: SegmentAnalysis[];
}

export interface SegmentAnalysis {
  segmentId: string;
  summary: string;
  directions: AnalysisDirection[];
  usedDirections?: string[];
  createdAt: number;
}

export interface AnalysisDirection {
  title: string;
  replyZh: string;
  replyJa: string;
}

interface SegmentsState {
  segments: Segment[];
  selectedIds: string[];
  addSegment: (segment: Segment) => void;
  updateSegmentZh: (id: string, zh: string) => void;
  updateSegmentTranslation: (id: string, zh: string, mode: TranslateMode) => void;
  appendAnalysis: (id: string, analysis: SegmentAnalysis) => void;
  markDirectionUsed: (segmentId: string, directionTitle: string) => void;
  toggleSelect: (id: string) => void;
  clearSelection: () => void;
}

export const useSegments = create<SegmentsState>((set) => ({
  segments: [],
  selectedIds: [],
  addSegment: (segment) => set((state) => ({
    segments: [...state.segments, segment],
  })),
  updateSegmentZh: (id, zh) => set((state) => ({
    segments: state.segments.map((seg) =>
      seg.id === id ? { ...seg, zh } : seg
    ),
  })),
  updateSegmentTranslation: (id, zh, mode) => set((state) => ({
    segments: state.segments.map((seg) =>
      seg.id === id ? { ...seg, zh, translateMode: mode } : seg
    ),
  })),
  appendAnalysis: (id, analysis) => set((state) => ({
    segments: state.segments.map((seg) =>
      seg.id === id
        ? { ...seg, analysis: seg.analysis ? [...seg.analysis, analysis] : [analysis] }
        : seg
    ),
  })),
  markDirectionUsed: (segmentId, directionTitle) => set((state) => ({
    segments: state.segments.map((seg) => {
      if (seg.id !== segmentId || !seg.analysis) return seg;
      const latestAnalysis = seg.analysis[seg.analysis.length - 1];
      const usedDirections = latestAnalysis.usedDirections || [];
      const newUsedDirections = usedDirections.includes(directionTitle)
        ? usedDirections.filter((d) => d !== directionTitle)
        : [...usedDirections, directionTitle];
      const newAnalysis = [...seg.analysis.slice(0, -1), {
        ...latestAnalysis,
        usedDirections: newUsedDirections,
      }];
      return { ...seg, analysis: newAnalysis };
    }),
  })),
  toggleSelect: (id) => set((state) => ({
    selectedIds: state.selectedIds.includes(id)
      ? state.selectedIds.filter((sid) => sid !== id)
      : [...state.selectedIds, id],
  })),
  clearSelection: () => set({ selectedIds: [] }),
}));
