// 世界渲染：地牢瓦片、场景物件、特效、动态光照

import { VIEW_W, VIEW_H, TILE, MAP_W, MAP_H } from '../core/constants';
import { hash2, clamp } from '../core/math';
import type { Dungeon } from '../world/dungeon';
import type { Camera } from '../world/camera';
import type { Enemy, Projectile, Particle, FloatingText, Pickup, Ring } from '../entities/types';
import type { Player } from '../entities/player';
import { rect, ellipse, softLight } from './canvas';
import { drawEnemies, drawPlayer } from './sprites';

function tileAt(map: Uint8Array, tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return 0;
  return map[ty * MAP_W + tx];
}

function drawTiles(ctx: CanvasRenderingContext2D, dungeon: Dungeon, cam: Camera): void {
  const x0 = Math.floor(cam.x / TILE);
  const y0 = Math.floor(cam.y / TILE);
  const x1 = Math.ceil((cam.x + VIEW_W) / TILE);
  const y1 = Math.ceil((cam.y + VIEW_H) / TILE);

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = tileAt(dungeon.map, tx, ty);
      const px = tx * TILE;
      const py = ty * TILE;
      const h = hash2(tx, ty);
      if (t === 1) {
        rect(ctx, px, py, TILE, TILE, h < 0.5 ? '#1c1730' : '#201a37');
        if (h > 0.82) {
          rect(ctx, px + 3, py + 4, 3, 2, '#2a2244');
          rect(ctx, px + 4, py + 3, 1, 4, '#2a2244');
        } else if (h < 0.12) {
          rect(ctx, px + 6, py + 5, 2, 1, '#151127');
        }
        rect(ctx, px, py, TILE, 1, '#151127');
        rect(ctx, px, py, 1, TILE, '#151127');
      } else {
        const openBelow = tileAt(dungeon.map, tx, ty + 1) === 1;
        const openSide = tileAt(dungeon.map, tx + 1, ty) === 1 || tileAt(dungeon.map, tx - 1, ty) === 1;
        rect(ctx, px, py, TILE, TILE, '#0a0814');
        const brick = h < 0.5 ? '#26203f' : '#2c2549';
        rect(ctx, px + 1, py + 1, TILE - 2, TILE - 2, brick);
        rect(ctx, px + 1, py + 1, TILE - 2, 2, '#3b3360');
        rect(ctx, px + 5, py + 1, 1, TILE - 2, '#171327');
        rect(ctx, px + 1, py + 6, TILE - 2, 1, '#171327');
        rect(ctx, px + 1, py + TILE - 3, TILE - 2, 2, '#0a0814');
        if (openBelow) {
          rect(ctx, px, py + TILE - 3, TILE, 2, '#453b6e');
          rect(ctx, px, py + TILE - 4, TILE, 1, '#5a4f88');
          ctx.globalAlpha = 0.35;
          rect(ctx, px, py + TILE - 1, TILE, 1, '#000');
          ctx.globalAlpha = 1;
        }
        if (openSide) {
          rect(ctx, px + (tileAt(dungeon.map, tx + 1, ty) === 1 ? TILE - 2 : 0), py + 1, 2, TILE - 2, '#3b3360');
        }
      }
    }
  }
}

function drawStairs(ctx: CanvasRenderingContext2D, dungeon: Dungeon, locked: boolean, time: number): void {
  const s = dungeon.stairs;
  const pulse = 0.5 + 0.5 * Math.sin(time * 4);
  const c = locked ? '#ff4d6d' : '#6fe3b4';

  ctx.globalAlpha = 0.2 + pulse * 0.25;
  ellipse(ctx, s.x, s.y + 2, 12, 5, c);
  ctx.globalAlpha = 1;

  for (let i = 0; i < 3; i++) {
    const w = 14 - i * 3;
    const y = s.y + 4 - i * 3;
    rect(ctx, s.x - w / 2, y, w, 3, '#12101f');
    rect(ctx, s.x - w / 2, y, w, 1, i === 2 ? c : '#4a4177');
  }
  rect(ctx, s.x - 7, s.y - 1, 14, 1, '#2a2444');
  rect(ctx, s.x - 1, s.y - 6, 2, 4, c);
  ctx.globalAlpha = 0.5 + pulse * 0.5;
  rect(ctx, s.x - 1, s.y - 7, 2, 1, '#ffffff');
  ctx.globalAlpha = 1;
}

