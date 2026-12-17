// 角色绘制：统一“深渊”美术语言（描边 / 顶部边缘光 / 双色明暗 / 发光）

import type { Enemy } from '../entities/types';
import type { Player } from '../entities/player';
import { rect, ellipse } from './canvas';
import { drawSprite, drawWeaponSprite } from './assets';

const OUTLINE = '#0a0714';

/** 立体感的椭圆：描边 + 底色 + 底部阴影 + 左上高光 */
function shadedOval(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, base: string, shadow?: string | null, highlight?: string | null): void {
  ellipse(ctx, cx, cy, rx + 1, ry + 1, OUTLINE);
  ellipse(ctx, cx, cy, rx, ry, base);
  if (shadow) {
    ctx.globalAlpha = 0.55;
    ellipse(ctx, cx + rx * 0.1, cy + ry * 0.45, rx * 0.8, ry * 0.45, shadow);
    ctx.globalAlpha = 1;
  }
  if (highlight) {
    ctx.globalAlpha = 0.75;
    ellipse(ctx, cx - rx * 0.35, cy - ry * 0.4, rx * 0.42, ry * 0.32, highlight);
    ctx.globalAlpha = 1;
  }
}

/** 顶部一道冷色边缘光 */
function rimArc(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, color = '#8fa0ff', alpha = 0.55): void {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** 发光眼睛（带柔光） */
function glowEye(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, size = 1): void {
  ctx.globalAlpha = 0.35;
  ellipse(ctx, x, y, size + 1.3, size + 1.3, color);
  ctx.globalAlpha = 1;
  rect(ctx, x - size / 2, y - size / 2, size, size, '#ffffff');
  rect(ctx, x - size / 2, y - size / 2, size, size * 0.5, color);
}

/** 地面阴影 */
function groundShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number): void {
  ctx.globalAlpha = 0.32;
  ellipse(ctx, cx, cy, rx, 2, '#000');
  ctx.globalAlpha = 1;
}

function drawSlime(ctx: CanvasRenderingContext2D, x: number, y: number, e: Enemy, flash: boolean): void {
  const t = e.t * 5;
  const squash = Math.sin(t);
  const jiggle = Math.cos(t * 0.5) * 0.4;
  const rx = 6.5 + squash * 0.9;
  const ry = 5.5 - squash * 0.9;
  const body = flash ? '#ffffff' : '#43c96e';
  const shadow = flash ? '#ffffff' : '#1f7a3c';
  const light = flash ? '#ffffff' : '#a6f5bd';

  ellipse(ctx, x, y + ry - 1, rx + 1, 2, OUTLINE);
  shadedOval(ctx, x + jiggle, y, rx, ry, body, shadow, light);
  rect(ctx, x - rx, y + ry - 1.5, rx * 2, 2, shadow);
  rimArc(ctx, x, y, rx, ry, '#c8ffe0', 0.5);

  rect(ctx, x - rx + 1, y + ry, 1.5, 1, shadow);
  rect(ctx, x + rx - 3, y + ry - 0.5, 1.5, 1.5, shadow);

  if (!flash) {
    for (const ex of [-3, 1.5]) {
      rect(ctx, ex - 1, y - 2, 3, 3.5, '#062012');
      rect(ctx, ex - 1, y - 2, 1.4, 1.4, '#eafff0');
    }
    rect(ctx, x - 1, y + 2.5, 2, 1, '#062012');
  }
}

function drawBat(ctx: CanvasRenderingContext2D, x: number, y: number, e: Enemy, flash: boolean): void {
  const flap = Math.sin(e.t * 14);
  const up = flap > 0;
  const wing = flash ? '#fff' : '#6f52b8';
  const wingEdge = flash ? '#fff' : '#9a7ce8';
  const body = flash ? '#fff' : '#c39bff';

  const wy = up ? y - 5 : y - 1;
  const tipY = up ? y - 7 : y - 2;
  for (const dir of [-1, 1]) {
    rect(ctx, x + dir * 3, wy, 3, 1.5, wing);
    rect(ctx, x + dir * 6, tipY, 2.5, 1.5, wingEdge);
    rect(ctx, x + dir * 4.5, wy + 1, 1.5, 1.5, wing);
    rect(ctx, x + dir * 7, up ? y - 3 : y, 1, 1, wingEdge);
  }

  shadedOval(ctx, x, y, 3, 3.5, body, '#7a5bc4', '#e6d6ff');
  rect(ctx, x - 2, y - 5.5, 1.2, 2.5, body);
  rect(ctx, x + 1, y - 5.5, 1.2, 2.5, body);
  if (!flash) {
    glowEye(ctx, x - 1.2, y - 1, '#ff3d5e', 1.2);
    glowEye(ctx, x + 1.2, y - 1, '#ff3d5e', 1.2);
    rect(ctx, x - 1.2, y + 2, 1, 1.2, '#fff');
    rect(ctx, x + 0.5, y + 2, 1, 1.2, '#fff');
  }
}

