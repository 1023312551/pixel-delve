// 游戏装配与主循环：把各模块接起来，管理模式切换与事件

import { VIEW_W, VIEW_H, RENDER_SCALE, BOSS_EVERY, MAP_W, MAP_H, TILE } from './core/constants';
import { clamp, dist, rand } from './core/math';
import { bindInput, mouse, keys, isDown, anyDown, clearKeys, type Mouse } from './core/input';
import { AudioFX } from './core/audio';
import { createState, type GameState } from './state';
import { generateDungeon, type Dungeon } from './world/dungeon';
import { cam, updateCamera } from './world/camera';
import { moveBox, collidesBox, unstickBox } from './world/collision';
import { createPlayer, recompute, WEAPON_BY_ID, CHARACTER_BY_ID, CHARACTERS, type Player } from './entities/player';
import type { Enemy } from './entities/types';
import { spawnEnemies, updateEnemies, makeEnemy } from './systems/enemies';
import { playerAttack, hurtPlayer, updateProjectiles, updatePickups, type CombatContext } from './systems/combat';
import { createEffects, spawnParticles, addText, updateEffects, shake } from './systems/effects';
import { rollShop, buyItem } from './systems/shop';
import { rollRelics, grantRelic } from './systems/relics';
import { hasModifier, MODIFIERS } from './systems/modifiers';
import { rollTheme, getTheme } from './systems/themes';
import { rollCurse, grantCurse } from './systems/curses';
import { loadMeta, saveMeta, listSlots, firstEmptySlot, hasRun, loadRun, saveRun, clearRun, clearAllRuns, DEFAULT_SETTINGS, type Settings } from './systems/save';
import { buildCodex } from './systems/codex';
import { createRenderer } from './render/canvas';
import { loadSprites } from './render/assets';
import { render } from './render/world';
import * as UI from './ui/dom';

const canvasEl = document.getElementById('game') as HTMLCanvasElement | null;
if (!canvasEl) throw new Error('missing #game canvas');

const { ctx } = createRenderer(canvasEl);
// 载入预渲染精灵（缺图会自动回退到程序化像素画）
loadSprites();
const ui = UI.getUi();
const state: GameState = createState();
const player: Player = createPlayer();
const fx = createEffects();
const hitFlash = { value: 0 };
/** 调试用：强制下一层使用某个修饰（undefined = 正常随机） */
let forcedModifier: string | null | undefined = undefined;
/** 本帧延迟生成的敌人（分裂、Boss 召唤），帧末统一并入，避免被数组替换冲掉 */
let deferredSpawns: Enemy[] = [];
/** 当前选择的角色（标题界面可选） */
let selectedCharacter = 'rogue';
/** 各角色的起始武器 */
const CHARACTER_STARTING_WEAPON: Record<string, string> = {
  rogue: 'dagger',
  guardian: 'warhammer',
  warlock: 'staff',
  ranger: 'bow',
  berserker: 'longsword',
};

const savedMeta = loadMeta();
state.bestFloor = savedMeta.bestFloor;
selectedCharacter = savedMeta.selectedCharacter;
let settings: Settings = { ...DEFAULT_SETTINGS, ...savedMeta.settings };
AudioFX.muted = settings.muted;
AudioFX.volume = settings.sfxVolume;
/** 当前进行中这局使用的存档槽位（-1 表示还没分配） */
let currentSlot = -1;

/** 把当前 meta（最佳层数、角色、设置）写回存档 */
function persistMeta(): void {
  saveMeta({ bestFloor: state.bestFloor, selectedCharacter, settings });
}

// ============================================================
// 输入分发
// ============================================================
bindInput(canvasEl, {
  onKeyDown: (k) => {
    if (k === 'm') toggleMute();
    if (k === 'escape') onEscape();
    if (k === 'p' && (state.mode === 'playing' || state.mode === 'paused')) togglePause();
    if (k === 'e') interact();
    if (k === 'k' || k === 'shift') startDash();
    if (k === 'q') useSpecial();
    if (k === 'r' && state.mode === 'dead') startRun();
    if (k === 'enter' && state.mode === 'title') startRun();
  },
});

canvasEl.addEventListener('mousedown', () => {
  if (state.mode === 'playing') playerAttack(combatCtx());
});
window.addEventListener('blur', () => {
  clearKeys();
  if (state.mode === 'playing') togglePause();
});

