// 键鼠输入：按键集合与鼠标状态（画布内坐标）

import { VIEW_W, VIEW_H } from '../core/constants';

const keys = new Set<string>();

/** 当前按下的按键集合（供调试/测试使用） */
export { keys };

/** 归一化按键名：空格记为 'space'，其它转小写 */
export const keyName = (e: { key: string }): string => (e.key === ' ' ? 'space' : e.key.toLowerCase());

export interface Mouse {
  x: number;
  y: number;
  down: boolean;
  /** 鼠标是否曾经移动过（用于区分纯键盘玩家） */
  active: boolean;
}

export const mouse: Mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false, active: false };

export interface InputHandlers {
  onKeyDown: (k: string) => void;
}

/** 绑定所有输入事件；返回解绑函数 */
export function bindInput(canvas: HTMLCanvasElement, handlers: InputHandlers): () => void {
  const updateMouse = (e: MouseEvent): void => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    mouse.x = ((e.clientX - r.left) / r.width) * VIEW_W;
    mouse.y = ((e.clientY - r.top) / r.height) * VIEW_H;
    mouse.active = true;
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    const k = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'space'].includes(k)) e.preventDefault();
    keys.add(k);
    handlers.onKeyDown(k);
  };
  const onKeyUp = (e: KeyboardEvent): void => { keys.delete(keyName(e)); };
  const onMouseMove = (e: MouseEvent): void => updateMouse(e);
  const onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    updateMouse(e);
    mouse.down = true;
  };
  const onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) mouse.down = false;
  };
  const onContextMenu = (e: Event): void => e.preventDefault();
  const onMouseLeave = (): void => {
    mouse.down = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('mouseleave', onMouseLeave);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.removeEventListener('mouseleave', onMouseLeave);
  };
}

export const isDown = (k: string): boolean => keys.has(k);
export const anyDown = (...ks: string[]): boolean => ks.some((k) => keys.has(k));
export const clearKeys = (): void => keys.clear();