function drawCaster(ctx: CanvasRenderingContext2D, x: number, y: number, e: Enemy, flash: boolean): void {
  const charging = e.shootCd < 0.5;
  const robe = flash ? '#fff' : '#3f2159';
  const robeHi = flash ? '#fff' : '#6a3a8f';
  const trim = flash ? '#fff' : '#b87bff';
  const hood = flash ? '#fff' : '#8e4fb5';
  const sway = Math.sin(e.t * 2) * 0.5;

  rect(ctx, x - 4, y - 2, 9, 8, OUTLINE);
  rect(ctx, x - 3.5, y - 2, 8, 7, robe);
  rect(ctx, x - 5 + sway, y + 4.5, 10, 1.5, OUTLINE);
  rect(ctx, x - 4.5 + sway, y + 4.5, 9, 1, robe);
  rect(ctx, x - 4, y + 3.5, 8, 1, trim);
  rect(ctx, x - 2, y + 1, 4, 2, robeHi);
  shadedOval(ctx, x, y - 4.5, 4, 3.5, hood, '#3f2159', '#c9a3ff');
  ellipse(ctx, x, y - 3, 2.8, 2.2, '#120718');
  const eyeCol = charging ? '#ffffff' : '#ff9be0';
  if (!flash) {
    glowEye(ctx, x - 1.2, y - 3, eyeCol, 1.1);
    glowEye(ctx, x + 1.2, y - 3, eyeCol, 1.1);
  }
  rect(ctx, x + 5, y - 6, 1.2, 10, flash ? '#fff' : '#5a3a7a');
  if (charging) {
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(e.t * 20);
    ellipse(ctx, x + 5.5, y - 7, 3.5, 3.5, '#ff9be0');
    ctx.globalAlpha = 1;
  }
  shadedOval(ctx, x + 5.5, y - 7, charging ? 2 : 1.3, charging ? 2 : 1.3,
    charging ? '#ffffff' : '#ff9be0', '#c34d9a', '#ffe0f2');
}

function drawBrute(ctx: CanvasRenderingContext2D, x: number, y: number, e: Enemy, flash: boolean): void {
  const skin = flash ? '#fff' : '#e8663a';
  const skinLight = flash ? '#fff' : '#ff9d6b';
  const dark = flash ? '#fff' : '#8f2f16';
  const armor = flash ? '#fff' : '#3a2418';
  const armorHi = flash ? '#fff' : '#6b4530';
  const step = Math.sin(e.t * 6) > 0 ? 1 : 0;
  const breathe = Math.round(Math.sin(e.t * 3) * 0.5);

  rect(ctx, x - 4, y + 3.5, 3, 3 + step, armor);
  rect(ctx, x + 1, y + 3.5, 3, 4 - step, armor);
  shadedOval(ctx, x, y + breathe, 6.5, 5.5, skin, dark, skinLight);
  rect(ctx, x - 5.5, y - 2.5 + breathe, 11, 2.5, armor);
  rect(ctx, x - 5.5, y - 2.5 + breathe, 11, 1, armorHi);
  rect(ctx, x - 1, y - 2.5 + breathe, 2, 7, armor);
  shadedOval(ctx, x, y - 5.5 + breathe, 4, 3.5, skin, dark, skinLight);
  rect(ctx, x - 4, y - 9 + breathe, 2, 2.5, '#e8d9c0');
  rect(ctx, x + 2, y - 9 + breathe, 2, 2.5, '#e8d9c0');
  rect(ctx, x - 3.5, y - 10 + breathe, 1, 1.5, '#fff4e0');
  rect(ctx, x + 2.5, y - 10 + breathe, 1, 1.5, '#fff4e0');
  if (!flash) {
    glowEye(ctx, x - 2, y - 5.5 + breathe, '#ff2b2b', 1.4);
    glowEye(ctx, x + 2, y - 5.5 + breathe, '#ff2b2b', 1.4);
    rect(ctx, x - 1.5, y - 3 + breathe, 1, 1.5, '#fff');
    rect(ctx, x + 0.5, y - 3 + breathe, 1, 1.5, '#fff');
  }
  shadedOval(ctx, x - 6.5, y + 1, 2.2, 2.2, skin, dark, skinLight);
  shadedOval(ctx, x + 6.5, y + 1, 2.2, 2.2, skin, dark, skinLight);
}

