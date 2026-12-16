// 临时特效：粒子、飘字、震屏、顿帧、冲击环

import type { Particle, FloatingText, Ring } from '../entities/types';

export interface Effects {
  particles: Particle[];
  texts: FloatingText[];
  rings: Ring[];
  shakeT: number;
  shakeMag: number;
  /** 顿帧剩余时间（秒）：命中时短暂冻结，增强打击感 */
  hitstop: number;
}

export function createEffects(): Effects {
  return { particles: [], texts: [], rings: [], shakeT: 0, shakeMag: 0, hitstop: 0 };
}

export function shake(fx: Effects, t: number, mag: number): void {
  fx.shakeT = Math.max(fx.shakeT, t);
  fx.shakeMag = Math.max(fx.shakeMag, mag);
}

/** 触发顿帧（取最大值，避免叠加过长） */
export function hitstop(fx: Effects, seconds: number): void {
  fx.hitstop = Math.max(fx.hitstop, seconds);
}

/** 定向粒子爆发：沿给定方向喷出，更有打击的“方向感” */
export function spawnBurst(fx: Effects, x: number, y: number, color: string, count: number, dirAngle: number, spread = Math.PI * 0.7, speed = 120): void {
  for (let i = 0; i < count; i++) {
    const a = dirAngle + (Math.random() - 0.5) * spread;
    const sp = speed * (0.4 + Math.random() * 0.8);
    fx.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.18 + Math.random() * 0.32,
      maxLife: 0.5,
      color,
      size: 1 + Math.floor(Math.random() * 2),
    });
  }
}

export function spawnParticles(fx: Effects, x: number, y: number, color: string, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 20 + Math.random() * 70;
    fx.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.2 + Math.random() * 0.3,
      maxLife: 0.5,
      color,
      size: 1 + Math.floor(Math.random() * 2),
    });
  }
}

/** 冲击环：命中瞬间扩散的一圈光 */
export function spawnRing(fx: Effects, x: number, y: number, color: string, maxR: number): void {
  fx.rings.push({ x, y, r: 2, maxR, color, life: 0.28, maxLife: 0.28 });
}

export interface TextOptions {
  /** 飘字大小倍率（暴击更大） */
  scale?: number;
  /** 弹跳出现 */
  pop?: boolean;
}

export function addText(fx: Effects, x: number, y: number, str: string, color: string, opts: TextOptions = {}): void {
  fx.texts.push({
    x, y, str, color,
    life: 0.8, maxLife: 0.8,
    scale: opts.scale ?? 1,
    pop: opts.pop ?? false,
  });
}

export function updateEffects(fx: Effects, dt: number): void {
  for (const pt of fx.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.9;
    pt.vy *= 0.9;
    pt.life -= dt;
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);

  for (const r of fx.rings) {
    r.life -= dt;
    const t = 1 - r.life / r.maxLife;
    r.r = 2 + (r.maxR - 2) * t;
  }
  fx.rings = fx.rings.filter((r) => r.life > 0);

  for (const t of fx.texts) {
    t.y -= 18 * dt;
    t.life -= dt;
  }
  fx.texts = fx.texts.filter((t) => t.life > 0);

  fx.shakeT = Math.max(0, fx.shakeT - dt);
  if (fx.shakeT <= 0) fx.shakeMag = 0;
  fx.hitstop = Math.max(0, fx.hitstop - dt);
}