// ============================================================
// 关卡流程
// ============================================================
function generateFloor(): void {
  const d = generateDungeon(state.floorNum, BOSS_EVERY);
  if (forcedModifier !== undefined) {
    d.modifier = forcedModifier ? MODIFIERS[forcedModifier] ?? null : null;
  }
  state.dungeon = d;
  state.enemies = [];
  state.projectiles = [];
  state.pickups = [];
  fx.particles = [];
  fx.texts = [];

  player.x = d.start.x;
  player.y = d.start.y;
  if (collidesBox(d, player)) unstickBox(d, player);

  const startRoom = d.rooms[0];
  const stairsRoom = d.rooms[d.rooms.length - 1];
  const spawned = spawnEnemies(d, state.floorNum, startRoom, stairsRoom);
  let enemies = spawned.enemies;

  // 局主题对敌人生效（整局统一基调）
  const theme = getTheme(state.themeId);
  if (theme.id !== 'abyss') {
    for (const e of enemies) {
      e.hp *= theme.enemyHpMult;
      e.maxHp *= theme.enemyHpMult;
      e.speed *= theme.enemySpeedMult;
    }
  }

  // 楼层修饰对生成的敌人生效
  const mod = d.modifier;
  if (hasModifier(mod, 'horde')) {
    // 狂欢：敌人数量翻倍
    const extra = enemies.filter((e) => !e.isBoss).map((e) => ({ ...e, x: e.x + 8, y: e.y + 8 }));
    enemies = [...enemies, ...extra];
  }
  if (hasModifier(mod, 'frenzy')) {
    // 狂暴：血更少
    for (const e of enemies) if (!e.isBoss) { e.hp *= 0.6; e.maxHp *= 0.6; }
  }
  if (hasModifier(mod, 'ironhide')) {
    // 铁皮：血厚但慢
    for (const e of enemies) if (!e.isBoss) { e.hp *= 1.8; e.maxHp *= 1.8; e.speed *= 0.7; }
  }
  if (hasModifier(mod, 'swarm')) {
    // 虫潮：大量弱小敌人
    const extra = [];
    for (const e of enemies) {
      if (e.isBoss) continue;
      for (let k = 0; k < 2; k++) {
        extra.push({ ...e, x: e.x + (Math.random() - 0.5) * 14, y: e.y + (Math.random() - 0.5) * 14,
          hp: e.maxHp * 0.35, maxHp: e.maxHp * 0.35, r: Math.max(3, e.r * 0.75), coin: 1 });
      }
    }
    enemies = [...enemies, ...extra];
  }

  state.enemies = enemies;
  state.boss = spawned.boss;

  scatterCoins(d);
  if (hasModifier(mod, 'greed')) {
    // 贪婪：额外撒金币
    for (let i = 0; i < 12; i++) {
      const room = d.rooms[Math.floor(Math.random() * d.rooms.length)];
      const x = (room.x + 1 + Math.random() * (room.w - 1)) * TILE;
      const y = (room.y + 1 + Math.random() * (room.h - 1)) * TILE;
      state.pickups.push({ kind: 'coin', x, y, value: 2 + Math.floor(Math.random() * 3), vy: 0, bob: Math.random() * 6 });
    }
  }
  if (mod) showToast(`本层变则：${mod.name} · ${mod.desc}`);
}

function scatterCoins(d: Dungeon): void {
  for (let i = 0; i < 3 + state.floorNum; i++) {
    const room = d.rooms[Math.floor(Math.random() * d.rooms.length)];
    const x = (room.x + 1 + Math.random() * (room.w - 1)) * TILE;
    const y = (room.y + 1 + Math.random() * (room.h - 1)) * TILE;
    state.pickups.push({ kind: 'coin', x, y, value: 1 + Math.floor(Math.random() * 2), vy: 0, bob: Math.random() * 6 });
  }
}

function nextFloor(): void {
  state.floorNum++;
  player.hp = Math.min(player.maxHp, player.hp + 1); // 下楼回复半颗心
  AudioFX.stairs();
  generateFloor();
  if (currentSlot >= 0) saveRun(currentSlot, player, state.floorNum, state.kills, state.runTime, state.themeId);
  showToast(`第 ${state.floorNum} 层` + (state.dungeon?.isBossFloor ? ' · 守卫层' : ''));
  refreshHud();
}