function drawBoss(ctx: CanvasRenderingContext2D, x: number, y: number, e: Enemy, flash: boolean, time: number): void {
  const breathe = Math.sin(e.t * 3) * 1.2;
  const phase2 = (e.phase ?? 1) >= 2;
  // 不同 Boss 原型的主色调；第二阶段偏狂暴红
  const tint =
    e.bossKind === 'warden' ? { core: '#6fa8ff', dark: '#10203a', light: '#a8c8ff' } :
    e.bossKind === 'twin' ? { core: '#b86bff', dark: '#2a0a3a', light: '#e0b0ff' } :
    { core: '#e62b52', dark: '#3a0a1e', light: '#ff8fa6' };
  const core = flash ? '#ffffff' : (phase2 ? '#ff3d3d' : tint.core);
  const dark = flash ? '#ffffff' : tint.dark;
  const light = flash ? '#ffffff' : tint.light;
  const by = y + breathe;
  const scale = phase2 ? 1.15 : 1;

  shadedOval(ctx, x, by, 10 * scale, 10 * scale, dark, '#12020a', '#6b1430');
  shadedOval(ctx, x, by, 7.5 * scale, 7.5 * scale, core, '#8f0e2c', light);
  shadedOval(ctx, x, by, 3.2, 3.2, flash ? '#fff' : '#2a0410', null, null);
  ellipse(ctx, x, by, 1.6, 1.6, '#ffffff');

  if (!flash) {
    glowEye(ctx, x - 5, by - 4, phase2 ? '#ff6b6b' : '#ffd0d8', 1.6);
    glowEye(ctx, x + 5, by - 4, phase2 ? '#ff6b6b' : '#ffd0d8', 1.6);
  }

  const orbit = phase2 ? 7 : 5;
  for (let i = 0; i < orbit; i++) {
    const a = e.t * (phase2 ? 2.6 : 1.8) + i * 1.26;
    const px = x + Math.cos(a) * 12;
    const py = by + Math.sin(a) * 7;
    ctx.globalAlpha = 0.4 + 0.35 * Math.sin(e.t * 5 + i);
    ellipse(ctx, px, py, 1.8, 1.8, i % 2 ? '#ff7bd5' : '#b48cff');
  }
  ctx.globalAlpha = 1;

  rect(ctx, x - 11, by - 12, 3, 7, '#5a0e24');
  rect(ctx, x + 8, by - 12, 3, 7, '#5a0e24');
  rect(ctx, x - 10.5, by - 13, 2, 3, '#ffb3c4');
  rect(ctx, x + 8.5, by - 13, 2, 3, '#ffb3c4');

  if (e.state === 'telegraph' || e.state === 'burstPrep' || e.state === 'summon') {
    ctx.globalAlpha = 0.22 + 0.22 * Math.sin(time * 20);
    ellipse(ctx, x, by, 16, 16, '#ff4d6d');
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 20);
    ctx.strokeStyle = '#ff8fa6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, by, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawCharger(ctx: CanvasRenderingContext2D, x: number, y: number, e: Enemy, flash: boolean): void {
  const body = flash ? '#fff' : '#ffb84d';
  const dark = flash ? '#fff' : '#a86a12';
  const light = flash ? '#fff' : '#ffe0a3';
  const charging = e.state === 'charge';
  const windup = e.state === 'telegraph';
  const lean = charging ? 2 : windup ? -1 : 0;

  // 蓄力时闪烁的预警环
  if (windup) {
    ctx.globalAlpha = 0.4 + 0.3 * Math.sin(e.t * 30);
    ellipse(ctx, x, y, 10, 10, '#ff6b3d');
    ctx.globalAlpha = 1;
  }
  // 身体（前倾的楔形冲锋兽）
  shadedOval(ctx, x + lean, y, 5.5, 5, body, dark, light);
  // 背脊尖刺
  rect(ctx, x - 4, y - 6, 1.5, 3, dark);
  rect(ctx, x - 1, y - 7, 1.5, 3.5, dark);
  rect(ctx, x + 2, y - 6, 1.5, 3, dark);
  // 眼睛
  if (!flash) {
    glowEye(ctx, x + 2, y - 1, charging ? '#ffffff' : '#ff3d1a', 1.3);
    glowEye(ctx, x - 1, y - 1, charging ? '#ffffff' : '#ff3d1a', 1.3);
  }
  // 冲刺拖尾
  if (charging) {
    ctx.globalAlpha = 0.4;
    ellipse(ctx, x - 6, y, 4, 3, body);
    ctx.globalAlpha = 1;
  }
}

