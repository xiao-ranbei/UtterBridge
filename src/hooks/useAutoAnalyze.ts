import { useEffect, useRef, useCallback } from 'react';
import { useSegments } from '../store/useSegments';
import { useStatus } from '../store/useStatus';
import { analyzeSegment, cancelAnalysis } from '../tauri/commands';
import type { Segment } from '../store/useSegments';

/** 静音防抖：新段落后等待 3s 无新段才触发分析 */
const SILENCE_DEBOUNCE_MS = 3000;
/** 每分钟最大自动分析次数 */
const MAX_PER_MINUTE = 5;

/**
 * 自动分析 hook：录制期间，对方说完一段话后，
 * 如果 3 秒内没有新段落，自动触发 AI 分析。
 * 每分钟最多自动分析 5 次，防止 API 过载。
 */
export function useAutoAnalyze(enabled: boolean) {
  const { segments } = useSegments();
  const { isRecording } = useStatus();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const analyzeTimestampsRef = useRef<number[]>([]);
  const pendingIdRef = useRef<string | null>(null);

  // 清理过期的时间戳（只保留最近 60s 的）
  const pruneTimestamps = useCallback(() => {
    const now = Date.now();
    analyzeTimestampsRef.current = analyzeTimestampsRef.current.filter(
      (t) => now - t < 60_000
    );
  }, []);

  // 检查是否达到每分钟上限
  const canAnalyze = useCallback((): boolean => {
    pruneTimestamps();
    return analyzeTimestampsRef.current.length < MAX_PER_MINUTE;
  }, [pruneTimestamps]);

  // 执行自动分析
  const triggerAutoAnalyze = useCallback(async (segment: Segment) => {
    if (!canAnalyze()) return;

    // 跳过已分析过的段
    if (segment.analysis && segment.analysis.length > 0) return;

    // 取之前若干段作为上下文
    const allSegments = useSegments.getState().segments;
    const idx = allSegments.findIndex((s: Segment) => s.id === segment.id);
    const context = idx > 0 ? allSegments.slice(Math.max(0, idx - 6), idx) : [];

    try {
      const contextPayload = context.map((s: Segment) => ({
        speaker_id: s.speakerId,
        ja: s.ja,
        zh: s.zh || null,
      }));
      const target = {
        speaker_id: segment.speakerId,
        ja: segment.ja,
        zh: segment.zh || null,
      };
      await analyzeSegment(segment.id, contextPayload, target, null);
      analyzeTimestampsRef.current.push(Date.now());
    } catch {
      // 分析失败不阻塞，用户可手动重试
    }
  }, [canAnalyze]);

  useEffect(() => {
    if (!enabled || !isRecording) return;

    const lastSegment = segments[segments.length - 1];
    if (!lastSegment) return;

    // 只分析对方的话（speakerId 不是 'self'）
    if (lastSegment.speakerId === 'self') return;

    // 已分析的跳过
    if (lastSegment.analysis && lastSegment.analysis.length > 0) return;

    // 清除之前的计时器（防抖）
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    pendingIdRef.current = lastSegment.id;

    // 3 秒静音防抖
    timerRef.current = setTimeout(() => {
      // 确认 pending ID 没有变（即没有更新的段进来）
      const currentSegments = useSegments.getState().segments;
      const currentLast = currentSegments[currentSegments.length - 1];
      if (currentLast && currentLast.id === pendingIdRef.current && !(currentLast.analysis?.length)) {
        triggerAutoAnalyze(currentLast);
      }
      timerRef.current = null;
      pendingIdRef.current = null;
    }, SILENCE_DEBOUNCE_MS);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [segments, enabled, isRecording, triggerAutoAnalyze]);

  // 组件卸载时取消进行中的分析
  useEffect(() => {
    return () => {
      cancelAnalysis().catch(() => {});
    };
  }, []);
}
