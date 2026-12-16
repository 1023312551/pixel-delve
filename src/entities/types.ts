// 实体类型定义

import type { EnemyKind, BossKind } from '../core/constants';

export interface Enemy {
  kind: EnemyKind;
  x: number;
  y: number;
  r: number;
  color: string;
  hp: number;
  maxHp: number;
  speed: number;
  /** 每次接触造成的伤害，单位是“半颗心” */
  dmg: number;
  coin: number;
  flash: number;
  kx: number;
  ky: number;
  t: number;
  shootCd: number;
  dead: boolean;
  isBoss: boolean;
  /** 精英怪：更强、发光、掉落更多 */
  elite?: boolean;
  /** 剩余分裂次数（分裂史莱姆） */
  splitLeft?: number;
  /** Boss 原型 */
  bossKind?: BossKind;
  /** Boss 阶段（1 或 2） */
  phase?: number;
  // Boss / 冲锋共用状态机
  state?: 'chase' | 'telegraph' | 'charge' | 'burstPrep' | 'summon';
  timer?: number;
  chargeX?: number;
  chargeY?: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  color: string;
  life: number;
  dead: boolean;
  /** 剩余反弹次数（镜面回廊修饰） */
  bouncesLeft?: number;
  /** 玩家发射的投射物：命中敌人而非玩家 */
  fromPlayer?: boolean;
  /** 玩家投射物的穿透剩余次数 */
  pierce?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingText {
  x: number;
  y: number;
  str: string;
  color: string;
  life: number;
  maxLife: number;
  /** 字号倍率（暴击更大） */
  scale?: number;
  /** 是否弹跳出现 */
  pop?: boolean;
}

/** 命中冲击环 */
export interface Ring {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

export type PickupKind = 'coin' | 'heart';

export interface Pickup {
  kind: PickupKind;
  x: number;
  y: number;
  value: number;
  vy: number;
  vx?: number;
  bob: number;
  dead?: boolean;
}