function drawAltar(ctx: CanvasRenderingContext2D, dungeon: Dungeon, time: number): void {
  const a = dungeon.altar;
  if (!a) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  rect(ctx, a.x - 6, a.y + 1, 12, 5, '#171226');
  rect(ctx, a.x - 6, a.y + 1, 12, 1, '#3a2f5c');
  rect(ctx, a.x - 4, a.y - 3, 8, 5, '#2e2450');
  rect(ctx, a.x - 4, a.y - 3, 8, 1, '#4a3a78');
  const cy = a.y - 7 + Math.sin(time * 2) * 1.5;
  ctx.globalAlpha = 0.25 + pulse * 0.35;
  ellipse(ctx, a.x, cy, 6, 6, '#b48cff');
  ctx.globalAlpha = 1;
  rect(ctx, a.x - 1, cy - 3, 2, 6, '#d8c6ff');
  rect(ctx, a.x - 2, cy - 1, 4, 3, '#b48cff');
  rect(ctx, a.x - 1, cy - 2, 1, 3, '#ffffff');
}

function drawEvent(ctx: CanvasRenderingContext2D, dungeon: Dungeon, player: Player, time: number): void {
  const ev = dungeon.event;
  if (!ev || ev.used) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  const color = ev.kind === 'treasure' ? '#f2c14e' : ev.kind === 'shrine' ? '#6fe3b4' : '#ff6b9d';
  // 光晕
  ctx.globalAlpha = 0.18 + pulse * 0.2;
  ellipse(ctx, ev.x, ev.y, 11, 11, color);
  ctx.globalAlpha = 1;
  if (ev.kind === 'treasure') {
    // 宝箱
    rect(ctx, ev.x - 6, ev.y - 3, 12, 8, '#3a2a14');
    rect(ctx, ev.x - 5, ev.y - 2, 10, 6, '#8a6420');
    rect(ctx, ev.x - 5, ev.y - 2, 10, 2, '#c99a2e');
    rect(ctx, ev.x - 1, ev.y, 2, 4, '#f2c14e');
    rect(ctx, ev.x - 1, ev.y - 4, 2, 1, '#fff2c0');
  } else if (ev.kind === 'shrine') {
    // 祝福神龛
    rect(ctx, ev.x - 4, ev.y, 8, 6, '#2e2450');
    rect(ctx, ev.x - 4, ev.y, 8, 1, '#4a3a78');
    rect(ctx, ev.x - 1, ev.y - 6, 2, 7, '#d8c6ff');
    rect(ctx, ev.x - 2, ev.y - 4, 4, 2, color);
  } else {
    // 诅咒神龛：头骨
    rect(ctx, ev.x - 4, ev.y - 4, 8, 7, '#e8e0f0');
    rect(ctx, ev.x - 3, ev.y + 3, 6, 2, '#e8e0f0');
    rect(ctx, ev.x - 2, ev.y - 2, 2, 3, '#1a0a20');
    rect(ctx, ev.x + 1, ev.y - 2, 2, 3, '#1a0a20');
    rect(ctx, ev.x - 2, ev.y - 1, 2, 1, color);
    rect(ctx, ev.x + 1, ev.y - 1, 2, 1, color);
  }
  if (Math.hypot(ev.x - player.x, ev.y - player.y) < 24) {
    ctx.fillStyle = color;
    ctx.font = 'bold 7px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ev.kind === 'treasure' ? '按 E 开启' : ev.kind === 'shrine' ? '按 E 祝福' : '按 E 献祭', ev.x, ev.y - 14);
    ctx.textAlign = 'left';
  }
}


