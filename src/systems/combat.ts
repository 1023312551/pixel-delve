// 战斗：玩家攻击、命中/击杀、受伤、弹幕、拾取

import { FULL_HEART } from '../core/constants';
import { rand, angleDiff, dist as distance } from '../core/math';
import type { Dungeon } from '../world/dungeon';
import { moveBox, collidesBox, unstickBox, isWall as wallAt } from '../world/collision';
import type { Player } from '../entities/player';
import { WEAPON_BY_ID } from '../entities/player';
import type { Enemy, Projectile, Pickup } from '../entities/types';
import { AudioFX } from '../core/audio';
import type { Effects } from './effects';
import { spawnParticles, spawnBurst, spawnRing, addText, shake, hitstop } from './effects';

export interface CombatContext {
  dungeon: Dungeon;
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  pickups: Pickup[];
  fx: Effects;
  hitFlash: { value: number };
  lastHitSource: { x: number; y: number } | null;
  /** 本层“弹球迷宫”：金币等物件撞墙反弹 */
  bouncy?: boolean;
  /** 本层“易碎”：玩家受到双倍伤害 */
  brittle?: boolean;
  /** 本层“贪婪”：红心掉落更多 */
  greed?: boolean;
  onDeath: () => void;
  onKillBoss: () => void;
  /** 生成新的敌人（分裂史莱姆） */
  onSpawn: (e: Enemy) => void;
}

/** 玩家攻击：扇形范围内的敌人与敌方弹幕 */
export function playerAttack(ctx: CombatContext): void {
  const p = ctx.player;
  if (p.attackCd > 0 || p.dashTimer > 0) return;
  p.attackCd = 1 / p.stats.attackSpeed;
  p.attackTimer = 0.16;
  p.swingAngle = p.angle;
  AudioFX.swing();

  const wp = WEAPON_BY_ID[p.weaponId];
  if (wp?.ranged) {
    // 远程武器：发射投射物
    const dmg = p.stats.damage * rand(0.95, 1.05);
    const speed = wp.projSpeed ?? 160;
    ctx.projectiles.push({
      x: p.x + Math.cos(p.angle) * 6,
      y: p.y + Math.sin(p.angle) * 6,
      vx: Math.cos(p.angle) * speed,
      vy: Math.sin(p.angle) * speed,
      r: wp.id === 'bow' ? 2 : 3.5,
      dmg,
      color: wp.projColor ?? '#ffffff',
      life: 2.2,
      dead: false,
      fromPlayer: true,
      pierce: wp.id === 'bow' ? 1 : 0,
    });
    AudioFX.tone(wp.id === 'bow' ? 720 : 420, 0.08, 'triangle', 0.03, wp.id === 'bow' ? 200 : -120);
    return;
  }

  // 近战：使用武器定义的扇形宽度
  swingArc(ctx, p.angle, p.stats.arc);
  // 回响箭袋：向两侧额外射出剑气
  for (let i = 1; i <= p.stats.extraShots; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const off = side * (Math.PI / 2) * Math.ceil(i / 2);
    swingArc(ctx, p.angle + off, 0.6);
  }

  // 攻击可以斩落敌人的弹幕
  for (const pr of ctx.projectiles) {
    if (pr.dead) continue;
    const d = distance(p.x, p.y, pr.x, pr.y);
    if (d > p.stats.range + 4) continue;
    const a = Math.atan2(pr.y - p.y, pr.x - p.x);
    if (Math.abs(angleDiff(a, p.angle)) > 1.2) continue;
    pr.dead = true;
    spawnParticles(ctx.fx, pr.x, pr.y, pr.color, 3);
  }
}

function swingArc(ctx: CombatContext, angle: number, halfWidth: number): void {
  const p = ctx.player;
  for (const e of ctx.enemies) {
    if (e.dead) continue;
    const d = distance(p.x, p.y, e.x, e.y);
    if (d > p.stats.range + e.r) continue;
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    if (Math.abs(angleDiff(a, angle)) > halfWidth) continue;
    const crit = Math.random() < p.stats.crit;
    const dmg = p.stats.damage * (crit ? p.stats.critMult : 1) * rand(0.9, 1.1);
    hitEnemy(ctx, e, dmg, crit);
    if (p.stats.lifesteal > 0) p.hp = Math.min(p.maxHp, p.hp + p.stats.lifesteal);
  }
}