function startRun(): void {
  AudioFX.ensure();
  // 分配一个存档槽位：优先空槽，否则覆盖最旧的槽位
  const empty = firstEmptySlot();
  currentSlot = empty >= 0 ? empty : oldestSlot();
  clearRun(currentSlot); // 新开一局，覆盖该槽位
  player.charms = {};
  player.relics = [];
  player.curses = [];
  player.charId = selectedCharacter;
  player.weaponId = CHARACTER_STARTING_WEAPON[selectedCharacter] ?? 'shortsword';
  player.coins = 0;
  player.hp = 0;
  player.invuln = 0;
  player.dashCd = 0;
  player.dashTimer = 0;
  player.attackCd = 0;
  player.attackTimer = 0;
  player.specialCd = 0;
  player.rageTimer = 0;
  player.angle = Math.PI / 2;
  recompute(player);
  player.hp = player.maxHp;
  state.floorNum = 1;
  state.kills = 0;
  state.runTime = 0;
  state.hitFlash = 0;
  state.lastHitSource = null;
  // 每局随机一个世界主题
  state.themeId = rollTheme().id;
  state.mode = 'playing';
  UI.resetHudCache();
  generateFloor();
  // 立即存档，保证刚开局就退出也能续玩
  saveRun(currentSlot, player, state.floorNum, state.kills, state.runTime);
  UI.hideOverlay(ui);
  updateCamera(player.x, player.y);
  const theme = getTheme(state.themeId);
  refreshHud();
  showToast(`主题：${theme.name} · ${theme.desc}`);
}

/** 找到最旧的存档槽位（用于新局覆盖） */
function oldestSlot(): number {
  let oldest = 0;
  let oldestAt = Infinity;
  const slots = listSlots();
  for (let i = 0; i < slots.length; i++) {
    const at = slots[i]?.savedAt ?? -1;
    if (at < oldestAt) { oldestAt = at; oldest = i; }
  }
  return oldest;
}

/** 从指定槽位的存档继续上一局 */
function continueRun(slot: number): boolean {
  const run = loadRun(slot);
  if (!run) return false;
  AudioFX.ensure();
  currentSlot = slot;

  selectedCharacter = run.characterId;
  player.charId = run.characterId;
  player.weaponId = run.weaponId;
  player.charms = { ...run.charms };
  player.relics = [...run.relics];
  player.curses = run.curses ? [...run.curses] : [];
  player.coins = run.coins;
  player.invuln = 0;
  player.dashCd = 0;
  player.dashTimer = 0;
  player.attackCd = 0;
  player.attackTimer = 0;
  player.specialCd = 0;
  player.rageTimer = 0;
  player.angle = Math.PI / 2;
  recompute(player);
  player.hp = clamp(run.hp, 1, player.maxHp);

  if (run.themeId) state.themeId = run.themeId;
  state.floorNum = run.floorNum;
  state.kills = run.kills;
  state.runTime = run.runTime;
  state.hitFlash = 0;
  state.lastHitSource = null;
  state.mode = 'playing';
  UI.resetHudCache();
  generateFloor();
  UI.hideOverlay(ui);
  updateCamera(player.x, player.y);
  refreshHud();
  showToast(`继续 · 第 ${state.floorNum} 层`);
  return true;
}

function die(): void {
  state.mode = 'dead';
  spawnParticles(fx, player.x, player.y, '#b48cff', 30);
  AudioFX.death();
  if (state.floorNum > state.bestFloor) {
    state.bestFloor = state.floorNum;
  }
  persistMeta();
  if (currentSlot >= 0) clearRun(currentSlot); // 本局结束，删除该槽位存档
  currentSlot = -1;
  refreshSlots();
  const mm = Math.floor(state.runTime / 60);
  const ss = String(Math.floor(state.runTime % 60)).padStart(2, '0');
  UI.renderDeathStats(ui, {
    floor: state.floorNum, kills: state.kills, coins: player.coins,
    weapon: WEAPON_BY_ID[player.weaponId]?.name ?? '短剑', time: `${mm}:${ss}`, best: state.bestFloor,
  });
  UI.showScreen(ui, ui.deathScreen);
  refreshHud();
}

