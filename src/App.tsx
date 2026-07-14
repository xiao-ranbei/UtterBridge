import { useState, useEffect, useCallback } from 'react';
import { FloatingWindow } from './components/FloatingWindow';
import { Onboarding } from './components/Onboarding';
import { useSegments } from './store/useSegments';
import { useStatus } from './store/useStatus';
import { onSegment, onStatus } from './tauri/events';
import { getConfig, saveConfig } from './tauri/commands';
import { getWindowPosition, getWindowSize, setWindowPosition, setWindowSize, setAlwaysOnTop } from './tauri/window';
import type { AppConfig } from './types/config';

function App() {
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { addSegment } = useSegments();
  const { setRecording, updateRecordingTime } = useStatus();

  const restoreWindowState = useCallback(async (cfg: AppConfig) => {
    try {
      await setWindowPosition(cfg.window.x, cfg.window.y);
      await setWindowSize(cfg.window.width, cfg.window.height);
      await setAlwaysOnTop(cfg.window.alwaysOnTop);
    } catch (e) {
      console.warn('Failed to restore window state:', e);
    }
  }, []);

  const saveWindowState = useCallback(async () => {
    if (!config) return;
    try {
      const [pos, size] = await Promise.all([getWindowPosition(), getWindowSize()]);
      const newConfig = {
        ...config,
        window: {
          ...config.window,
          x: pos.x,
          y: pos.y,
          width: size.width,
          height: size.height,
        },
      };
      await saveConfig(newConfig);
      setConfig(newConfig);
    } catch (e) {
      console.warn('Failed to save window state:', e);
    }
  }, [config]);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const loadedConfig = await getConfig();
        setConfig(loadedConfig);
        setShowOnboarding(!loadedConfig.onboarding.completed);
        await restoreWindowState(loadedConfig);
      } catch (e) {
        console.error('Failed to load config:', e);
        setConfig(AppConfig.default ? AppConfig.default() : null);
      }
    };
    loadConfig();
  }, [restoreWindowState]);

  useEffect(() => {
    onSegment((segment) => {
      addSegment(segment);
    });

    onStatus((status) => {
      setRecording(status === 'recording');
    });

    const interval = setInterval(() => {
      updateRecordingTime(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, [addSegment, updateRecordingTime, setRecording]);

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

  return <FloatingWindow />;
}

export default App;