function hitEnemy(ctx: CombatContext, e: Enemy, dmg: number, crit: boolean): void {
  const p = ctx.player;
  e.hp -= dmg;
  e.flash = crit ? 0.16 : 0.1;
  const a = Math.atan2(e.y - p.y, e.x - p.x);
  const kb = e.isBoss ? 10 : p.stats.knockback;
  e.kx += Math.cos(a) * kb;
  e.ky += Math.sin(a) * kb;

  // 打击感：顿帧 + 定向粒子 + 冲击环 + 数字弹跳
  hitstop(ctx.fx, crit ? 0.075 : 0.04);
  shake(ctx.fx, crit ? 0.12 : 0.06, crit ? 2.4 : 1.2);
  spawnBurst(ctx.fx, e.x, e.y, crit ? '#ffe28a' : e.color, crit ? 12 : 6, a, Math.PI * 0.8, crit ? 170 : 110);
  spawnRing(ctx.fx, e.x, e.y, crit ? '#f2c14e' : '#ffffff', crit ? 14 : 8);
  addText(ctx.fx, e.x + rand(-3, 3), e.y - e.r - 4,
    (crit ? '✦' : '') + Math.round(dmg),
    crit ? '#ffe28a' : '#ffffff',
    { scale: crit ? 1.6 : 1, pop: true });

  if (crit) AudioFX.crit(); else AudioFX.hit();
  if (e.hp <= 0) killEnemy(ctx, e);
}

function killEnemy(ctx: CombatContext, e: Enemy): void {
  if (e.dead) return;
  e.dead = true;
  // 死亡碎裂：大量定向碎片 + 冲击环 + 顿帧
  spawnBurst(ctx.fx, e.x, e.y, e.color, e.isBoss ? 46 : 16, 0, Math.PI * 2, e.isBoss ? 200 : 150);
  spawnRing(ctx.fx, e.x, e.y, e.isBoss ? '#ff8fa6' : e.color, e.isBoss ? 40 : 12);
  AudioFX.kill();
  shake(ctx.fx, e.isBoss ? 0.5 : 0.1, e.isBoss ? 5 : 1.8);
  hitstop(ctx.fx, e.isBoss ? 0.2 : 0.05);

  const p = ctx.player;
  const hasRelic = (id: string): boolean => (p.relics ?? []).includes(id);

  // 分裂史莱姆：死后分裂出两只小史莱姆
  if (e.kind === 'splitter' && (e.splitLeft ?? 0) > 0 && !e.elite) {
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2;
      ctx.onSpawn({
        ...e, dead: false, hp: e.maxHp * 0.45, maxHp: e.maxHp * 0.45,
        x: e.x + Math.cos(a) * 6, y: e.y + Math.sin(a) * 6,
        r: e.r * 0.7, splitLeft: 0, flash: 0, kx: 0, ky: 0,
      });
    }
  }

  // 血石：击杀回血
  if (hasRelic('bloodstone')) p.hp = Math.min(p.maxHp, p.hp + 1);

  const coinBonus = hasRelic('luckycoin') ? 1 : 0;
  const coins = e.isBoss ? e.coin : Math.max(1, Math.round(e.coin * rand(0.7, 1.3))) + coinBonus;
  for (let i = 0; i < (e.isBoss ? 8 : 1); i++) {
    ctx.pickups.push({
      kind: 'coin', x: e.x + rand(-6, 6), y: e.y + rand(-6, 6),
      value: e.isBoss ? Math.ceil(coins / 8) : coins, vy: rand(-30, -10), bob: rand(0, 6),
    });
  }
  const heartChance = hasRelic('luckycoin') ? 0.28 : ctx.greed ? 0.4 : 0.14;
  if (e.isBoss || Math.random() < heartChance) {
    ctx.pickups.push({ kind: 'heart', x: e.x, y: e.y, value: e.isBoss ? FULL_HEART : 1, vy: -28, bob: 0 });
  }
  if (e.isBoss) ctx.onKillBoss();
}

/** 玩家受伤；dmg 单位为半颗心 */
export function hurtPlayer(ctx: CombatContext, dmg: number): void {
  const p = ctx.player;
  if (p.invuln > 0 || p.dashTimer > 0) return;
  // 易碎：受到双倍伤害
  if (ctx.brittle) dmg *= 2;
  const heartLoss = dmg / 2;
  p.hp -= dmg;
  p.invuln = 0.75 + p.stats.invulnBonus;
  // 受击反馈：强震屏 + 顿帧 + 红闪 + 击退
  shake(ctx.fx, 0.4, dmg >= 2 ? 5.5 : 4);
  hitstop(ctx.fx, dmg >= 2 ? 0.09 : 0.05);
  ctx.hitFlash.value = Math.max(ctx.hitFlash.value, dmg >= 2 ? 0.4 : 0.26);
  const src = ctx.lastHitSource;
  const away = Math.atan2(p.y - (src?.y ?? p.y), p.x - (src?.x ?? p.x));
  if (src) moveBox(ctx.dungeon, p, Math.cos(away) * 7, Math.sin(away) * 7);
  if (collidesBox(ctx.dungeon, p)) unstickBox(ctx.dungeon, p);
  AudioFX.hurt();
  spawnBurst(ctx.fx, p.x, p.y, '#ff6b6b', 14, away + Math.PI, Math.PI * 0.9, 130);
  spawnRing(ctx.fx, p.x, p.y, '#ff4d6d', 16);
  addText(ctx.fx, p.x, p.y - 12, heartLoss >= 1 ? '♥ -1' : '♥ -½', '#ff8a8a', { scale: 1.4, pop: true });
  if (p.stats.thorns > 0) {
    for (const e of ctx.enemies) {
      if (!e.dead && distance(p.x, p.y, e.x, e.y) < 18) hitEnemy(ctx, e, p.stats.thorns, false);
    }
  }
  if (p.hp <= 0) { p.hp = 0; ctx.onDeath(); }
}

