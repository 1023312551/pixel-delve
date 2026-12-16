// 画布初始化与基础绘制工具

import { VIEW_W, VIEW_H, RENDER_SCALE } from '../core/constants';

export interface Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  canvas.width = VIEW_W * RENDER_SCALE;
  canvas.height = VIEW_H * RENDER_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');
  // 高分辨率渲染：开启平滑，画面更细腻
  ctx.imageSmoothingEnabled = true;
  return { canvas, ctx };
}

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** 平滑填充的椭圆（用于圆润造型），坐标取整保持像素感 */
export function ellipse(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, color: string): void {
  if (rx <= 0 || ry <= 0) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 像素方块拼出的圆角矩形 */
export function blob(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, color: string): void {
  const x = Math.round(cx);
  const y = Math.round(cy);
  const w = Math.round(rx * 2);
  const h = Math.round(ry * 2);
  const x0 = x - Math.round(rx);
  const y0 = y - Math.round(ry);
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0 + 1, w, h - 2);
  ctx.fillRect(x0 + 1, y0, w - 2, 1);
  ctx.fillRect(x0 + 1, y0 + h - 1, w - 2, 1);
}

/** 柔和径向光斑（用于动态光照） */
export function softLight(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

export { VIEW_W, VIEW_H, RENDER_SCALE };
