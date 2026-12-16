// 摄像机：跟随玩家并限制在地图边界内

import { VIEW_W, VIEW_H, MAP_W, MAP_H, TILE } from '../core/constants';
import { clamp } from '../core/math';

export interface Camera {
  x: number;
  y: number;
}

export const cam: Camera = { x: 0, y: 0 };

export function updateCamera(px: number, py: number): void {
  cam.x = clamp(px - VIEW_W / 2, 0, MAP_W * TILE - VIEW_W);
  cam.y = clamp(py - VIEW_H / 2, 0, MAP_H * TILE - VIEW_H);
}