function drawPickups(ctx: CanvasRenderingContext2D, pickups: Pickup[]): void {
  for (const it of pickups) {
    const bob = Math.sin(it.bob) * 1.5;
    if (it.kind === 'coin') {
      ctx.globalAlpha = 0.3;
      ellipse(ctx, it.x, it.y + bob, 4, 4, '#f2c14e');
      ctx.globalAlpha = 1;
      ellipse(ctx, it.x, it.y + bob, 2.5, 2.5, '#c99a2e');
      ellipse(ctx, it.x, it.y + bob, 1.8, 1.8, '#f2c14e');
      rect(ctx, it.x - 1, it.y - 1 + bob, 1, 1, '#fff6d0');
    } else {
      ctx.globalAlpha = 0.3;
      ellipse(ctx, it.x, it.y + bob, 5, 5, '#ff4d6d');
      ctx.globalAlpha = 1;
      rect(ctx, it.x - 3, it.y - 2 + bob, 2, 2, '#ff4d6d');
      rect(ctx, it.x + 1, it.y - 2 + bob, 2, 2, '#ff4d6d');
      rect(ctx, it.x - 2, it.y + bob, 4, 2, '#ff4d6d');
      rect(ctx, it.x - 1, it.y + 2 + bob, 2, 1, '#ff4d6d');
      rect(ctx, it.x - 1, it.y - 2 + bob, 1, 1, '#ffd0d8');
    }
  }
}

function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]): void {
  for (const pr of projectiles) {
    ctx.globalAlpha = 0.25;
    ellipse(ctx, pr.x, pr.y, pr.r + 3, pr.r + 3, pr.color);
    ctx.globalAlpha = 0.5;
    ellipse(ctx, pr.x, pr.y, pr.r + 1, pr.r + 1, pr.color);
    ctx.globalAlpha = 1;
    ellipse(ctx, pr.x, pr.y, pr.r, pr.r, pr.color);
    ellipse(ctx, pr.x, pr.y, pr.r * 0.55, pr.r * 0.55, '#ffffff');
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const pt of particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ellipse(ctx, pt.x, pt.y, pt.size * 1.6, pt.size * 1.6, pt.color);
    rect(ctx, pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size, '#ffffff');
  }
  ctx.globalAlpha = 1;
}

function drawTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  ctx.textAlign = 'center';
  for (const t of texts) {
    const age = 1 - t.life / t.maxLife;
    // 弹跳出现：先放大再回落
    let sc = t.scale ?? 1;
    if (t.pop && age < 0.25) sc *= 1 + (0.25 - age) * 1.6;
    const size = Math.max(6, Math.round(7 * sc));
    ctx.font = `bold ${size}px "Courier New", monospace`;
    ctx.globalAlpha = clamp(t.life / t.maxLife, 0, 1);
    ctx.fillStyle = '#000';
    ctx.fillText(t.str, Math.round(t.x) + 1, Math.round(t.y) + 1);
    ctx.fillStyle = t.color;
    ctx.fillText(t.str, Math.round(t.x), Math.round(t.y));
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawRings(ctx: CanvasRenderingContext2D, rings: Ring[]): void {
  for (const r of rings) {
    const t = 1 - r.life / r.maxLife;
    ctx.globalAlpha = (1 - t) * 0.8;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = Math.max(0.6, 2.4 * (1 - t));
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx: CanvasRenderingContext2D, dungeon: Dungeon, cam: Camera, player: Player, boss: Enemy | null, time: number): void {
  const px = player.x - cam.x;
  const py = player.y - cam.y;
  const fog = dungeon.modifier?.id === 'fog';
  const lightScale = fog ? 0.6 : 1;

  softLight(ctx, px, py, 90 * lightScale, 'rgba(120,110,255,0.55)', 0.3);
  softLight(ctx, px, py, 34 * lightScale, 'rgba(255,220,180,0.6)', 0.12);

  const s = dungeon.stairs;
  const locked = dungeon.isBossFloor && boss && boss.hp > 0;
  softLight(ctx, s.x - cam.x, s.y - cam.y, 46, locked ? 'rgba(255,70,110,0.8)' : 'rgba(110,227,180,0.8)', 0.3);

  if (dungeon.altar) {
    const a = dungeon.altar;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    softLight(ctx, a.x - cam.x, a.y - cam.y, 50, 'rgba(180,140,255,0.9)', 0.25 + pulse * 0.15);
  }

  if (boss && boss.hp > 0) {
    softLight(ctx, boss.x - cam.x, boss.y - cam.y, 70, 'rgba(255,60,90,0.9)', 0.3 + 0.1 * Math.sin(time * 4));
  }

  // 迷雾：压缩可见范围，边缘更暗
  const innerR = fog ? VIEW_H * 0.12 : VIEW_H * 0.28;
  const outerR = fog ? VIEW_W * 0.34 : VIEW_W * 0.62;
  const vg = ctx.createRadialGradient(px, py, innerR, px, py, outerR);
  vg.addColorStop(0, 'rgba(3,2,8,0)');
  vg.addColorStop(0.55, fog ? 'rgba(3,2,8,0.55)' : 'rgba(3,2,8,0.35)');
  vg.addColorStop(1, fog ? 'rgba(3,2,8,0.95)' : 'rgba(3,2,8,0.82)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export interface RenderInput {
  dungeon: Dungeon;
  cam: Camera;
  player: Player;
  boss: Enemy | null;
  enemies: Enemy[];
  projectiles: Projectile[];
  pickups: Pickup[];
  particles: Particle[];
  texts: FloatingText[];
  rings: Ring[];
  time: number;
  shakeT: number;
  shakeMag: number;
  hitFlash: number;
  scale: number;
  viewW: number;
  viewH: number;
  rand: (a: number, b: number) => number;
}

export function render(ctx: CanvasRenderingContext2D, input: RenderInput): void {
  const { dungeon, cam, player, boss, time } = input;
  ctx.setTransform(input.scale, 0, 0, input.scale, 0, 0);
  ctx.fillStyle = '#05040a';
  ctx.fillRect(0, 0, input.viewW, input.viewH);

  const sx = input.shakeT > 0 ? input.rand(-input.shakeMag, input.shakeMag) : 0;
  const sy = input.shakeT > 0 ? input.rand(-input.shakeMag, input.shakeMag) : 0;

  ctx.save();
  ctx.translate(-Math.round(cam.x) + Math.round(sx), -Math.round(cam.y) + Math.round(sy));
  drawTiles(ctx, dungeon, cam);
  drawStairs(ctx, dungeon, Boolean(dungeon.isBossFloor && boss && boss.hp > 0), time);
  drawAltar(ctx, dungeon, time);
  drawEvent(ctx, dungeon, player, time);
  drawPickups(ctx, input.pickups);
  drawEnemies(ctx, input.enemies, time);
  drawProjectiles(ctx, input.projectiles);
  drawPlayer(ctx, player, time);
  drawParticles(ctx, input.particles);
  drawRings(ctx, input.rings);
  drawTexts(ctx, input.texts);
  ctx.restore();

  drawLighting(ctx, dungeon, cam, player, boss, time);

  if (input.hitFlash > 0) {
    ctx.globalAlpha = clamp(input.hitFlash * 1.8, 0, 0.6);
    ctx.fillStyle = '#ff2b3d';
    ctx.fillRect(0, 0, input.viewW, input.viewH);
    ctx.globalAlpha = 1;
  }
}

export function renderTitle(ctx: CanvasRenderingContext2D, scale: number, viewW: number, viewH: number): void {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#05040a';
  ctx.fillRect(0, 0, viewW, viewH);
}