// ============================================================
// 交互
// ============================================================
function interact(): void {
  const d = state.dungeon;
  if (!d) return;
  if (state.mode === 'shop') { closeShop(); return; }
  if (state.mode !== 'playing') return;

  if (dist(player.x, player.y, d.stairs.x, d.stairs.y) < 15) {
    if (d.isBossFloor && state.boss && !state.boss.dead) {
      showToast('守卫还活着，楼梯被封印');
      AudioFX.deny();
      return;
    }
    nextFloor();
    return;
  }
  if (d.altar && dist(player.x, player.y, d.altar.x, d.altar.y) < 17) {
    openShop();
    return;
  }
  if (d.event && !d.event.used && dist(player.x, player.y, d.event.x, d.event.y) < 17) {
    triggerEvent();
  }
}

/** 事件房：宝箱 / 诅咒神龛 / 祝福祭坛 */
function triggerEvent(): void {
  const ev = state.dungeon?.event;
  if (!ev || ev.used) return;
  ev.used = true;

  if (ev.kind === 'treasure') {
    const coins = 20 + state.floorNum * 6;
    player.coins += coins;
    const [relic] = rollRelics(player, 1);
    if (relic) grantRelic(player, relic.id);
    recompute(player);
    AudioFX.buy();
    showToast(`宝箱：◆${coins}` + (relic ? ` · 遗物「${relic.name}」` : ''));
  } else if (ev.kind === 'shrine') {
    player.hp = player.maxHp;
    const [relic] = rollRelics(player, 1);
    if (relic) grantRelic(player, relic.id);
    recompute(player);
    AudioFX.heart();
    showToast('祝福祭坛：回满生命' + (relic ? ` · 遗物「${relic.name}」` : ''));
  } else {
    // 诅咒神龛：承受一个诅咒（强力增益 + 代价）
    const curse = rollCurse();
    grantCurse(player, curse.id);
    recompute(player);
    AudioFX.hurt();
    shake(fx, 0.3, 3);
    showToast(`诅咒「${curse.name}」：${curse.boon}，代价 ${curse.bane}`);
  }
  refreshHud();
}

function openShop(): void {
  state.mode = 'shop';
  state.shopItems = rollShop(player, state.floorNum);
  renderShop();
  UI.showScreen(ui, ui.shopScreen);
  if (currentSlot >= 0) saveRun(currentSlot, player, state.floorNum, state.kills, state.runTime, state.themeId);
  AudioFX.tone(420, 0.12, 'sine', 0.04, 120);
}

function closeShop(): void {
  if (state.mode !== 'shop') return;
  state.mode = 'playing';
  UI.hideOverlay(ui);
  refreshHud();
}

function renderShop(): void {
  UI.renderShop(ui, state.shopItems, player.coins, (i) => {
    const it = state.shopItems[i];
    if (buyItem(player, it)) {
      AudioFX.buy();
      showToast('获得：' + (it?.name ?? ''));
      renderShop();
      refreshHud();
    }
  }, closeShop);
}

function togglePause(): void {
  if (state.mode === 'playing') {
    state.mode = 'paused';
    UI.showScreen(ui, ui.pauseScreen);
    if (currentSlot >= 0) saveRun(currentSlot, player, state.floorNum, state.kills, state.runTime, state.themeId);
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    UI.hideOverlay(ui);
  }
}

function onEscape(): void {
  if (state.mode === 'shop') closeShop();
  else if (state.mode === 'playing' || state.mode === 'paused') togglePause();
}

function toggleMute(): void {
  settings.muted = !settings.muted;
  AudioFX.muted = settings.muted;
  UI.setMuteVisual(ui, AudioFX.muted);
  persistMeta();
  if (!AudioFX.muted) AudioFX.tone(660, 0.08, 'triangle', 0.04, 120);
}

function showToast(msg: string): void {
  state.toastTimer = UI.showToast(ui, msg);
}

/** 刷新 HUD（带本局主题显示） */
function refreshHud(): void {
  const theme = getTheme(state.themeId);
  UI.updateHud(ui, player, state.floorNum, state.bestFloor, state.boss, Boolean(state.dungeon?.isBossFloor), { name: theme.name, color: theme.color });
}

// ============================================================
// 每帧更新
// ============================================================
function combatCtx(): CombatContext {
  return {
    dungeon: state.dungeon!,
    player,
    enemies: state.enemies,
    projectiles: state.projectiles,
    pickups: state.pickups,
    fx,
    hitFlash,
    lastHitSource: state.lastHitSource,
    bouncy: hasModifier(state.dungeon?.modifier, 'bouncy'),
    brittle: hasModifier(state.dungeon?.modifier, 'brittle'),
    greed: hasModifier(state.dungeon?.modifier, 'greed'),
    onDeath: die,
    onKillBoss: () => {
      showToast('守卫倒下了，楼梯解除封印');
      addText(fx, state.boss?.x ?? 0, (state.boss?.y ?? 0) - 16, 'SECURED', '#6fe3b4');
    },
    onSpawn: (e) => deferredSpawns.push(e),
  };
}

