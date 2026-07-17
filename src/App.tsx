import { useState, useEffect, useCallback } from 'react';
import { FloatingWindow } from './components/FloatingWindow';
import { Onboarding } from './components/Onboarding';
import { useSegments } from './store/useSegments';
import { useStatus } from './store/useStatus';
import { onSegment, onSegmentTranslation, onStatus, onTrayToggleRecording } from './tauri/events';
import { getConfig, saveConfig, startSession, stopSession, isRecording as fetchIsRecording } from './tauri/commands';
import { getWindowPosition, getWindowSize, setWindowPosition, setWindowSize, setAlwaysOnTop } from './tauri/window';
import { useEdgeDock } from './hooks/useEdgeDock';
import type { AppConfig } from './types/config';

function App() {
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { addSegment, updateSegmentTranslation } = useSegments();
  const { setRecording, updateRecordingTime } = useStatus();
  // 贴边隐藏 hook（依赖配置中的窗口宽度，配置未加载时使用 320 兜底）
  const { docked, collapsed, hoverExpanded, undock } = useEdgeDock(config?.window.width ?? 320);

  const restoreWindowState = useCallback(async (cfg: AppConfig) => {
    try {
      await setWindowPosition(cfg.window.x, cfg.window.y);
      // 收起态下窗口实际宽度为 16px，配置中保存的是原始宽度
      const restoreWidth = cfg.window.collapsed ? 16 : cfg.window.width;
      await setWindowSize(restoreWidth, cfg.window.height);
      await setAlwaysOnTop(cfg.window.alwaysOnTop);
    } catch (e) {
      console.warn('Failed to restore window state:', e);
    }
  }, []);

  const saveWindowState = useCallback(async () => {
    if (!config) return;
    try {
      const [pos, size] = await Promise.all([getWindowPosition(), getWindowSize()]);
      const newConfig: AppConfig = {
        ...config,
        window: {
          ...config.window,
          x: pos.x,
          y: pos.y,
          // 收起态下窗口宽度为 16px，需保存原始宽度，恢复时还原
          width: collapsed ? config.window.width : size.width,
          height: size.height,
          dock: docked,
          collapsed,
          expanded: hoverExpanded,
        },
      };
      await saveConfig(newConfig);
      setConfig(newConfig);
    } catch (e) {
      console.warn('Failed to save window state:', e);
    }
  }, [config, docked, collapsed, hoverExpanded]);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const loadedConfig = await getConfig();
        setConfig(loadedConfig);
        setShowOnboarding(!loadedConfig.onboarding.completed);
        await restoreWindowState(loadedConfig);
      } catch (e) {
        console.error('Failed to load config:', e);
      }
    };
    loadConfig();
  }, [restoreWindowState]);

  useEffect(() => {
    onSegment((segment) => {
      addSegment(segment);
    });

    onSegmentTranslation((update) => {
      updateSegmentTranslation(update.id, update.zh, update.mode);
    });

    onStatus((status) => {
      setRecording(status === 'recording');
    });

    // 托盘"开始/停止录制"菜单项：查询后端真实状态后切换
    const unlistenTrayPromise = onTrayToggleRecording(async () => {
      const recording = await fetchIsRecording();
      if (recording) {
        await stopSession();
      } else {
        await startSession();
      }
    });

    const interval = setInterval(() => {
      updateRecordingTime(Date.now());
    }, 1000);

    return () => {
      clearInterval(interval);
      unlistenTrayPromise.then((fn) => fn());
    };
  }, [addSegment, updateSegmentTranslation, updateRecordingTime, setRecording]);

  useEffect(() => {
    const handleBeforeUnload = async () => {
      await saveWindowState();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      saveWindowState();
    };
  }, [saveWindowState]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        saveWindowState();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [saveWindowState]);

  // 吸附/收起状态变化时即时持久化（避免异常退出丢失状态）
  useEffect(() => {
    if (!config) return;
    // 仅在状态真正变化时保存（首次 mount 跳过）
    const newConfig: AppConfig = {
      ...config,
      window: {
        ...config.window,
        dock: docked,
        collapsed,
        expanded: hoverExpanded,
      },
    };
    saveConfig(newConfig).catch((e) =>
      console.warn('Failed to persist dock state:', e),
    );
    // 不更新 config state，避免与 saveWindowState 互相干扰
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docked, collapsed]);

  const handleOnboardingComplete = async () => {
    if (config) {
      const newConfig = { ...config, onboarding: { completed: true, lastStep: 2 } };
      await saveConfig(newConfig);
      setConfig(newConfig);
    }
    setShowOnboarding(false);
    setRecording(false);
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-900 text-white">
        <p className="text-red-400">{error}</p>
        <button onClick={() => setError(null)} className="mt-4 px-4 py-2 bg-blue-500 rounded">
          Retry
        </button>
      </div>
    );
  }

  if (showOnboarding) {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  return (
    <FloatingWindow
      docked={docked}
      collapsed={collapsed}
      hoverExpanded={hoverExpanded}
      onUndock={undock}
    />
  );
}

export default App;
