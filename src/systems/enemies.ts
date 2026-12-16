// 敌人：定义、生成、AI 行为

import { TILE, FULL_HEART } from '../core/constants';
import type { EnemyKind, BossKind } from '../core/constants';
import { rand, randInt, pick, dist as distance, clamp } from '../core/math';
import type { Dungeon } from '../world/dungeon';
import type { Room } from '../core/constants';
import { moveCircle } from '../world/collision';
import type { Enemy, Projectile } from '../entities/types';
import { AudioFX } from '../core/audio';

interface EnemyDef {
  hp: number;
  speed: number;
  r: number;
  /** 每次接触的伤害，单位为半颗心 */
  dmg: number;
  coin: number;
  color: string;
  minFloor: number;
}

// 伤害以“半颗心”为单位：小怪 1（半颗），Boss 2（一整颗）
export const ENEMY_DEFS: Record<Exclude<EnemyKind, 'boss'>, EnemyDef> = {
  slime: { hp: 18, speed: 26, r: 5, dmg: 1, coin: 2, color: '#5fd68a', minFloor: 1 },
  bat: { hp: 12, speed: 54, r: 4, dmg: 1, coin: 2, color: '#b48cff', minFloor: 2 },
  caster: { hp: 22, speed: 28, r: 5, dmg: 1, coin: 4, color: '#ff7bd5', minFloor: 3 },
  brute: { hp: 46, speed: 20, r: 7, dmg: 1, coin: 6, color: '#ff8a5c', minFloor: 4 },
  charger: { hp: 24, speed: 30, r: 5, dmg: 1, coin: 5, color: '#ffb84d', minFloor: 3 },
  splitter: { hp: 26, speed: 22, r: 6, dmg: 1, coin: 4, color: '#56e0c0', minFloor: 2 },
};

function randomPointInRoom(r: Room): { x: number; y: number } {
  return {
    x: rand(r.x + 1, r.x + r.w - 1) * TILE,
    y: rand(r.y + 1, r.y + r.h - 1) * TILE,
  };
}

export interface SpawnResult {
  enemies: Enemy[];
  boss: Enemy | null;
}

const BOSS_KINDS: BossKind[] = ['eye', 'warden', 'twin'];
const BOSS_NAMES: Record<BossKind, string> = { eye: '凝视之眼', warden: '深渊守卫', twin: '双子灾祸' };

export function bossName(kind: BossKind): string {
  return BOSS_NAMES[kind];
}

export function makeEnemy(kind: Exclude<EnemyKind, 'boss'>, x: number, y: number, hpMult: number, elite = false): Enemy {
  const def = ENEMY_DEFS[kind];
  const em = elite ? 2.2 : 1;
  return {
    kind, x, y, r: def.r * (elite ? 1.35 : 1), color: def.color,
    hp: def.hp * hpMult * em, maxHp: def.hp * hpMult * em, speed: def.speed * (elite ? 0.85 : 1),
    dmg: def.dmg, coin: def.coin * (elite ? 3 : 1),
    flash: 0, kx: 0, ky: 0, t: rand(0, 10), shootCd: rand(1, 2.4), dead: false, isBoss: false,
    elite, splitLeft: kind === 'splitter' ? 1 : 0,
  };
}

