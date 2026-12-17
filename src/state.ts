// 全局游戏状态：单次运行的所有可变数据集中在一处

import type { Dungeon } from './world/dungeon';
import type { Enemy, Projectile, Particle, FloatingText, Pickup } from './entities/types';
import type { ShopItem } from './systems/shop';

export type Mode = 'title' | 'playing' | 'paused' | 'shop' | 'dead';

export interface GameState {
  mode: Mode;
  dungeon: Dungeon | null;
  boss: Enemy | null;
  enemies: Enemy[];
  projectiles: Projectile[];
  particles: Particle[];
  pickups: Pickup[];
  texts: FloatingText[];
  floorNum: number;
  kills: number;
  runTime: number;
  time: number;
  shakeT: number;
  shakeMag: number;
  hitFlash: number;
  lastHitSource: { x: number; y: number } | null;
  shopItems: ShopItem[];
  bestFloor: number;
  toastTimer: number;
  /** 本局主题 id */
  themeId: string;
}

export function createState(): GameState {
  return {
    mode: 'title',
    dungeon: null,
    boss: null,
    enemies: [],
    projectiles: [],
    particles: [],
    pickups: [],
    texts: [],
    floorNum: 1,
    kills: 0,
    runTime: 0,
    time: 0,
    shakeT: 0,
    shakeMag: 0,
    hitFlash: 0,
    lastHitSource: null,
    shopItems: [],
    bestFloor: 0,
    toastTimer: 0,
    themeId: 'abyss',
  };
}