function startDash(): void {
  if (state.mode !== 'playing') return;
  if (hasModifier(state.dungeon?.modifier, 'noDash')) return; // 禁足：本层无法冲刺
  if (player.dashCd > 0 || player.dashTimer > 0) return;
  player.dashTimer = 0.16;
  player.dashCd = player.stats.dashCdMax;
  player.dashDirX = Math.cos(player.angle);
  player.dashDirY = Math.sin(player.angle);
  AudioFX.dash();
}

/** 角色专属技能（Q 键），带冷却 */
function useSpecial(): void {
  if (state.mode !== 'playing' || !state.dungeon) return;
  if (player.specialCd > 0) return;
  const ch = CHARACTER_BY_ID[player.charId];
  if (!ch) return;
  const special = ch.special;
  const d = state.dungeon;
  const c = combatCtx();

  switch (special.id) {
    case 'blink': {
      // 朝瞄准方向瞬移，落在最近的可站立处
      const dist = 46;
      const tx = player.x + Math.cos(player.angle) * dist;
      const ty = player.y + Math.sin(player.angle) * dist;
      const oldX = player.x, oldY = player.y;
      player.x = tx; player.y = ty;
      if (collidesBox(d, player)) { player.x = oldX; player.y = oldY; }
      spawnParticles(fx, oldX, oldY, ch.color, 12);
      spawnParticles(fx, player.x, player.y, ch.color, 12);
      player.invuln = Math.max(player.invuln, 0.3);
      AudioFX.dash();
      break;
    }
    case 'bulwark': {
      player.invuln = Math.max(player.invuln, 1.4);
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (dist(player.x, player.y, e.x, e.y) < 34) {
          const a = Math.atan2(e.y - player.y, e.x - player.x);
          e.kx += Math.cos(a) * 160;
          e.ky += Math.sin(a) * 160;
        }
      }
      shake(fx, 0.3, 4);
      spawnParticles(fx, player.x, player.y, ch.color, 16);
      AudioFX.tone(220, 0.2, 'sine', 0.05, 120);
      break;
    }
    case 'drain': {
      for (const e of state.enemies) {
        if (e.dead) continue;
        const dd = dist(player.x, player.y, e.x, e.y);
        if (dd < 70) {
          e.hp -= 8;
          e.flash = 0.12;
          if (e.hp <= 0) e.dead = true;
          player.hp = Math.min(player.maxHp, player.hp + 1);
          addText(fx, e.x, e.y - e.r - 4, '+', '#b48cff');
        }
      }
      spawnParticles(fx, player.x, player.y, '#b48cff', 18);
      AudioFX.tone(300, 0.25, 'sawtooth', 0.04, 200);
      break;
    }
    case 'volley': {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        swingArcAt(a);
      }
      spawnParticles(fx, player.x, player.y, ch.color, 14);
      AudioFX.tone(520, 0.15, 'square', 0.04, 160);
      break;
    }
    case 'rage': {
      player.rageTimer = 4;
      player.stats.damage *= 1.6;
      addText(fx, player.x, player.y - 14, 'RAGE!', '#ff8a5c');
      AudioFX.tone(160, 0.3, 'sawtooth', 0.05, 120);
      break;
    }
  }
  player.specialCd = special.cooldown;
  void c;
}

/** 以某个角度发起一次不消耗冷却的挥砍（技能用） */
function swingArcAt(angle: number): void {
  const p = player;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const dd = dist(p.x, p.y, e.x, e.y);
    if (dd > p.stats.range + e.r) continue;
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    // 复用 combat 的角度判断逻辑
    let diff = a - angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 0.5) continue;
    const crit = Math.random() < p.stats.crit;
    const dmg = p.stats.damage * (crit ? p.stats.critMult : 1);
    e.hp -= dmg;
    e.flash = 0.12;
    addText(fx, e.x + rand(-3, 3), e.y - e.r - 4, String(Math.round(dmg)), crit ? '#f2c14e' : '#ffffff');
    spawnParticles(fx, e.x, e.y, e.color, 4);
    if (e.hp <= 0) e.dead = true;
  }
}