export function spawnEnemies(dungeon: Dungeon, floorNum: number, startRoom: Room, stairsRoom: Room): SpawnResult {
  const hpMult = 1 + (floorNum - 1) * 0.22;
  const pool = (Object.keys(ENEMY_DEFS) as Array<Exclude<EnemyKind, 'boss'>>).filter((k) => ENEMY_DEFS[k].minFloor <= floorNum);
  const enemies: Enemy[] = [];
  const eliteChance = clamp((floorNum - 3) * 0.03, 0, 0.18);

  for (const room of dungeon.rooms) {
    if (room === startRoom) continue;
    const isStairsRoom = room === stairsRoom;
    let count = clamp(Math.floor((room.w * room.h) / 20) + 1, 1, 4);
    if (dungeon.isBossFloor) count = Math.max(1, count - 2);
    if (isStairsRoom && dungeon.isBossFloor) count = 1;

    for (let i = 0; i < count; i++) {
      const p = randomPointInRoom(room);
      const kind = pick(pool);
      const elite = Math.random() < eliteChance;
      enemies.push(makeEnemy(kind, p.x, p.y, hpMult, elite));
    }
  }

  let boss: Enemy | null = null;
  if (dungeon.isBossFloor) {
    const bossKind = BOSS_KINDS[Math.floor((floorNum / 5 - 1) % BOSS_KINDS.length)] ?? 'warden';
    const bossHp = { eye: 110, warden: 130, twin: 150 }[bossKind] * hpMult;
    boss = {
      kind: 'boss', isBoss: true, bossKind, phase: 1,
      x: dungeon.stairs.x, y: dungeon.stairs.y - TILE * 2, r: 10, color: '#ff4d6d',
      hp: bossHp, maxHp: bossHp, speed: 24, dmg: FULL_HEART, coin: 25,
      flash: 0, kx: 0, ky: 0, t: 0, shootCd: 0, state: 'chase', timer: 1.6, chargeX: 0, chargeY: 0, dead: false,
    };
    enemies.push(boss);
    AudioFX.boss();
  }
  return { enemies, boss };
}

export interface EnemyUpdateContext {
  dungeon: Dungeon;
  player: { x: number; y: number };
  dt: number;
  projectiles: Projectile[];
  /** 本层是否“弹球迷宫”：敌人撞墙反弹 */
  bouncy?: boolean;
  /** 本层是否“狂暴”：攻击更快、血更少 */
  frenzy?: boolean;
  /** 本层是否“低重力”：移动更快 */
  lowgrav?: boolean;
  onContact: (e: Enemy) => void;
  onShoot: (x: number, y: number, nx: number, ny: number, speed: number, dmg: number, color: string) => void;
  /** 生成新的敌人（分裂、Boss 召唤） */
  onSpawn: (e: Enemy) => void;
}

export function updateEnemies(list: Enemy[], ctx: EnemyUpdateContext): Enemy[] {
  const { dungeon, player, dt } = ctx;
  const speedScale = ctx.lowgrav ? 1.3 : 1;
  // 循环中生成的敌人（分裂、Boss 召唤）先放缓冲，最后再并入，避免被 filter 覆盖丢失
  const spawned: Enemy[] = [];
  const spawnCtx: EnemyUpdateContext = { ...ctx, onSpawn: (e) => spawned.push(e) };
  for (const e of list) {
    if (e.dead) continue;
    e.flash = Math.max(0, e.flash - dt);
    e.t += dt;

    if (Math.abs(e.kx) > 1 || Math.abs(e.ky) > 1) {
      const kr = moveCircle(dungeon, e, e.kx * dt, e.ky * dt);
      if (ctx.bouncy) {
        if (kr.hitX) e.kx = -e.kx;
        if (kr.hitY) e.ky = -e.ky;
      }
      e.kx *= 0.86;
      e.ky *= 0.86;
    }

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;

    const move = (vx: number, vy: number): void => {
      const mr = moveCircle(dungeon, e, vx * dt * speedScale, vy * dt * speedScale);
      if (ctx.bouncy) {
        // 撞墙就反弹：把该轴速度反向成击退速度
        if (mr.hitX) e.kx = -Math.sign(vx || 1) * Math.max(Math.abs(vx), 60);
        if (mr.hitY) e.ky = -Math.sign(vy || 1) * Math.max(Math.abs(vy), 60);
      }
    };

    if (e.isBoss) {
      updateBoss(e, spawnCtx, nx, ny);
    } else if (e.kind === 'caster') {
      e.shootCd -= dt * (ctx.frenzy ? 1.5 : 1);
      let vx = 0;
      let vy = 0;
      if (d < 105) { vx = -nx * e.speed; vy = -ny * e.speed; }
      else if (d > 150) { vx = nx * e.speed; vy = ny * e.speed; }
      else { vx = -ny * 0.6 * e.speed; vy = nx * 0.6 * e.speed; }
      move(vx, vy);
      if (e.shootCd <= 0 && d < 190) {
        e.shootCd = rand(1.9, 2.6);
        ctx.onShoot(e.x, e.y, nx, ny, 62, e.dmg, e.color);
      }
    } else if (e.kind === 'bat') {
      const wob = Math.sin(e.t * 7) * 0.8;
      const ax = nx * Math.cos(wob) - ny * Math.sin(wob);
      const ay = nx * Math.sin(wob) + ny * Math.cos(wob);
      move(ax * e.speed, ay * e.speed);
    } else if (e.kind === 'charger') {
      updateCharger(e, ctx, nx, ny, d);
    } else {
      move(nx * e.speed, ny * e.speed);
    }

    if (distance(player.x, player.y, e.x, e.y) < e.r + 4.5) ctx.onContact(e);
  }
  // 保留存活的原敌人，并并入本轮新生成的敌人
  return [...list.filter((e) => !e.dead), ...spawned];
}