function drawSplitter(ctx: CanvasRenderingContext2D, x: number, y: number, e: Enemy, flash: boolean): void {
  const t = e.t * 4;
  const squash = Math.sin(t);
  const rx = 6.5 + squash * 0.8;
  const ry = 6 - squash * 0.8;
  const body = flash ? '#fff' : '#56e0c0';
  const shadow = flash ? '#fff' : '#1f8a72';
  const light = flash ? '#fff' : '#b8fff0';
  // 分裂感的双层身体
  shadedOval(ctx, x, y, rx, ry, body, shadow, light);
  rimArc(ctx, x, y, rx, ry, '#d8fff8', 0.5);
  // 中间的裂纹（暗示即将分裂）
  ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 2);
  rect(ctx, x - 0.5, y - ry + 1, 1, ry * 2 - 2, shadow);
  ctx.globalAlpha = 1;
  // 两个核
  if (!flash) {
    glowEye(ctx, x - 3, y - 1, '#eafffb', 1.2);
    glowEye(ctx, x + 3, y - 1, '#eafffb', 1.2);
  }
}

function drawEliteAura(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number): void {
  ctx.globalAlpha = 0.3 + 0.2 * Math.sin(time * 6);
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function drawEnemies(ctx: CanvasRenderingContext2D, enemies: Enemy[], time: number): void {
  for (const e of enemies) {
    if (e.dead) continue;
    const x = Math.round(e.x);
    const y = Math.round(e.y);
    const flash = e.flash > 0;
    groundShadow(ctx, x, y + e.r + 1, e.r * 1.15);
    if (e.elite) drawEliteAura(ctx, x, y, e.r, time);

    // 有对应的预渲染精灵就优先使用，否则回退到程序化像素画
    const spriteName =
      e.isBoss ? 'boss-eye' : e.kind === 'slime' ? 'enemy-slime' : e.kind === 'bat' ? 'enemy-bat' : null;
    if (spriteName) {
      // 受击白闪：叠加一层白色高光
      const alpha = flash ? 0.7 : 1;
      if (drawSprite(ctx, spriteName, x, y + e.r, false, alpha)) {
        if (flash) {
          ctx.globalAlpha = 0.5;
          ellipse(ctx, x, y, e.r, e.r, '#ffffff');
          ctx.globalAlpha = 1;
        }
        if (e.isBoss && (e.state === 'telegraph' || e.state === 'burstPrep')) {
          ctx.globalAlpha = 0.22 + 0.22 * Math.sin(time * 20);
          ellipse(ctx, x, y, 16, 16, '#ff4d6d');
          ctx.globalAlpha = 1;
        }
        continue;
      }
    }

    if (e.isBoss) drawBoss(ctx, x, y, e, flash, time);
    else if (e.kind === 'slime') drawSlime(ctx, x, y, e, flash);
    else if (e.kind === 'bat') drawBat(ctx, x, y, e, flash);
    else if (e.kind === 'caster') drawCaster(ctx, x, y, e, flash);
    else if (e.kind === 'charger') drawCharger(ctx, x, y, e, flash);
    else if (e.kind === 'splitter') drawSplitter(ctx, x, y, e, flash);
    else drawBrute(ctx, x, y, e, flash);
  }
}

/** 潜行者：轻装兜帽 + 长披风 */
function drawRogueBody(ctx: CanvasRenderingContext2D, x: number, y: number, bob: number, stride: number, faceLeft: boolean, time: number): void {
  const sway = Math.round(Math.sin(time * 4));
  const back = faceLeft ? 1 : -1;
  // 披风
  rect(ctx, x - 3 + back, y - 3 + bob, 6, 9, OUTLINE);
  rect(ctx, x - 2 + back, y - 2 + bob, 5, 8, '#241d44');
  rect(ctx, x - 2 + sway + back, y - 1 + bob, 4, 6, '#3d3170');
  rect(ctx, x - 1 + sway + back, y + bob, 3, 4, '#54479a');
  // 腿
  const l1 = Math.max(0, stride) * 2;
  const l2 = Math.max(0, -stride) * 2;
  rect(ctx, x - 3, y + 3 + bob - l1, 2, 3 + l1, '#1c1638');
  rect(ctx, x + 1, y + 3 + bob - l2, 2, 3 + l2, '#1c1638');
  // 皮甲
  rect(ctx, x - 2, y - 2 + bob, 5, 6, OUTLINE);
  rect(ctx, x - 1.5, y - 2 + bob, 4, 5, '#4a3d8a');
  rect(ctx, x - 1.5, y - 2 + bob, 1.5, 5, '#7c6df0');
  rect(ctx, x - 2, y + 2 + bob, 5, 1.2, '#2a1f4a');
  rect(ctx, x - 0.5, y + 2 + bob, 1.5, 1.2, '#e8c060');
  // 头
  rect(ctx, x - 2, y - 7 + bob, 4, 4, '#f0dcc0');
  rect(ctx, x - 2, y - 7 + bob, 1, 4, '#ffeede');
  // 兜帽
  rect(ctx, x - 3, y - 10 + bob, 6, 4, OUTLINE);
  rect(ctx, x - 2.5, y - 9.5 + bob, 5, 3.5, '#6a56d0');
  rect(ctx, x - 2.5, y - 9.5 + bob, 5, 1, '#9a8bff');
  rect(ctx, x - 1, y - 11 + bob, 2, 1.5, '#6a56d0');
}

/** 守卫：厚重铠甲 + 大盾 + 头盔羽饰 */
function drawGuardianBody(ctx: CanvasRenderingContext2D, x: number, y: number, bob: number, stride: number, faceLeft: boolean, _time: number): void {
  const back = faceLeft ? 1 : -1;
  // 腿（粗壮）
  const l1 = Math.max(0, stride) * 1.5;
  const l2 = Math.max(0, -stride) * 1.5;
  rect(ctx, x - 3.5, y + 3 + bob - l1, 3, 3 + l1, '#2a3a30');
  rect(ctx, x + 1, y + 3 + bob - l2, 3, 3 + l2, '#2a3a30');
  // 厚重胸甲
  rect(ctx, x - 3, y - 3 + bob, 7, 7, OUTLINE);
  rect(ctx, x - 2.5, y - 2.5 + bob, 6, 6, '#3f8f6a');
  rect(ctx, x - 2.5, y - 2.5 + bob, 2, 6, '#6fe3b4');
  rect(ctx, x + 1.5, y - 1.5 + bob, 1.5, 5, '#2a6a4a');
  // 护肩
  rect(ctx, x - 4, y - 2.5 + bob, 2, 2, '#7ff0c8');
  rect(ctx, x + 2, y - 2.5 + bob, 2, 2, '#7ff0c8');
  // 头 + 全盔
  rect(ctx, x - 2, y - 7 + bob, 4, 4, '#2a6a4a');
  rect(ctx, x - 2, y - 7 + bob, 4, 1, '#6fe3b4');
  // 头盔羽饰
  rect(ctx, x - 0.5, y - 10 + bob, 1.5, 3, '#ff5d6c');
  rect(ctx, x + back * 1, y - 9 + bob, 1.5, 2, '#ff8a95');
  // 面甲缝隙（眼睛位置留给主函数）
  rect(ctx, x - 2, y - 6.5 + bob, 4, 1, '#0a1a12');
  // 大盾（身后侧）
  rect(ctx, x - 6 + back, y - 3 + bob, 3, 7, OUTLINE);
  rect(ctx, x - 5.5 + back, y - 2.5 + bob, 2, 6, '#4a6a8a');
  rect(ctx, x - 5.5 + back, y - 2.5 + bob, 1, 6, '#7aa8cc');
  ellipse(ctx, x - 4.5 + back, y + bob, 1, 1, '#e8c060');
}

/** 术士：尖顶大帽 + 长袍 + 漂浮法球 */
function drawWarlockBody(ctx: CanvasRenderingContext2D, x: number, y: number, bob: number, stride: number, faceLeft: boolean, time: number): void {
  const sway = Math.round(Math.sin(time * 3));
  // 长袍（梯形，下摆宽）
  rect(ctx, x - 4, y - 2 + bob, 9, 8, OUTLINE);
  rect(ctx, x - 3.5, y - 2 + bob, 8, 7, '#5a2d66');
  rect(ctx, x - 3.5, y - 2 + bob, 2, 7, '#8f4fb5');
  rect(ctx, x - 5 + sway, y + 4 + bob, 10, 1.5, '#3a1a44');
  rect(ctx, x - 4 + sway, y + 4 + bob, 8, 1, '#b87bff');
  // 袍摆随步伐
  const hem = Math.round(stride * 1.5);
  rect(ctx, x - 5 + hem, y + 5 + bob, 10, 1, '#5a2d66');
  // 头
  rect(ctx, x - 1.5, y - 6 + bob, 3, 3, '#e0c9b0');
  // 尖顶大帽
  rect(ctx, x - 3, y - 9 + bob, 6, 2, '#2a1030');
  rect(ctx, x - 2.5, y - 9 + bob, 5, 1.5, '#8e4fb5');
  rect(ctx, x - 1.5, y - 12 + bob, 3, 3, '#2a1030');
  rect(ctx, x - 1, y - 13 + bob, 2, 1.5, '#8e4fb5');
  rect(ctx, x + sway * 0.5, y - 14 + bob, 1, 1, '#b87bff');
  // 帽檐发光
  rect(ctx, x - 3, y - 8.5 + bob, 6, 0.8, '#b87bff');
  // 漂浮法球
  const orbY = y - 2 + Math.sin(time * 3) * 1.5;
  ctx.globalAlpha = 0.4;
  ellipse(ctx, x + (faceLeft ? -5 : 5), orbY, 2.5, 2.5, '#ff7bd5');
  ctx.globalAlpha = 1;
  ellipse(ctx, x + (faceLeft ? -5 : 5), orbY, 1.3, 1.3, '#ffd0f0');
}

/** 游侠：羽毛帽 + 皮衣 + 背后箭袋 */
function drawRangerBody(ctx: CanvasRenderingContext2D, x: number, y: number, bob: number, stride: number, faceLeft: boolean, time: number): void {
  const back = faceLeft ? 1 : -1;
  const sway = Math.round(Math.sin(time * 4));
  // 背后的箭袋
  rect(ctx, x - 2 + back * 2.5, y - 3 + bob, 2, 7, OUTLINE);
  rect(ctx, x - 1.5 + back * 2.5, y - 2.5 + bob, 1.5, 6, '#6a4a2a');
  // 箭羽
  rect(ctx, x - 1.5 + back * 2.5, y - 5 + bob, 1.5, 1.5, '#6fd6ff');
  // 腿
  const l1 = Math.max(0, stride) * 2;
  const l2 = Math.max(0, -stride) * 2;
  rect(ctx, x - 2.5, y + 3 + bob - l1, 2, 3 + l1, '#3a2a1a');
  rect(ctx, x + 0.5, y + 3 + bob - l2, 2, 3 + l2, '#3a2a1a');
  // 皮衣
  rect(ctx, x - 2, y - 2 + bob, 5, 6, OUTLINE);
  rect(ctx, x - 1.5, y - 2 + bob, 4, 5, '#2a6a6a');
  rect(ctx, x - 1.5, y - 2 + bob, 1.5, 5, '#4ac0c0');
  rect(ctx, x - 2, y + 2 + bob, 5, 1, '#1a4a4a');
  // 头
  rect(ctx, x - 2, y - 7 + bob, 4, 4, '#e0c4a0');
  // 羽毛帽
  rect(ctx, x - 3, y - 8.5 + bob, 6, 2, OUTLINE);
  rect(ctx, x - 2.5, y - 8 + bob, 5, 1.5, '#2a6a6a');
  rect(ctx, x - 2.5, y - 8 + bob, 5, 0.5, '#6fe3b4');
  // 长羽毛
  rect(ctx, x + back * 2, y - 11 + bob, 2, 3, '#6fe3b4');
  rect(ctx, x + back * 3, y - 12 + bob + sway * 0.3, 1.5, 2, '#4ac0c0');
}

/** 狂战士：赤裸上身 + 战纹 + 兽皮 + 战斧纹饰 */
function drawBerserkerBody(ctx: CanvasRenderingContext2D, x: number, y: number, bob: number, stride: number, faceLeft: boolean, _time: number): void {
  const back = faceLeft ? 1 : -1;
  // 兽皮披肩（身后）
  rect(ctx, x - 3 + back, y - 3 + bob, 6, 5, OUTLINE);
  rect(ctx, x - 2.5 + back, y - 2.5 + bob, 5, 4, '#5a3a1a');
  // 腿（粗壮）
  const l1 = Math.max(0, stride) * 2;
  const l2 = Math.max(0, -stride) * 2;
  rect(ctx, x - 3, y + 3 + bob - l1, 2.5, 3 + l1, '#5a2a18');
  rect(ctx, x + 0.5, y + 3 + bob - l2, 2.5, 3 + l2, '#5a2a18');
  // 赤裸上身（肌肉）
  rect(ctx, x - 2.5, y - 2 + bob, 6, 6, OUTLINE);
  rect(ctx, x - 2, y - 2 + bob, 5, 5, '#e8663a');
  rect(ctx, x - 2, y - 2 + bob, 2, 5, '#ff9d6b');
  rect(ctx, x + 1, y - 1 + bob, 1.5, 4, '#a8462a');
  // 腹肌/胸肌分线
  rect(ctx, x - 1, y + bob, 2, 0.8, '#a8462a');
  rect(ctx, x - 1, y + 2 + bob, 2, 0.8, '#a8462a');
  // 战纹（红色）
  rect(ctx, x - 2, y - 1 + bob, 1, 3, '#ff2b2b');
  rect(ctx, x + 1.5, y + bob, 1, 2, '#ff2b2b');
  // 头
  rect(ctx, x - 2, y - 7 + bob, 4, 4, '#ff9d6b');
  rect(ctx, x - 2, y - 7 + bob, 1, 4, '#ffc09a');
  // 莫西干头
  rect(ctx, x - 0.5, y - 10 + bob, 1.5, 3, '#ff2b2b');
  rect(ctx, x - 1.5, y - 8 + bob, 1, 1.5, '#a8462a');
  rect(ctx, x + 1, y - 8 + bob, 1, 1.5, '#a8462a');
  // 獠牙
  rect(ctx, x - 1, y - 4 + bob, 1, 1, '#fff');
  rect(ctx, x + 0.5, y - 4 + bob, 1, 1, '#fff');
}

export function drawPlayer(ctx: CanvasRenderingContext2D, p: Player, time: number): void {
  if (p.invuln > 0 && Math.floor(time * 24) % 2 === 0) return;
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  const bob = p.moving ? Math.round(Math.sin(p.walkT)) : 0;
  const stride = p.moving ? Math.sin(p.walkT) : 0;
  const aim = p.angle;
  const ax = Math.cos(aim);
  const ay = Math.sin(aim);
  const faceLeft = ax < 0;

  groundShadow(ctx, x, y + 7, 5);

  // 优先使用预渲染精灵；缺失时回退到程序化像素画
  const spriteName = `player-${p.charId}`;
  const alpha = p.invuln > 0 ? 0.6 : 1;
  if (!drawSprite(ctx, spriteName, x, y + 6 + bob, faceLeft, alpha)) {
    switch (p.charId) {
      case 'guardian': drawGuardianBody(ctx, x, y, bob, stride, faceLeft, time); break;
      case 'warlock': drawWarlockBody(ctx, x, y, bob, stride, faceLeft, time); break;
      case 'ranger': drawRangerBody(ctx, x, y, bob, stride, faceLeft, time); break;
      case 'berserker': drawBerserkerBody(ctx, x, y, bob, stride, faceLeft, time); break;
      default: drawRogueBody(ctx, x, y, bob, stride, faceLeft, time); break;
    }
    // 回退造型时补上眼睛
    const eyeY = y - 6 + bob;
    const ox = Math.max(-1, Math.min(1, ax)) * 0.45;
    const oy = Math.max(-1, Math.min(1, ay)) * 0.45;
    rect(ctx, x - 1.2 + ox, eyeY + 0.3 + oy, 0.9, 0.9, '#7ff0ff');
    rect(ctx, x + 0.6 + ox, eyeY + 0.3 + oy, 0.9, 0.9, '#7ff0ff');
  }

  // 武器：按武器类型绘制不同外观
  let swingProg = 0;
  let bladeAngle: number;
  if (p.attackTimer > 0) {
    swingProg = 1 - p.attackTimer / 0.16;
    bladeAngle = p.swingAngle - 1.1 + swingProg * 2.2;
  } else {
    bladeAngle = aim + Math.sin(time * 3) * 0.06;
  }
  const pivotX = x + (faceLeft ? -0.5 : 0.5);
  const pivotY = y + bob + 1;
  drawWeapon(ctx, p.weaponId, pivotX, pivotY, bladeAngle, p.stats.range * 0.5, swingProg);

  // 近战渐变弧形刀光（远程武器不画）
  if (p.attackTimer > 0 && !isRangedWeapon(p.weaponId)) {
    const a0 = p.swingAngle - 1.1 + swingProg * 2.2;
    const fade = 1 - swingProg * 0.5;
    ctx.globalAlpha = 0.3 * fade;
    ctx.strokeStyle = '#8f7bff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.stats.range * 0.62, a0 - 0.7, a0);
    ctx.stroke();
    ctx.globalAlpha = 0.9 * fade;
    ctx.strokeStyle = '#e8f4ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.stats.range * 0.66, a0 - 0.55, a0);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

const RANGED_WEAPONS = new Set(['staff', 'bow']);
function isRangedWeapon(id: string): boolean {
  return RANGED_WEAPONS.has(id);
}

/** 按武器类型画出不同的手持外观：优先用精灵，缺失时回退程序化绘制 */
function drawWeapon(ctx: CanvasRenderingContext2D, weaponId: string, pivotX: number, pivotY: number, angle: number, len: number, swingProg: number): void {
  const swing = swingProg > 0;
  // 有预渲染武器精灵就优先使用；shortsword 等没有精灵的走下面的程序化绘制
  if (drawWeaponSprite(ctx, weaponId, pivotX, pivotY, angle, swing)) return;

  const bx = Math.cos(angle);
  const by = Math.sin(angle);

  if (weaponId === 'staff') {
    // 法杖：木杆 + 顶端发光法球
    const tipX = pivotX + bx * (len + 4);
    const tipY = pivotY + by * (len + 4);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#4a3018';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pivotX - bx * 3, pivotY - by * 3);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.lineCap = 'butt';
    // 法球
    ctx.globalAlpha = 0.4;
    ellipse(ctx, tipX, tipY, 4, 4, '#ff9be0');
    ctx.globalAlpha = 1;
    ellipse(ctx, tipX, tipY, 2.2, 2.2, '#ff9be0');
    ellipse(ctx, tipX - 0.5, tipY - 0.5, 1, 1, '#ffffff');
    // 环绕魔光
    if (swingProg > 0) {
      ctx.globalAlpha = 0.6 * (1 - swingProg);
      ellipse(ctx, tipX, tipY, 6, 6, '#ffd0f0');
      ctx.globalAlpha = 1;
    }
    return;
  }

  if (weaponId === 'bow') {
    // 弓：弧形弓身 + 弓弦
    const cx = pivotX + bx * 5;
    const cy = pivotY + by * 5;
    const perpX = -by;
    const perpY = bx;
    ctx.strokeStyle = '#6a4a2a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, angle - 1.1, angle + 1.1);
    ctx.stroke();
    // 弓弦
    ctx.strokeStyle = '#c8c0b0';
    ctx.lineWidth = 0.7;
    const e1x = cx + Math.cos(angle - 1.1) * 6;
    const e1y = cy + Math.sin(angle - 1.1) * 6;
    const e2x = cx + Math.cos(angle + 1.1) * 6;
    const e2y = cy + Math.sin(angle + 1.1) * 6;
    ctx.beginPath();
    ctx.moveTo(e1x, e1y);
    ctx.lineTo(e2x, e2y);
    ctx.stroke();
    void perpX; void perpY;
    return;
  }

  if (weaponId === 'warhammer') {
    // 战锤：粗杆 + 方块锤头
    const tipX = pivotX + bx * (len * 0.7);
    const tipY = pivotY + by * (len * 0.7);
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    rect(ctx, tipX - 3, tipY - 3, 6, 6, '#8a6a4a');
    rect(ctx, tipX - 3, tipY - 3, 6, 2, '#b89a7a');
    return;
  }

  if (weaponId === 'dagger') {
    // 双匕：短小的双刃
    for (const side of [-1, 1]) {
      const tipX = pivotX + bx * (len * 0.5) + -by * side * 2;
      const tipY = pivotY + by * (len * 0.5) + bx * side * 2;
      ctx.strokeStyle = '#d8f3ff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }
    return;
  }

  // 通用剑类：剑柄 + 护手 + 两段剑身
  rect(ctx, pivotX - bx * 2 - 0.7, pivotY - by * 2 - 0.7, 1.6, 1.6, '#3a2a1a');
  const gx = pivotX + bx * 1.2;
  const gy = pivotY + by * 1.2;
  rect(ctx, gx - by * 2 - 0.5, gy + bx * 2 - 0.5, 1, 1, '#e8c060');
  rect(ctx, gx + by * 2 - 0.5, gy - bx * 2 - 0.5, 1, 1, '#e8c060');
  const midX = pivotX + bx * len * 0.6;
  const midY = pivotY + by * len * 0.6;
  const tipX = pivotX + bx * len;
  const tipY = pivotY + by * len;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2a2050';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = swingProg > 0 ? '#ffffff' : '#e8f0ff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(midX, midY);
  ctx.stroke();
  ctx.strokeStyle = '#bfe6ff';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(midX, midY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.globalAlpha = swingProg > 0 ? 0.9 : 0.5;
  ellipse(ctx, tipX, tipY, 1.3, 1.3, '#cfeaff');
  ctx.globalAlpha = 1;
}
