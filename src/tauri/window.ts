import { Window, LogicalPosition, LogicalSize } from '@tauri-apps/api/window';

export async function getWindowPosition(): Promise<{ x: number; y: number }> {
  const window = Window.getCurrent();
  const position = await window.innerPosition();
  return { x: position.x, y: position.y };
}

export async function setWindowPosition(x: number, y: number): Promise<void> {
  const window = Window.getCurrent();
  await window.setPosition(new LogicalPosition(x, y));
}

export async function getWindowSize(): Promise<{ width: number; height: number }> {
  const window = Window.getCurrent();
  const size = await window.innerSize();
  return { width: size.width, height: size.height };
}

export async function setWindowSize(width: number, height: number): Promise<void> {
  const window = Window.getCurrent();
  await window.setSize(new LogicalSize(width, height));
}

export async function setAlwaysOnTop(onTop: boolean): Promise<void> {
  const window = Window.getCurrent();
  await window.setAlwaysOnTop(onTop);
}