/** 冲锋者：靠近后短暂蓄力（预警），然后直线冲刺 */
function updateCharger(e: Enemy, ctx: EnemyUpdateContext, nx: number, ny: number, d: number): void {
  const { dungeon, dt } = ctx;
  e.timer = (e.timer ?? rand(1, 2)) - dt;
  if (e.state === 'charge') {
    moveCircle(dungeon, e, (e.chargeX ?? 0) * 180 * dt, (e.chargeY ?? 0) * 180 * dt);
    if ((e.timer ?? 0) <= 0) { e.state = 'chase'; e.timer = rand(1.2, 2); }
  } else if (e.state === 'telegraph') {
    if ((e.timer ?? 0) <= 0) { e.state = 'charge'; e.chargeX = nx; e.chargeY = ny; e.timer = 0.3; }
  } else {
    moveCircle(dungeon, e, nx * e.speed * dt, ny * e.speed * dt);
    if ((e.timer ?? 0) <= 0 && d < 90) { e.state = 'telegraph'; e.timer = 0.4; }
  }
}

function updateBoss(e: Enemy, ctx: EnemyUpdateContext, nx: number, ny: number): void {
  const { dungeon, dt } = ctx;
  e.timer = (e.timer ?? 0) - dt;

  // 阶段切换：血量低于一半进入第二阶段，更快更凶
  const hpRatio = e.hp / e.maxHp;
  if ((e.phase ?? 1) === 1 && hpRatio < 0.5) {
    e.phase = 2;
    e.speed *= 1.35;
    AudioFX.boss();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.onShoot(e.x, e.y, Math.cos(a), Math.sin(a), 60, Math.round(e.dmg * 0.5), '#ff7bd5');
    }
  }
  const phase = e.phase ?? 1;

  if (e.state === 'chase') {
    moveCircle(dungeon, e, nx * e.speed * dt, ny * e.speed * dt);
    if ((e.timer ?? 0) <= 0) {
      const roll = Math.random();
      if (e.bossKind === 'twin' && roll < 0.4) { e.state = 'summon'; e.timer = 0.6; }
      else if (roll < 0.55) { e.state = 'burstPrep'; e.timer = 0.7; }
      else { e.state = 'telegraph'; e.timer = 0.6; }
    }
  } else if (e.state === 'telegraph') {
    if ((e.timer ?? 0) <= 0) {
      e.state = 'charge';
      e.chargeX = nx;
      e.chargeY = ny;
      e.timer = 0.42;
      AudioFX.dash();
    }
  } else if (e.state === 'charge') {
    moveCircle(dungeon, e, (e.chargeX ?? 0) * 170 * dt, (e.chargeY ?? 0) * 170 * dt);
    if ((e.timer ?? 0) <= 0) { e.state = 'chase'; e.timer = rand(1.2, 2.0); }
  } else if (e.state === 'summon') {
    if ((e.timer ?? 0) <= 0) {
      for (let i = 0; i < (phase === 2 ? 3 : 2); i++) {
        const a = Math.random() * Math.PI * 2;
        ctx.onSpawn(makeEnemy('bat', e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 20, 1 + e.t * 0.05, false));
      }
      e.state = 'chase';
      e.timer = rand(1.3, 2.2);
    }
  } else if (e.state === 'burstPrep') {
    if ((e.timer ?? 0) <= 0) {
      const n = phase === 2 ? 16 : 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + e.t;
        ctx.onShoot(e.x, e.y, Math.cos(a), Math.sin(a), 52, Math.round(e.dmg * 0.6), '#ff7bd5');
      }
      AudioFX.hit();
      e.state = 'chase';
      e.timer = rand(1.3, 2.2);
    }
  }
}

export { randInt };

