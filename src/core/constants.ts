// 游戏常量与共享类型

// 逻辑视口（单位：游戏像素）
export const VIEW_W = 384;
export const VIEW_H = 216;
// 内部以 2 倍分辨率渲染，画面更细腻
export const RENDER_SCALE = 2;

export const TILE = 12;
export const MAP_W = 44;
export const MAP_H = 30;
export const BOSS_EVERY = 5;

// 生命以“半颗心”为单位：3 颗心 = 6
export const HALF_HEART = 1;
export const FULL_HEART = 2;
export const START_HEARTS = 6;

export type EnemyKind =
  | 'slime'
  | 'bat'
  | 'caster'
  | 'brute'
  | 'charger'
  | 'splitter'
  | 'boss';

/** Boss 原型：每 5 层轮换 */
export type BossKind = 'eye' | 'warden' | 'twin';

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Vec2 {
  x: number;
  y: number;
}