function updatePlayer(dt: number): void {
  player.attackCd = Math.max(0, player.attackCd - dt);
  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.dashCd = Math.max(0, player.dashCd - dt);
  player.invuln = Math.max(0, player.invuln - dt);
  player.specialCd = Math.max(0, player.specialCd - dt);
  if (player.rageTimer > 0) {
    player.rageTimer -= dt;
    if (player.rageTimer <= 0) {
      // 狂怒结束：重新计算以还原攻击力
      recompute(player);
    }
  }

  let ix = 0;
  let iy = 0;
  if (isDown('a') || isDown('arrowleft')) ix -= 1;
  if (isDown('d') || isDown('arrowright')) ix += 1;
  if (isDown('w') || isDown('arrowup')) iy -= 1;
  if (isDown('s') || isDown('arrowdown')) iy += 1;
  const len = Math.hypot(ix, iy);
  if (len > 0) { ix /= len; iy /= len; player.moving = true; }
  else { player.moving = false; }

  // 朝向：默认跟随鼠标；纯键盘玩家（鼠标从未移动）则按移动方向瞄准
  if (mouse.active || !player.moving) {
    player.angle = Math.atan2(mouse.y + cam.y - player.y, mouse.x + cam.x - player.x);
  } else {
    player.angle = Math.atan2(iy, ix);
  }

  let speed = player.stats.moveSpeed;
  let mx = ix;
  let my = iy;
  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    speed = player.stats.moveSpeed * 3.4;
    mx = player.dashDirX;
    my = player.dashDirY;
    if (Math.random() < 0.5) {
      fx.particles.push({ x: player.x, y: player.y, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.25, maxLife: 0.25, color: '#6fd6ff', size: 2 });
    }
    // 冲刺残影
    if (Math.random() < 0.7) {
      fx.rings.push({ x: player.x, y: player.y, r: 3, maxR: 8, color: '#6fd6ff', life: 0.18, maxLife: 0.18 });
    }
  }
  if (player.moving) player.walkT += dt * 12;

  // 撞墙反弹修饰：角色撞墙也会弹开
  if (hasModifier(state.dungeon?.modifier, 'bouncy')) {
    const mv = moveBox(state.dungeon!, player, mx * speed * dt + player.bounceX * dt, my * speed * dt + player.bounceY * dt);
    if (mv.hitX) player.bounceX = -Math.sign(mx || player.bounceX) * Math.abs(player.bounceX || speed * 0.9);
    if (mv.hitY) player.bounceY = -Math.sign(my || player.bounceY) * Math.abs(player.bounceY || speed * 0.9);
    player.bounceX *= Math.pow(0.02, dt);
    player.bounceY *= Math.pow(0.02, dt);
  } else {
    moveBox(state.dungeon!, player, mx * speed * dt, my * speed * dt);
    player.bounceX = 0;
    player.bounceY = 0;
  }

  if (mouse.down || isDown('j') || isDown('space')) playerAttack(combatCtx());
}

function update(dt: number): void {
  state.time += dt;
  if (state.toastTimer > 0) {
    state.toastTimer -= dt;
    if (state.toastTimer <= 0) UI.hideToast(ui);
  }
  if (state.mode !== 'playing' || !state.dungeon) return;

  // 顿帧：命中瞬间冻结世界，只推进顿帧计时，营造打击的“重量”
  if (fx.hitstop > 0) {
    fx.hitstop = Math.max(0, fx.hitstop - dt);
    return;
  }

  state.runTime += dt;
  updatePlayer(dt);

  const ctxCombat = combatCtx();
  const mod = state.dungeon.modifier;
  state.enemies = updateEnemies(state.enemies, {
    dungeon: state.dungeon,
    player,
    dt,
    projectiles: state.projectiles,
    bouncy: hasModifier(mod, 'bouncy'),
    frenzy: hasModifier(mod, 'frenzy'),
    lowgrav: hasModifier(mod, 'lowgrav'),
    onContact: (e) => {
      state.lastHitSource = e;
      hurtPlayer(ctxCombat, e.dmg);
    },
    onShoot: (x, y, nx, ny, speed, dmg, color) => {
      state.projectiles.push({
        x, y, vx: nx * speed, vy: ny * speed, r: 3, dmg, color, life: 4, dead: false,
        bouncesLeft: hasModifier(state.dungeon?.modifier, 'mirror') ? 1 : 0,
      });
    },
    onSpawn: (e) => deferredSpawns.push(e),
  });
  if (state.boss && state.boss.dead) state.boss = null;

  // 并入本帧延迟生成的敌人
  if (deferredSpawns.length) {
    state.enemies.push(...deferredSpawns);
    deferredSpawns = [];
  }

  updateProjectiles(ctxCombat, dt);
  updatePickups(ctxCombat, dt);
  updateEffects(fx, dt);
  state.hitFlash = hitFlash.value = Math.max(0, hitFlash.value - dt);

  updateCamera(player.x, player.y);
  refreshHud();
}

