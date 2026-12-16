// 碰撞与移动：瓦片网格上的 AABB（玩家）与圆形（敌人）碰撞

import { TILE, MAP_W, MAP_H } from '../core/constants';
import type { Dungeon } from './dungeon';

export function tileAt(map: Uint8Array, tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return 0;
  return map[ty * MAP_W + tx];
}

export function isWall(dungeon: Dungeon, px: number, py: number): boolean {
  return tileAt(dungeon.map, Math.floor(px / TILE), Math.floor(py / TILE)) === 0;
}

export interface AABB {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export function collidesBox(dungeon: Dungeon, e: AABB): boolean {
  const hw = e.w / 2;
  const hh = e.h / 2;
  const x0 = e.x - hw, x1 = e.x + hw - 0.01;
  const y0 = e.y - hh, y1 = e.y + hh - 0.01;
  return (
    isWall(dungeon, x0, y0) || isWall(dungeon, x1, y0) || isWall(dungeon, x0, y1) || isWall(dungeon, x1, y1) ||
    isWall(dungeon, (x0 + x1) / 2, y0) || isWall(dungeon, (x0 + x1) / 2, y1) ||
    isWall(dungeon, x0, (y0 + y1) / 2) || isWall(dungeon, x1, (y0 + y1) / 2)
  );
}

export function collidesCircle(dungeon: Dungeon, e: Circle): boolean {
  const r = e.r;
  return (
    isWall(dungeon, e.x - r, e.y) || isWall(dungeon, e.x + r, e.y) ||
    isWall(dungeon, e.x, e.y - r) || isWall(dungeon, e.x, e.y + r) ||
    isWall(dungeon, e.x - r * 0.7, e.y - r * 0.7) || isWall(dungeon, e.x + r * 0.7, e.y - r * 0.7) ||
    isWall(dungeon, e.x - r * 0.7, e.y + r * 0.7) || isWall(dungeon, e.x + r * 0.7, e.y + r * 0.7)
  );
}

export interface MoveResult {
  hitX: boolean;
  hitY: boolean;
}

/** 逐轴移动，撞墙则该轴回退，并报告撞到了哪条轴 */
export function moveBox(dungeon: Dungeon, e: AABB, dx: number, dy: number): MoveResult {
  const res: MoveResult = { hitX: false, hitY: false };
  if (dx) { e.x += dx; if (collidesBox(dungeon, e)) { e.x -= dx; res.hitX = true; } }
  if (dy) { e.y += dy; if (collidesBox(dungeon, e)) { e.y -= dy; res.hitY = true; } }
  return res;
}

export function moveCircle(dungeon: Dungeon, e: Circle, dx: number, dy: number): MoveResult {
  const res: MoveResult = { hitX: false, hitY: false };
  if (dx) { e.x += dx; if (collidesCircle(dungeon, e)) { e.x -= dx; res.hitX = true; } }
  if (dy) { e.y += dy; if (collidesCircle(dungeon, e)) { e.y -= dy; res.hitY = true; } }
  return res;
}

/** 卡墙脱困：螺旋式搜索附近最近的空地，把实体挪过去 */
export function unstickBox(dungeon: Dungeon, e: AABB): boolean {
  const ox = e.x;
  const oy = e.y;
  for (let radius = 2; radius <= TILE * 3; radius += 2) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      e.x = ox + Math.cos(a) * radius;
      e.y = oy + Math.sin(a) * radius;
      if (!collidesBox(dungeon, e)) return true;
    }
  }
  e.x = ox;
  e.y = oy;
  return false;
}
