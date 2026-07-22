import { useEffect, useState, useCallback } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';

type EffectiveTheme = 'light' | 'dark';

const THEME_STORAGE_KEY = 'utterbridge-theme';

/**
 * 主题管理 hook
 * - 支持 system（跟随系统）/ light / dark 三种模式
 * - 主题持久化到 localStorage
 * - 通过在 document.documentElement 上切换 `dark` class 控制 Tailwind dark 模式
 * - system 模式下监听系统主题变化自动切换
 */
export function useTheme(initialMode: ThemeMode = 'system') {
  const [mode, setMode] = useState<ThemeMode>(initialMode);
  const [systemTheme, setSystemTheme] = useState<EffectiveTheme>(() => getSystemTheme());

  // 监听系统主题变化
  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  // 首次挂载：从 localStorage 读取（覆盖 initialMode）
  useEffect(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
    if (stored && ['system', 'light', 'dark'].includes(stored)) {
      setMode(stored);
    }
  }, []);

  const effective: EffectiveTheme = mode === 'system' ? systemTheme : mode;

  // 应用主题到 DOM
  useEffect(() => {
    const root = document.documentElement;
    if (effective === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [effective]);

  const changeMode = useCallback((next: ThemeMode) => {
    setMode(next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
  }, []);

  return { mode, effective, changeMode };
}

function getSystemTheme(): EffectiveTheme {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}