function draw(): void {
  if (!state.dungeon) {
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    ctx.fillStyle = '#05040a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    return;
  }
  render(ctx, {
    dungeon: state.dungeon,
    cam,
    player,
    boss: state.boss,
    enemies: state.enemies,
    projectiles: state.projectiles,
    pickups: state.pickups,
    particles: fx.particles,
    texts: fx.texts,
    rings: fx.rings,
    time: state.time,
    shakeT: fx.shakeT,
    shakeMag: fx.shakeMag,
    hitFlash: hitFlash.value,
    scale: RENDER_SCALE,
    viewW: VIEW_W,
    viewH: VIEW_H,
    rand: (a, b) => a + Math.random() * (b - a),
  });
}

// ============================================================
// 主循环
// ============================================================
let last = performance.now();
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
}

ui.startBtn.addEventListener('click', startRun);
ui.restartBtn.addEventListener('click', startRun);
ui.muteBtn.addEventListener('click', toggleMute);
ui.bestText.textContent = '最佳 ' + state.bestFloor;

// 角色选择界面
function refreshCharacterList(): void {
  UI.renderCharacters(
    ui,
    CHARACTERS.map((c) => ({
      id: c.id, name: c.name, tagline: c.tagline, color: c.color,
      specialName: c.special.name, specialDesc: c.special.desc,
    })),
    selectedCharacter,
    (id) => {
      selectedCharacter = id;
      refreshCharacterList();
      persistMeta();
      AudioFX.tone(520, 0.06, 'square', 0.03, 80);
    },
  );
}
refreshCharacterList();

// 存档槽位列表
function refreshSlots(): void {
  const slots = listSlots().map((r) =>
    r
      ? {
          slot: 0,
          floor: r.floorNum,
          characterName: CHARACTER_BY_ID[r.characterId]?.name ?? r.characterId,
          time: `${Math.floor(r.runTime / 60)}:${String(Math.floor(r.runTime % 60)).padStart(2, '0')}`,
        }
      : null,
  );
  UI.renderSlots(
    ui,
    slots,
    (slot) => {
      if (continueRun(slot)) refreshSlots();
    },
    (slot) => {
      clearRun(slot);
      refreshSlots();
      showToast(`已删除槽位 ${slot + 1}`);
    },
  );
}
refreshSlots();

// 设置界面
function refreshSettings(): void {
  UI.renderSettings(ui, settings);
}
ui.settingsBtn.addEventListener('click', () => {
  refreshSettings();
  UI.showScreen(ui, ui.settingsScreen);
});
ui.settingsCloseBtn.addEventListener('click', () => {
  UI.showScreen(ui, ui.titleScreen);
  persistMeta();
});
ui.volumeRange.addEventListener('input', () => {
  settings.volume = Number(ui.volumeRange.value) / 100;
  ui.volumeVal.textContent = Math.round(settings.volume * 100) + '%';
  AudioFX.volume = settings.sfxVolume * settings.volume;
});
ui.sfxRange.addEventListener('input', () => {
  settings.sfxVolume = Number(ui.sfxRange.value) / 100;
  ui.sfxVal.textContent = Math.round(settings.sfxVolume * 100) + '%';
  AudioFX.volume = settings.sfxVolume * settings.volume;
  AudioFX.tone(520, 0.06, 'square', 0.04, 100);
});
ui.hintsToggle.addEventListener('change', () => {
  settings.showHints = ui.hintsToggle.checked;
  persistMeta();
});
ui.clearSavesBtn.addEventListener('click', () => {
  clearAllRuns();
  refreshSlots();
  showToast('已清除所有存档');
});