export function updateProjectiles(ctx: CombatContext, dt: number): void {
  for (const pr of ctx.projectiles) {
    if (pr.dead) continue;
    const nx = pr.x + pr.vx * dt;
    const ny = pr.y + pr.vy * dt;
    pr.life -= dt;

    // 镜面回廊：撞墙反弹一次
    if (wallAt(ctx.dungeon, nx, ny) && (pr.bouncesLeft ?? 0) > 0) {
      pr.bouncesLeft = (pr.bouncesLeft ?? 0) - 1;
      if (wallAt(ctx.dungeon, nx, pr.y)) pr.vx = -pr.vx;
      if (wallAt(ctx.dungeon, pr.x, ny)) pr.vy = -pr.vy;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
    } else {
      pr.x = nx;
      pr.y = ny;
    }

    if (pr.life <= 0 || wallAt(ctx.dungeon, pr.x, pr.y)) { pr.dead = true; continue; }

    if (pr.fromPlayer) {
      // 玩家投射物：命中敌人
      for (const e of ctx.enemies) {
        if (e.dead) continue;
        if (distance(pr.x, pr.y, e.x, e.y) < pr.r + e.r) {
          const crit = Math.random() < ctx.player.stats.crit;
          hitEnemy(ctx, e, pr.dmg * (crit ? ctx.player.stats.critMult : 1), crit);
          spawnParticles(ctx.fx, pr.x, pr.y, pr.color, 4);
          if ((pr.pierce ?? 0) > 0) pr.pierce = (pr.pierce ?? 0) - 1;
          else pr.dead = true;
          break;
        }
      }
      continue;
    }

    if (distance(pr.x, pr.y, ctx.player.x, ctx.player.y) < pr.r + 4) {
      pr.dead = true;
      ctx.lastHitSource = { x: pr.x, y: pr.y };
      hurtPlayer(ctx, pr.dmg);
      spawnParticles(ctx.fx, pr.x, pr.y, pr.color, 4);
    }
  }
  ctx.projectiles.splice(0, ctx.projectiles.length, ...ctx.projectiles.filter((p) => !p.dead));
}

export function updatePickups(ctx: CombatContext, dt: number): void {
  const p = ctx.player;
  const bouncy = ctx.bouncy;
  for (const it of ctx.pickups) {
    if (it.dead) continue;
    const d = distance(it.x, it.y, p.x, p.y);
    if (it.kind === 'coin' && d < p.stats.magnet) {
      const a = Math.atan2(p.y - it.y, p.x - it.x);
      const pull = 220 * dt;
      it.x += Math.cos(a) * pull;
      it.y += Math.sin(a) * pull;
    } else if (bouncy) {
      // 弹球迷宫：金币带惯性到处乱弹
      it.vx = it.vx ?? (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 30);
      it.vy = it.vy || (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 30);
      const nxp = it.x + it.vx * dt;
      const nyp = it.y + it.vy * dt;
      if (wallAt(ctx.dungeon, nxp, it.y)) it.vx = -(it.vx ?? 0);
      else it.x = nxp;
      if (wallAt(ctx.dungeon, it.x, nyp)) it.vy = -(it.vy ?? 0);
      else it.y = nyp;
    }
    it.bob += dt * 4;
    if (d < 8) {
      it.dead = true;
      if (it.kind === 'coin') {
        p.coins += it.value;
        AudioFX.coin();
        addText(ctx.fx, it.x, it.y - 6, '+' + it.value, '#f2c14e');
      } else {
        p.hp = Math.min(p.maxHp, p.hp + it.value);
        AudioFX.heart();
        addText(ctx.fx, it.x, it.y - 6, it.value >= 2 ? '♥+1' : '♥+½', '#ff8a8a');
      }
    }
  }
  ctx.pickups.splice(0, ctx.pickups.length, ...ctx.pickups.filter((p) => !p.dead));
}
