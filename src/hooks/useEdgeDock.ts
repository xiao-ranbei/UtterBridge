import { useEffect, useState, useRef, useCallback } from 'react';
import { Window, LogicalPosition, LogicalSize, currentMonitor } from '@tauri-apps/api/window';

/// 贴边隐藏配置
const EDGE_THRESHOLD = 20;       // 距边缘 ≤20px 触发吸附
const COLLAPSED_WIDTH = 16;      // 收缩为 16px 细条
const EXPANDED_HOVER_DELAY = 200; // 鼠标悬停 200ms 后展开
const MONITOR_INTERVAL = 500;    // 窗口位置轮询间隔（ms）

type DockEdge = 'none' | 'left' | 'right';

interface EdgeDockState {
  docked: DockEdge;
  collapsed: boolean;
}

/**
 * 贴边隐藏 hook
 *
 * - 窗口拖到屏幕左/右边缘 ≤20px 时，自动吸附并收缩为 16px 细条
 * - 鼠标悬停在细条上 200ms 后，临时展开显示内容（不改变 docked 状态）
 * - 鼠标移开后自动收回
 * - 拖动展开态的窗口离开边缘区域，自动解除吸附
 */
export function useEdgeDock(originalWidth: number) {
  const [state, setState] = useState<EdgeDockState>({ docked: 'none', collapsed: false });
  const [hoverExpanded, setHoverExpanded] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPosition = useRef<{ x: number; y: number } | null>(null);
  const isDragging = useRef(false);

  const getCurrentWindow = useCallback(() => Window.getCurrent(), []);

  // 获取屏幕尺寸（通过当前窗口的 monitor）
  const getScreenBounds = useCallback(async () => {
    const monitor = await currentMonitor();
    if (!monitor) return null;
    return {
      screenWidth: monitor.size.width,
      screenHeight: monitor.size.height,
      screenX: monitor.position.x,
      screenY: monitor.position.y,
    };
  }, []);

  // 检查是否贴边
  const checkEdge = useCallback(async () => {
    const win = getCurrentWindow();
    const pos = await win.outerPosition();
    const size = await win.outerSize();
    const bounds = await getScreenBounds();
    if (!bounds) return;

    const rightEdge = bounds.screenX + bounds.screenWidth;
    const leftEdge = bounds.screenX;

    // 用户正在拖动时，不自动吸附（让用户自由拖动）
    if (isDragging.current) {
      lastPosition.current = { x: pos.x, y: pos.y };
      return;
    }

    // 已经吸附且未展开，不再重复处理
    if (state.collapsed && !hoverExpanded) return;

    // 检测右侧吸附
    if (pos.x + size.width >= rightEdge - EDGE_THRESHOLD && pos.x < rightEdge) {
      if (!state.collapsed || state.docked !== 'right') {
        // 吸附到右侧
        await win.setPosition(new LogicalPosition(rightEdge - COLLAPSED_WIDTH, pos.y));
        await win.setSize(new LogicalSize(COLLAPSED_WIDTH, size.height));
        setState({ docked: 'right', collapsed: true });
        setHoverExpanded(false);
      }
    }
    // 检测左侧吸附
    else if (pos.x <= leftEdge + EDGE_THRESHOLD && pos.x >= leftEdge - EDGE_THRESHOLD) {
      if (!state.collapsed || state.docked !== 'left') {
        await win.setPosition(new LogicalPosition(leftEdge, pos.y));
        await win.setSize(new LogicalSize(COLLAPSED_WIDTH, size.height));
        setState({ docked: 'left', collapsed: true });
        setHoverExpanded(false);
      }
    }
  }, [getCurrentWindow, getScreenBounds, state.collapsed, state.docked, hoverExpanded]);

  // 展开细条（悬停时）
  const expand = useCallback(async () => {
    if (!state.collapsed || hoverExpanded) return;
    const win = getCurrentWindow();
    const pos = await win.outerPosition();
    const size = await win.outerSize();
    const bounds = await getScreenBounds();
    if (!bounds) return;

    const rightEdge = bounds.screenX + bounds.screenWidth;
    const leftEdge = bounds.screenX;

    if (state.docked === 'right') {
      await win.setPosition(new LogicalPosition(rightEdge - originalWidth, pos.y));
      await win.setSize(new LogicalSize(originalWidth, size.height));
    } else if (state.docked === 'left') {
      await win.setPosition(new LogicalPosition(leftEdge, pos.y));
      await win.setSize(new LogicalSize(originalWidth, size.height));
    }
    setHoverExpanded(true);
  }, [state.collapsed, state.docked, hoverExpanded, originalWidth, getCurrentWindow, getScreenBounds]);

  // 收回细条
  const collapse = useCallback(async () => {
    if (!state.collapsed || !hoverExpanded) return;
    const win = getCurrentWindow();
    const pos = await win.outerPosition();
    const size = await win.outerSize();
    const bounds = await getScreenBounds();
    if (!bounds) return;

    const rightEdge = bounds.screenX + bounds.screenWidth;
    const leftEdge = bounds.screenX;

    if (state.docked === 'right') {
      await win.setPosition(new LogicalPosition(rightEdge - COLLAPSED_WIDTH, pos.y));
      await win.setSize(new LogicalSize(COLLAPSED_WIDTH, size.height));
    } else if (state.docked === 'left') {
      await win.setPosition(new LogicalPosition(leftEdge, pos.y));
      await win.setSize(new LogicalSize(COLLAPSED_WIDTH, size.height));
    }
    setHoverExpanded(false);
  }, [state.collapsed, state.docked, hoverExpanded, getCurrentWindow, getScreenBounds]);

  // 解除吸附（用户拖离边缘）
  const undock = useCallback(async () => {
    const win = getCurrentWindow();
    const size = await win.outerSize();
    await win.setSize(new LogicalSize(originalWidth, size.height));
    setState({ docked: 'none', collapsed: false });
    setHoverExpanded(false);
  }, [originalWidth, getCurrentWindow]);

  // 监听窗口移动（用于检测拖动结束）
  useEffect(() => {
    let unlistenFn: (() => void) | null = null;

    const setup = async () => {
      const win = getCurrentWindow();
      try {
        unlistenFn = await win.onMoved(() => {
          // 拖动结束，延迟检查是否需要吸附
          setTimeout(() => {
            isDragging.current = false;
            checkEdge();
          }, 100);
        });
      } catch (e) {
        console.warn('onMoved listen failed:', e);
      }
    };
    setup();

    // 定期轮询位置（兜底，防止事件失效）
    const interval = setInterval(() => {
      checkEdge();
    }, MONITOR_INTERVAL);

    return () => {
      if (unlistenFn) unlistenFn();
      clearInterval(interval);
    };
  }, [checkEdge, getCurrentWindow]);

  // 鼠标悬停展开 / 离开收回
  useEffect(() => {
    if (!state.collapsed) {
      setHoverExpanded(false);
      return;
    }

    const handleMouseEnter = () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      hoverTimer.current = setTimeout(() => {
        expand();
      }, EXPANDED_HOVER_DELAY);
    };

    const handleMouseLeave = () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      collapse();
    };

    // 在 window 级别监听（Tauri 窗口的 document 即整个窗口）
    window.addEventListener('mouseenter', handleMouseEnter);
    window.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      window.removeEventListener('mouseenter', handleMouseEnter);
      window.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [state.collapsed, expand, collapse]);

  return {
    docked: state.docked,
    collapsed: state.collapsed,
    hoverExpanded,
    undock,
  };
}