// 图鉴
let codexTab = 'weapons';
let codexReturnTo: 'title' | 'pause' = 'title';
function renderCodex(): void {
  UI.renderCodex(ui, buildCodex(), codexTab, (id) => {
    codexTab = id;
    renderCodex();
  });
}
function openCodex(from: 'title' | 'pause'): void {
  codexReturnTo = from;
  renderCodex();
  UI.showScreen(ui, ui.codexScreen);
}
function closeCodex(): void {
  UI.showScreen(ui, codexReturnTo === 'pause' ? ui.pauseScreen : ui.titleScreen);
}
ui.codexBtn.addEventListener('click', () => openCodex('title'));
ui.pauseCodexBtn.addEventListener('click', () => openCodex('pause'));
ui.saveQuitBtn.addEventListener('click', () => {
  // 保存当前进度并回到标题界面
  if (currentSlot >= 0) saveRun(currentSlot, player, state.floorNum, state.kills, state.runTime, state.themeId);
  state.mode = 'title';
  refreshSlots();
  UI.showScreen(ui, ui.titleScreen);
  showToast('本局已保存，可随时继续');
});
ui.codexCloseBtn.addEventListener('click', closeCodex);

AudioFX.volume = settings.sfxVolume * settings.volume;
UI.setMuteVisual(ui, AudioFX.muted);

requestAnimationFrame(frame);

// 供测试/调试使用（仅当页面预先设置 window.__PD_DEBUG__ = true）
interface DebugApi {
  startRun: typeof startRun;
  nextFloor: typeof nextFloor;
  openShop: typeof openShop;
  closeShop: typeof closeShop;
  renderShop: typeof renderShop;
  buyItem: (i: number) => boolean;
  hurtPlayer: (dmg: number) => void;
  interact: typeof interact;
  collides: (e: { x: number; y: number; w: number; h: number }) => boolean;
  step: (dt: number) => void;
  keys: typeof keys;
  mouse: Mouse;
  setFloor: (n: number) => void;
  state: () => GameState & { player: Player };
  triggerEvent: () => void;
  grantRelic: (id: string) => void;
  spawnEnemy: (kind: 'slime' | 'bat' | 'caster' | 'brute' | 'charger' | 'splitter', x: number, y: number) => void;
  setModifier: (id: string | null) => void;
  dash: () => void;
  setCharacter: (id: string) => void;
  setPlayerCharacter: (id: string) => void;
  useSpecial: () => void;
  setWeapon: (id: string) => void;
  continueRun: (slot: number) => boolean;
  hasRun: (slot: number) => boolean;
  saveMeta: (m: { bestFloor: number; selectedCharacter: string; settings: Settings }) => void;
  loadMeta: () => { bestFloor: number; selectedCharacter: string; settings: Settings };
  currentSlot: () => number;
  showTitle: () => void;
  codex: () => ReturnType<typeof buildCodex>;
}

declare global {
  interface Window {
    __PD_DEBUG__?: boolean | DebugApi;
  }
}

if (typeof window !== 'undefined' && window.__PD_DEBUG__ === true) {
  window.__PD_DEBUG__ = {
    startRun, nextFloor, openShop, closeShop, renderShop,
    buyItem: (i: number) => buyItem(player, state.shopItems[i]),
    hurtPlayer: (dmg: number) => hurtPlayer(combatCtx(), dmg),
    interact,
    collides: (e) => collidesBox(state.dungeon!, e),
    step: (dt) => { update(dt); draw(); },
    keys,
    mouse,
    setFloor: (n) => { state.floorNum = n; },
    state: () => ({ ...state, player }),
    triggerEvent,
    grantRelic: (id: string) => { grantRelic(player, id); recompute(player); },
    spawnEnemy: (kind, x, y) => { state.enemies.push(makeEnemy(kind, x, y, 1, false)); },
    setModifier: (id: string | null) => {
      forcedModifier = id;
      if (!state.dungeon) return;
      state.dungeon.modifier = id ? (MODIFIERS[id] ?? null) : null;
    },
    dash: startDash,
    setCharacter: (id: string) => { selectedCharacter = id; },
    setPlayerCharacter: (id: string) => { player.charId = id; recompute(player); },
    useSpecial,
    setWeapon: (id: string) => { player.weaponId = id; recompute(player); },
    continueRun,
    hasRun,
    saveMeta,
    loadMeta,
    currentSlot: () => currentSlot,
    showTitle: () => { state.mode = 'title'; refreshSlots(); UI.showScreen(ui, ui.titleScreen); },
    codex: buildCodex,
  };
}

// 避免未使用告警（保留导出供未来使用）
export { player, state, anyDown, clamp, MAP_W, MAP_H };
