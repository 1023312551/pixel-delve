/* 深潜 · 像素肉鸽
 * 单文件前端游戏：地牢生成 / 近战 / 冲刺 / 敌人 AI / Boss / 祭坛升级
 */
(() => {
  'use strict';

  // ============================================================
  // 常量与工具
  // ============================================================
  const VIEW_W = 384;
  const VIEW_H = 216;
  const TILE = 12;
  const MAP_W = 44;
  const MAP_H = 30;
  const BOSS_EVERY = 5;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const angleDiff = (a, b) => {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  const hash2 = (x, y) => {
    let h = x * 374761393 + y * 668265263;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  };

  // ============================================================
  // 画布
  // ============================================================
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const $ = (id) => document.getElementById(id);
  const ui = {
    hearts: $('hearts'), charms: $('charms'),
    floorText: $('floorText'), weaponText: $('weaponText'),
    coinText: $('coinText'), bestText: $('bestText'), muteBtn: $('muteBtn'),
    bossBar: $('bossBar'), bossName: $('bossName'), bossFill: $('bossFill'),
    toast: $('toast'), overlay: $('overlay'),
    titleScreen: $('titleScreen'), deathScreen: $('deathScreen'),
    pauseScreen: $('pauseScreen'), shopScreen: $('shopScreen'),
    deathStats: $('deathStats'), shopList: $('shopList'), shopCoins: $('shopCoins'),
    startBtn: $('startBtn'), restartBtn: $('restartBtn'),
  };

  // ============================================================
  // 音效（WebAudio 小合成器）
  // ============================================================
  const AudioFX = {
    muted: false,
    ac: null,
    ensure() {
      if (!this.ac) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this.ac = new AC();
        } catch (_) { this.ac = null; }
      }
      if (this.ac && this.ac.state === 'suspended') this.ac.resume();
    },
    tone(freq, dur, type = 'square', vol = 0.035, slide = 0) {
      if (this.muted) return;
      this.ensure();
      const ac = this.ac;
      if (!ac) return;
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },
    swing() { this.tone(320, 0.06, 'triangle', 0.03, -160); },
    hit() { this.tone(180, 0.06, 'square', 0.04, -100); },
    crit() { this.tone(520, 0.09, 'square', 0.045, -260); },
    kill() { this.tone(140, 0.12, 'sawtooth', 0.04, -90); },
    hurt() { this.tone(120, 0.18, 'sawtooth', 0.06, -60); },
    dash() { this.tone(480, 0.08, 'sine', 0.03, 260); },
    coin() { this.tone(880, 0.05, 'square', 0.03, 220); },
    heart() { this.tone(660, 0.1, 'triangle', 0.04, 220); },
    buy() { this.tone(520, 0.1, 'triangle', 0.05, 260); },
    deny() { this.tone(160, 0.12, 'square', 0.04, -40); },
    stairs() { this.tone(300, 0.18, 'sine', 0.04, 300); },
    boss() { this.tone(90, 0.4, 'sawtooth', 0.05, -30); },
    death() { this.tone(200, 0.5, 'sawtooth', 0.06, -150); },
  };

  // ============================================================
  // 输入
  // ============================================================
  const keys = new Set();
  const key = (e) => (e.key === ' ' ? 'space' : e.key.toLowerCase());

  // 鼠标：位置用画布内坐标（与渲染分辨率一致），左键攻击，按住持续攻击
  const mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false };

  function updateMouseFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    mouse.x = ((e.clientX - r.left) / r.width) * VIEW_W;
    mouse.y = ((e.clientY - r.top) / r.height) * VIEW_H;
  }

  canvas.addEventListener('mousemove', updateMouseFromEvent);
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    updateMouseFromEvent(e);
    mouse.down = true;
    if (mode === 'playing') tryAttack();
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mouseleave', () => { mouse.down = false; });

  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'space'].includes(k)) e.preventDefault();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) keys.add(k);
    keys.add(k);

    if (k === 'm') toggleMute();
    if (k === 'escape') onEscape();
    if (k === 'p' && (mode === 'playing' || mode === 'paused')) togglePause();
    if (k === 'e') interact();
    if (k === 'k' || k === 'shift') startDash();
    if (k === 'r' && mode === 'dead') restartRun();
    if (k === 'enter' && mode === 'title') startRun();
  });
  window.addEventListener('keyup', (e) => keys.delete(key(e)));
  window.addEventListener('blur', () => {
    keys.clear();
    if (mode === 'playing') togglePause();
  });

  // ============================================================
  // 全局状态
  // ============================================================
  let mode = 'title'; // title | playing | paused | shop | dead
  let dungeon = null;
  let boss = null;
  let enemies = [];
  let projectiles = [];
  let particles = [];
  let pickups = [];
  let texts = [];
  let floorNum = 1;
  let kills = 0;
  let runTime = 0;
  let time = 0;
  let shakeT = 0;
  let shakeMag = 0;
  let hitFlash = 0;
  let lastHitSource = null;
  let shopItems = [];
  let bestFloor = 0;
  let toastTimer = 0;

  try { bestFloor = Number(localStorage.getItem('pixeldelve.best') || 0) || 0; } catch (_) { bestFloor = 0; }

  const cam = { x: 0, y: 0 };

  // ============================================================
  // 玩家与成长
  // ============================================================
  const WEAPONS = ['短剑', '长剑', '锯齿刃', '裂隙之刃', '深渊之牙'];

  const CHARM_META = {
    sharp:    { name: '锋利符文', glyph: '⚔', color: '#ff9b6b', desc: '攻击力 +5' },
    swift:    { name: '迅捷符文', glyph: '»', color: '#6fe3b4', desc: '攻击速度 +20%' },
    wind:     { name: '疾风符文', glyph: '➤', color: '#6fd6ff', desc: '移动速度 +12%' },
    vitality: { name: '生命符文', glyph: '♥', color: '#ff6b6b', desc: '生命上限 +1 颗心并回满' },
    leech:    { name: '汲取符文', glyph: '☽', color: '#b48cff', desc: '每次命中回复少量生命' },
    crit:     { name: '暴击符文', glyph: '✦', color: '#f2c14e', desc: '暴击率 +12%' },
    reach:    { name: '延展符文', glyph: '↔', color: '#6fd6ff', desc: '攻击距离 +4' },
    dash:     { name: '疾行符文', glyph: '≫', color: '#6fe3b4', desc: '冲刺冷却 -22%' },
    magnet:   { name: '磁石符文', glyph: '◎', color: '#f2c14e', desc: '拾取范围 +22' },
    thorns:   { name: '荆棘符文', glyph: '✸', color: '#ff9b6b', desc: '接触你的敌人受到 6 伤害' },
  };
  const CHARM_ORDER = Object.keys(CHARM_META);

  const player = {
    x: 0, y: 0, w: 7, h: 9,
    hp: 6, maxHp: 6,
    coins: 0,
    charms: {},
    weaponTier: 0,
    angle: Math.PI / 2,
    attackCd: 0, attackTimer: 0, swingAngle: 0,
    dashCd: 0, dashTimer: 0, dashDirX: 0, dashDirY: 1,
    invuln: 0,
    walkT: 0, moving: false,
    stats: {},
  };

  function recompute() {
    const c = player.charms;
    const n = (id) => c[id] || 0;
    const s = player.stats;
    // 生命以“半颗心”为单位：3 颗心 = 6。生命符文每层 +1 颗心。
    s.maxHp = 6 + n('vitality') * 2;
    s.damage = 12 + n('sharp') * 5 + player.weaponTier * 6;
    s.attackSpeed = 3.4 * (1 + n('swift') * 0.2);
    s.range = 20 + player.weaponTier * 2 + n('reach') * 4;
    s.crit = 0.05 + n('crit') * 0.12;
    s.lifesteal = n('leech') * 0.5;
    s.moveSpeed = 90 * (1 + n('wind') * 0.12);
    s.magnet = 14 + n('magnet') * 22;
    s.thorns = n('thorns') * 6;
    s.dashCdMax = 0.85 * Math.pow(0.78, n('dash'));
    player.maxHp = s.maxHp;
    player.hp = Math.min(player.hp, player.maxHp);
  }

  // ============================================================
  // 地牢生成
  // ============================================================
  function roomsOverlap(a, b, pad) {
    return a.x - pad < b.x + b.w && a.x + a.w + pad > b.x &&
           a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
  }

  function generateFloor() {
    const map = new Uint8Array(MAP_W * MAP_H); // 0 = 墙, 1 = 地
    const rooms = [];

    for (let attempt = 0; attempt < 80 && rooms.length < 9; attempt++) {
      const w = randInt(5, 9);
      const h = randInt(4, 7);
      const x = randInt(1, MAP_W - w - 2);
      const y = randInt(1, MAP_H - h - 2);
      const room = { x, y, w, h };
      if (rooms.some((o) => roomsOverlap(room, o, 1))) continue;
      rooms.push(room);
    }

    const carve = (x, y) => {
      if (x > 0 && y > 0 && x < MAP_W - 1 && y < MAP_H - 1) map[y * MAP_W + x] = 1;
    };

    for (const r of rooms) {
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) carve(x, y);
      }
    }

    const corridor = (ax, ay, bx, by) => {
      const midX = Math.floor((ax + bx) / 2);
      for (let x = Math.min(ax, midX); x <= Math.max(ax, midX); x++) { carve(x, ay); carve(x, ay + 1); }
      for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) { carve(midX, y); carve(midX + 1, y); }
      for (let x = Math.min(midX, bx); x <= Math.max(midX, bx); x++) { carve(x, by); carve(x, by + 1); }
    };

    for (let i = 1; i < rooms.length; i++) {
      const a = rooms[i - 1], b = rooms[i];
      corridor(
        Math.floor(a.x + a.w / 2), Math.floor(a.y + a.h / 2),
        Math.floor(b.x + b.w / 2), Math.floor(b.y + b.h / 2),
      );
    }
    if (rooms.length > 2) {
      const a = rooms[rooms.length - 1], b = rooms[0];
      corridor(Math.floor(a.x + a.w / 2), Math.floor(a.y + a.h / 2),
               Math.floor(b.x + b.w / 2), Math.floor(b.y + b.h / 2));
    }

    const centerOf = (r) => ({ x: (r.x + r.w / 2) * TILE, y: (r.y + r.h / 2) * TILE });
    const startRoom = rooms[0];
    const start = centerOf(startRoom);

    let stairsRoom = rooms[rooms.length - 1];
    let bestD = -1;
    for (const r of rooms) {
      const c = centerOf(r);
      const d = dist(c.x, c.y, start.x, start.y);
      if (d > bestD) { bestD = d; stairsRoom = r; }
    }
    const stairs = centerOf(stairsRoom);

    const altarCandidates = rooms.filter((r) => r !== startRoom && r !== stairsRoom);
    const altarRoom = altarCandidates.length ? pick(altarCandidates) : null;
    let altar = altarRoom ? centerOf(altarRoom) : null;
    if (altar && Math.abs(altar.x - stairs.x) < 20 && Math.abs(altar.y - stairs.y) < 20) {
      altar = { x: altar.x + TILE * 2, y: altar.y };
    }

    dungeon = {
      map, rooms, start, stairs, altar,
      isBossFloor: floorNum % BOSS_EVERY === 0,
    };
    boss = null;
    enemies = [];
    projectiles = [];
    particles = [];
    pickups = [];
    texts = [];

    player.x = start.x;
    player.y = start.y;

    spawnEnemies(startRoom, stairsRoom);
    scatterCoins();
  }

  function tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return 0;
    return dungeon.map[ty * MAP_W + tx];
  }

  function randomPointInRoom(r) {
    const x = rand(r.x + 1, r.x + r.w - 1) * TILE;
    const y = rand(r.y + 1, r.y + r.h - 1) * TILE;
    return { x, y };
  }

  // 伤害以“半颗心”为单位：小怪 1（半颗），Boss 2（一整颗）
  const ENEMY_DEFS = {
    slime:  { hp: 18, speed: 26, r: 5, dmg: 1, coin: 2, color: '#5fd68a', minFloor: 1 },
    bat:    { hp: 12, speed: 54, r: 4, dmg: 1, coin: 2, color: '#b48cff', minFloor: 2 },
    caster: { hp: 22, speed: 28, r: 5, dmg: 1, coin: 4, color: '#ff7bd5', minFloor: 3 },
    brute:  { hp: 46, speed: 20, r: 7, dmg: 1, coin: 6, color: '#ff8a5c', minFloor: 4 },
  };

  function spawnEnemies(startRoom, stairsRoom) {
    const hpMult = 1 + (floorNum - 1) * 0.22;
    const pool = Object.keys(ENEMY_DEFS).filter((k) => ENEMY_DEFS[k].minFloor <= floorNum);

    for (const room of dungeon.rooms) {
      if (room === startRoom) continue;
      const isStairsRoom = room === stairsRoom;
      let count = clamp(Math.floor((room.w * room.h) / 20) + 1, 1, 4);
      if (dungeon.isBossFloor) count = Math.max(1, count - 2);
      if (isStairsRoom && dungeon.isBossFloor) count = 1;

      for (let i = 0; i < count; i++) {
        const p = randomPointInRoom(room);
        const kind = pick(pool);
        const def = ENEMY_DEFS[kind];
        enemies.push({ kind, x: p.x, y: p.y, r: def.r, color: def.color,
          hp: def.hp * hpMult, maxHp: def.hp * hpMult, speed: def.speed,
          dmg: def.dmg, coin: def.coin,
          flash: 0, kx: 0, ky: 0, t: rand(0, 10), shootCd: rand(1, 2.4), dead: false, isBoss: false });
      }
    }

    if (dungeon.isBossFloor) {
      const p = { x: dungeon.stairs.x, y: dungeon.stairs.y - TILE * 2 };
      boss = {
        kind: 'boss', isBoss: true, x: p.x, y: p.y, r: 10, color: '#ff4d6d',
        hp: 110 * hpMult, maxHp: 110 * hpMult, speed: 24, dmg: 2, coin: 25,
        flash: 0, kx: 0, ky: 0, t: 0, state: 'chase', timer: 1.6, chargeX: 0, chargeY: 0,
        dead: false,
      };
      enemies.push(boss);
      AudioFX.boss();
    }
  }

  function scatterCoins() {
    for (let i = 0; i < 3 + floorNum; i++) {
      const room = pick(dungeon.rooms);
      const p = randomPointInRoom(room);
      pickups.push({ kind: 'coin', x: p.x, y: p.y, value: randInt(1, 2), vy: 0, bob: rand(0, 6) });
    }
  }

  // ============================================================
  // 碰撞与移动
  // ============================================================
  function isWall(px, py) {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    return tileAt(tx, ty) === 0;
  }

  function collides(e) {
    const hw = e.w / 2, hh = e.h / 2;
    const x0 = e.x - hw, x1 = e.x + hw - 0.01;
    const y0 = e.y - hh, y1 = e.y + hh - 0.01;
    return isWall(x0, y0) || isWall(x1, y0) || isWall(x0, y1) || isWall(x1, y1) ||
           isWall((x0 + x1) / 2, y0) || isWall((x0 + x1) / 2, y1) ||
           isWall(x0, (y0 + y1) / 2) || isWall(x1, (y0 + y1) / 2);
  }

  function moveEntity(e, dx, dy) {
    if (dx) { e.x += dx; if (collides(e)) e.x -= dx; }
    if (dy) { e.y += dy; if (collides(e)) e.y -= dy; }
  }

  function circleRadius(e) { return e.r; }

  function collidesCircle(e) {
    const r = e.r;
    return isWall(e.x - r, e.y) || isWall(e.x + r, e.y) ||
           isWall(e.x, e.y - r) || isWall(e.x, e.y + r) ||
           isWall(e.x - r * 0.7, e.y - r * 0.7) || isWall(e.x + r * 0.7, e.y - r * 0.7) ||
           isWall(e.x - r * 0.7, e.y + r * 0.7) || isWall(e.x + r * 0.7, e.y + r * 0.7);
  }

  function moveCircle(e, dx, dy) {
    if (dx) { e.x += dx; if (collidesCircle(e)) e.x -= dx; }
    if (dy) { e.y += dy; if (collidesCircle(e)) e.y -= dy; }
  }

  function updateCamera() {
    cam.x = clamp(player.x - VIEW_W / 2, 0, MAP_W * TILE - VIEW_W);
    cam.y = clamp(player.y - VIEW_H / 2, 0, MAP_H * TILE - VIEW_H);
  }

  // ============================================================
  // 特效
  // ============================================================
  function shake(t, mag) {
    shakeT = Math.max(shakeT, t);
    shakeMag = Math.max(shakeMag, mag);
  }

  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(20, 90);
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(0.2, 0.5), maxLife: 0.5, color, size: randInt(1, 2) });
    }
  }

  function addText(x, y, str, color) {
    texts.push({ x, y, str, color, life: 0.8, maxLife: 0.8 });
  }

  function showToast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.add('show');
    toastTimer = 1.6;
  }

  // ============================================================
  // 玩家行为
  // ============================================================
  function startDash() {
    if (mode !== 'playing') return;
    const p = player;
    if (p.dashCd > 0 || p.dashTimer > 0) return;
    p.dashTimer = 0.16;
    p.dashCd = p.stats.dashCdMax;
    p.dashDirX = Math.cos(p.angle);
    p.dashDirY = Math.sin(p.angle);
    AudioFX.dash();
    for (let i = 0; i < 6; i++) {
      particles.push({ x: p.x, y: p.y, vx: rand(-30, 30), vy: rand(-30, 30),
        life: 0.3, maxLife: 0.3, color: '#6fd6ff', size: 2 });
    }
  }

  function tryAttack() {
    const p = player;
    if (p.attackCd > 0 || p.dashTimer > 0) return;
    p.attackCd = 1 / p.stats.attackSpeed;
    p.attackTimer = 0.16;
    p.swingAngle = p.angle;
    AudioFX.swing();

    for (const e of enemies) {
      if (e.dead) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d > p.stats.range + e.r) continue;
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      if (Math.abs(angleDiff(a, p.angle)) > 1.2) continue;
      const crit = Math.random() < p.stats.crit;
      const dmg = p.stats.damage * (crit ? 2 : 1) * rand(0.9, 1.1);
      hitEnemy(e, dmg, crit);
      if (p.stats.lifesteal > 0) {
        p.hp = Math.min(p.maxHp, p.hp + p.stats.lifesteal);
      }
    }

    // 攻击可以斩落敌人的弹幕
    for (const pr of projectiles) {
      if (pr.dead) continue;
      const d = dist(p.x, p.y, pr.x, pr.y);
      if (d > p.stats.range + 4) continue;
      const a = Math.atan2(pr.y - p.y, pr.x - p.x);
      if (Math.abs(angleDiff(a, p.angle)) > 1.2) continue;
      pr.dead = true;
      spawnParticles(pr.x, pr.y, pr.color, 3);
    }
  }

  function hitEnemy(e, dmg, crit) {
    e.hp -= dmg;
    e.flash = 0.12;
    const a = Math.atan2(e.y - player.y, e.x - player.x);
    const kb = e.isBoss ? 10 : 46;
    e.kx += Math.cos(a) * kb;
    e.ky += Math.sin(a) * kb;
    addText(e.x + rand(-3, 3), e.y - e.r - 4, (crit ? '✦' : '') + Math.round(dmg), crit ? '#f2c14e' : '#ffffff');
    spawnParticles(e.x, e.y, e.color, crit ? 7 : 4);
    if (crit) AudioFX.crit(); else AudioFX.hit();
    if (e.hp <= 0) killEnemy(e);
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    kills++;
    spawnParticles(e.x, e.y, e.color, e.isBoss ? 40 : 10);
    AudioFX.kill();
    shake(e.isBoss ? 0.5 : 0.08, e.isBoss ? 5 : 1.5);

    const coins = e.isBoss ? e.coin : Math.max(1, Math.round(e.coin * rand(0.7, 1.3)));
    for (let i = 0; i < (e.isBoss ? 8 : 1); i++) {
      pickups.push({ kind: 'coin', x: e.x + rand(-6, 6), y: e.y + rand(-6, 6),
        value: e.isBoss ? Math.ceil(coins / 8) : coins, vy: rand(-30, -10), bob: rand(0, 6) });
    }
    if (e.isBoss || Math.random() < 0.14) {
      pickups.push({ kind: 'heart', x: e.x, y: e.y, value: e.isBoss ? 2 : 1, vy: -28, bob: 0 });
    }
    if (e.isBoss) {
      showToast('守卫倒下了，楼梯解除封印');
      addText(e.x, e.y - 16, 'SECURED', '#6fe3b4');
    }
  }

  function hurtPlayer(dmg) {
    const p = player;
    if (mode !== 'playing' || p.invuln > 0 || p.dashTimer > 0) return;
    const heartLoss = dmg / 2; // dmg 以半颗心为单位
    p.hp -= dmg;
    p.invuln = 0.75;
    // 受击特效：强震屏 + 红色闪光 + 击退
    shake(0.35, dmg >= 2 ? 5 : 3.5);
    hitFlash = Math.max(hitFlash, dmg >= 2 ? 0.35 : 0.22);
    const away = Math.atan2(p.y - (lastHitSource?.y ?? p.y), p.x - (lastHitSource?.x ?? p.x));
    if (lastHitSource) {
      p.x += Math.cos(away) * 6;
      p.y += Math.sin(away) * 6;
    }
    AudioFX.hurt();
    spawnParticles(p.x, p.y, '#ff6b6b', 10);
    addText(p.x, p.y - 12, heartLoss >= 1 ? '♥ -1' : '♥ -½', '#ff8a8a');
    if (p.stats.thorns > 0) {
      for (const e of enemies) {
        if (!e.dead && dist(p.x, p.y, e.x, e.y) < 18) hitEnemy(e, p.stats.thorns, false);
      }
    }
    if (p.hp <= 0) { p.hp = 0; die(); }
    updateHud();
  }

  function die() {
    mode = 'dead';
    spawnParticles(player.x, player.y, '#b48cff', 30);
    AudioFX.death();
    if (floorNum > bestFloor) {
      bestFloor = floorNum;
      try { localStorage.setItem('pixeldelve.best', String(bestFloor)); } catch (_) { /* 忽略 */ }
    }
    const mm = Math.floor(runTime / 60);
    const ss = String(Math.floor(runTime % 60)).padStart(2, '0');
    ui.deathStats.innerHTML =
      `<div class="stat"><b>${floorNum}</b><span>层数</span></div>` +
      `<div class="stat"><b>${kills}</b><span>击杀</span></div>` +
      `<div class="stat"><b>${player.coins}</b><span>金币</span></div>` +
      `<div class="stat"><b>${WEAPONS[player.weaponTier]}</b><span>武器</span></div>` +
      `<div class="stat"><b>${mm}:${ss}</b><span>时间</span></div>` +
      `<div class="stat"><b>${bestFloor}</b><span>最佳</span></div>`;
    showScreen(ui.deathScreen);
    updateHud();
  }

  function interact() {
    if (!dungeon) return;
    if (mode === 'shop') { closeShop(); return; }
    if (mode !== 'playing') return;
    const s = dungeon.stairs;
    if (dist(player.x, player.y, s.x, s.y) < 15) {
      if (dungeon.isBossFloor && boss && !boss.dead) {
        showToast('守卫还活着，楼梯被封印');
        AudioFX.deny();
        return;
      }
      nextFloor();
      return;
    }
    if (dungeon.altar && dist(player.x, player.y, dungeon.altar.x, dungeon.altar.y) < 17) {
      openShop();
    }
  }

  function nextFloor() {
    floorNum++;
    // 下楼回复半颗心
    player.hp = Math.min(player.maxHp, player.hp + 1);
    AudioFX.stairs();
    generateFloor();
    showToast(`第 ${floorNum} 层` + (dungeon.isBossFloor ? ' · 守卫层' : ''));
    updateHud();
  }

  // ============================================================
  // 更新循环
  // ============================================================
  function updatePlayer(dt) {
    const p = player;
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);

    let ix = 0, iy = 0;
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
    if (keys.has('d') || keys.has('arrowright')) ix += 1;
    if (keys.has('w') || keys.has('arrowup')) iy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) iy += 1;
    const len = Math.hypot(ix, iy);
    if (len > 0) {
      ix /= len; iy /= len;
      p.moving = true;
    } else {
      p.moving = false;
    }

    // 朝向始终跟随鼠标（世界坐标 = 摄像机 + 画面坐标）
    p.angle = Math.atan2(mouse.y + cam.y - p.y, mouse.x + cam.x - p.x);

    let speed = p.stats.moveSpeed;
    let mx = ix, my = iy;
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      speed = p.stats.moveSpeed * 3.4;
      mx = p.dashDirX; my = p.dashDirY;
      if (Math.random() < 0.5) {
        particles.push({ x: p.x, y: p.y, vx: rand(-10, 10), vy: rand(-10, 10),
          life: 0.25, maxLife: 0.25, color: '#6fd6ff', size: 2 });
      }
    }
    if (p.moving) p.walkT += dt * 12;

    moveEntity(p, mx * speed * dt, my * speed * dt);

    // 左键按住持续攻击（键盘 J / 空格作为备用）
    if (mouse.down || keys.has('j') || keys.has('space')) tryAttack();
  }

  function updateEnemies(dt) {
    const p = player;
    for (const e of enemies) {
      if (e.dead) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.t += dt;

      // 击退
      if (Math.abs(e.kx) > 1 || Math.abs(e.ky) > 1) {
        moveCircle(e, e.kx * dt, e.ky * dt);
        e.kx *= 0.86;
        e.ky *= 0.86;
      }

      const dx = p.x - e.x, dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d, ny = dy / d;

      if (e.isBoss) {
        updateBoss(e, dt, nx, ny, d);
      } else if (e.kind === 'caster') {
        e.shootCd -= dt;
        let vx = 0, vy = 0;
        if (d < 105) { vx = -nx; vy = -ny; }
        else if (d > 150) { vx = nx; vy = ny; }
        else { vx = -ny * 0.6; vy = nx * 0.6; }
        moveCircle(e, vx * e.speed * dt, vy * e.speed * dt);
        if (e.shootCd <= 0 && d < 190) {
          e.shootCd = rand(1.9, 2.6);
          shootProjectile(e.x, e.y, nx, ny, 62, e.dmg, e.color);
          spawnParticles(e.x, e.y, e.color, 3);
        }
      } else if (e.kind === 'bat') {
        const wob = Math.sin(e.t * 7) * 0.8;
        const ax = nx * Math.cos(wob) - ny * Math.sin(wob);
        const ay = nx * Math.sin(wob) + ny * Math.cos(wob);
        moveCircle(e, ax * e.speed * dt, ay * e.speed * dt);
      } else {
        moveCircle(e, nx * e.speed * dt, ny * e.speed * dt);
      }

      // 接触伤害
      if (dist(p.x, p.y, e.x, e.y) < e.r + 4.5) { lastHitSource = e; hurtPlayer(e.dmg); }
    }
    enemies = enemies.filter((e) => !e.dead);
  }

  function updateBoss(e, dt, nx, ny, d) {
    e.timer -= dt;
    if (e.state === 'chase') {
      moveCircle(e, nx * e.speed * dt, ny * e.speed * dt);
      if (e.timer <= 0) {
        if (Math.random() < 0.5) {
          e.state = 'burstPrep';
          e.timer = 0.7;
        } else {
          e.state = 'telegraph';
          e.timer = 0.6;
        }
      }
    } else if (e.state === 'telegraph') {
      if (e.timer <= 0) {
        e.state = 'charge';
        e.chargeX = nx; e.chargeY = ny;
        e.timer = 0.42;
        AudioFX.dash();
      }
    } else if (e.state === 'charge') {
      moveCircle(e, e.chargeX * 170 * dt, e.chargeY * 170 * dt);
      if (Math.random() < 0.6) spawnParticles(e.x, e.y, e.color, 2);
      if (e.timer <= 0) { e.state = 'chase'; e.timer = rand(1.2, 2.0); }
    } else if (e.state === 'burstPrep') {
      if (e.timer <= 0) {
        const n = 12;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + e.t;
          shootProjectile(e.x, e.y, Math.cos(a), Math.sin(a), 52, Math.round(e.dmg * 0.6), '#ff7bd5');
        }
        AudioFX.hit();
        e.state = 'chase';
        e.timer = rand(1.3, 2.2);
      }
    }
  }

  function shootProjectile(x, y, nx, ny, speed, dmg, color) {
    projectiles.push({ x, y, vx: nx * speed, vy: ny * speed, r: 3, dmg, color, life: 4, dead: false });
  }

  function updateProjectiles(dt) {
    for (const pr of projectiles) {
      if (pr.dead) continue;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0 || isWall(pr.x, pr.y)) { pr.dead = true; continue; }
      if (dist(pr.x, pr.y, player.x, player.y) < pr.r + 4) {
        pr.dead = true;
        lastHitSource = { x: pr.x, y: pr.y };
        hurtPlayer(pr.dmg);
        spawnParticles(pr.x, pr.y, pr.color, 4);
      }
    }
    projectiles = projectiles.filter((p) => !p.dead);
  }

  function updatePickups(dt) {
    for (const it of pickups) {
      if (it.dead) continue;
      const d = dist(it.x, it.y, player.x, player.y);
      if (it.kind === 'coin' && d < player.stats.magnet) {
        const a = Math.atan2(player.y - it.y, player.x - it.x);
        const pull = 220 * dt;
        it.x += Math.cos(a) * pull;
        it.y += Math.sin(a) * pull;
      }
      it.bob += dt * 4;
      if (d < 8) {
        it.dead = true;
        if (it.kind === 'coin') {
          player.coins += it.value;
          AudioFX.coin();
          addText(it.x, it.y - 6, '+' + it.value, '#f2c14e');
        } else {
          player.hp = Math.min(player.maxHp, player.hp + it.value);
          AudioFX.heart();
          addText(it.x, it.y - 6, it.value >= 2 ? '♥+1' : '♥+½', '#ff8a8a');
        }
      }
    }
    pickups = pickups.filter((p) => !p.dead);
  }

  function updateParticles(dt) {
    for (const pt of particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
  }

  function updateTexts(dt) {
    for (const t of texts) {
      t.y -= 18 * dt;
      t.life -= dt;
    }
    texts = texts.filter((t) => t.life > 0);
  }

  function update(dt) {
    time += dt;
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) ui.toast.classList.remove('show');
    }
    if (mode !== 'playing') return;
    runTime += dt;
    updatePlayer(dt);
    updateEnemies(dt);
    updateProjectiles(dt);
    updatePickups(dt);
    updateParticles(dt);
    updateTexts(dt);
    updateCamera();
    shakeT = Math.max(0, shakeT - dt);
    if (shakeT <= 0) shakeMag = 0;
    hitFlash = Math.max(0, hitFlash - dt);
    updateHud();
  }

  // ============================================================
  // 渲染
  // ============================================================
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  // 平滑填充的椭圆（用于圆润的像素造型），坐标取整以保持像素感
  function ellipse(cx, cy, rx, ry, color) {
    if (rx <= 0 || ry <= 0) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 像素方块拼出的圆角矩形，比纯椭圆更有像素风
  function blob(cx, cy, rx, ry, color) {
    const x = Math.round(cx), y = Math.round(cy);
    const w = Math.round(rx * 2), h = Math.round(ry * 2);
    const x0 = x - Math.round(rx), y0 = y - Math.round(ry);
    ctx.fillStyle = color;
    // 中段满宽
    ctx.fillRect(x0, y0 + 1, w, h - 2);
    // 上下收窄
    ctx.fillRect(x0 + 1, y0, w - 2, 1);
    ctx.fillRect(x0 + 1, y0 + h - 1, w - 2, 1);
  }

  // ---------- 统一美术语言：描边 / 顶部边缘光 / 双色明暗 ----------
  const OUTLINE = '#0a0714';

  // 带深色描边的椭圆（先画大一圈的描边，再填底色）
  function oval(cx, cy, rx, ry, fill, outline = OUTLINE) {
    ellipse(cx, cy, rx + 1, ry + 1, outline);
    ellipse(cx, cy, rx, ry, fill);
  }

  // 立体感的椭圆：描边 + 底色 + 底部阴影 + 左上高光
  function shadedOval(cx, cy, rx, ry, base, shadow, highlight) {
    ellipse(cx, cy, rx + 1, ry + 1, OUTLINE);
    ellipse(cx, cy, rx, ry, base);
    if (shadow) {
      ctx.globalAlpha = 0.55;
      ellipse(cx + rx * 0.1, cy + ry * 0.45, rx * 0.8, ry * 0.45, shadow);
      ctx.globalAlpha = 1;
    }
    if (highlight) {
      ctx.globalAlpha = 0.75;
      ellipse(cx - rx * 0.35, cy - ry * 0.4, rx * 0.42, ry * 0.32, highlight);
      ctx.globalAlpha = 1;
    }
  }

  // 顶部一道冷色边缘光，营造被深渊微光照亮的感觉
  function rimArc(cx, cy, rx, ry, color = '#8fa0ff', alpha = 0.55) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 发光的眼睛（带一圈柔光）
  function glowEye(x, y, color, size = 1) {
    ctx.globalAlpha = 0.35;
    ellipse(x, y, size + 1.3, size + 1.3, color);
    ctx.globalAlpha = 1;
    rect(x - size / 2, y - size / 2, size, size, '#ffffff');
    rect(x - size / 2, y - size / 2, size, size * 0.5, color);
  }

  // 地面阴影
  function groundShadow(cx, cy, rx) {
    ctx.globalAlpha = 0.32;
    ellipse(cx, cy, rx, 2, '#000');
    ctx.globalAlpha = 1;
  }

  function drawTiles() {
    const x0 = Math.floor(cam.x / TILE);
    const y0 = Math.floor(cam.y / TILE);
    const x1 = Math.ceil((cam.x + VIEW_W) / TILE);
    const y1 = Math.ceil((cam.y + VIEW_H) / TILE);

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = tileAt(tx, ty);
        const px = tx * TILE;
        const py = ty * TILE;
        if (t === 1) {
          const h = hash2(tx, ty);
          rect(px, py, TILE, TILE, h < 0.5 ? '#1e1933' : '#221d3a');
          if (h > 0.86) rect(px + 4, py + 5, 2, 2, '#2b2547');
          else if (h < 0.1) rect(px + 7, py + 3, 1, 3, '#191528');
        } else {
          rect(px, py, TILE, TILE, '#0b0916');
          if (tileAt(tx, ty + 1) === 1) {
            rect(px, py + TILE - 2, TILE, 2, '#332b58');
            rect(px, py + TILE - 3, TILE, 1, '#241f40');
          }
        }
      }
    }
  }

  function drawStairs() {
    const s = dungeon.stairs;
    const locked = dungeon.isBossFloor && boss && !boss.dead;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    rect(s.x - 7, s.y - 6, 14, 12, '#12101f');
    const c = locked ? '#ff4d6d' : '#6fe3b4';
    for (let i = 0; i < 3; i++) {
      rect(s.x - 6 + i, s.y - 4 + i * 3, 12 - i * 2, 2, i === 2 ? c : '#3b3560');
    }
    ctx.globalAlpha = 0.25 + pulse * 0.3;
    rect(s.x - 9, s.y - 9, 18, 18, c);
    ctx.globalAlpha = 1;
    if (dist(player.x, player.y, s.x, s.y) < 20) {
      ctx.fillStyle = c;
      ctx.font = 'bold 7px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(locked ? '封印中' : '按 E 下楼', s.x, s.y - 12);
      ctx.textAlign = 'left';
    }
  }

  function drawAltar() {
    const a = dungeon.altar;
    if (!a) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    rect(a.x - 5, a.y - 2, 10, 7, '#2a2140');
    rect(a.x - 4, a.y - 6, 8, 5, '#4a3a78');
    ctx.globalAlpha = 0.3 + pulse * 0.35;
    rect(a.x - 4, a.y - 9, 8, 3, '#b48cff');
    ctx.globalAlpha = 1;
    rect(a.x - 1, a.y - 8, 2, 2, '#e0ccff');
    if (dist(player.x, player.y, a.x, a.y) < 22) {
      ctx.fillStyle = '#d8c6ff';
      ctx.font = 'bold 7px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('按 E 献祭', a.x, a.y - 13);
      ctx.textAlign = 'left';
    }
  }

  function drawPickups() {
    for (const it of pickups) {
      const bob = Math.sin(it.bob) * 1.5;
      if (it.kind === 'coin') {
        rect(it.x - 2, it.y - 2 + bob, 4, 4, '#f2c14e');
        rect(it.x - 1, it.y - 3 + bob, 2, 1, '#fff2c0');
        rect(it.x - 1, it.y + 2 + bob, 2, 1, '#a67c1e');
      } else {
        rect(it.x - 3, it.y - 2 + bob, 2, 2, '#ff6b6b');
        rect(it.x + 1, it.y - 2 + bob, 2, 2, '#ff6b6b');
        rect(it.x - 2, it.y + bob, 4, 2, '#ff6b6b');
        rect(it.x - 1, it.y + 2 + bob, 2, 1, '#ff6b6b');
      }
    }
  }

  function drawEnemies() {
    for (const e of enemies) {
      if (e.dead) continue;
      const x = Math.round(e.x), y = Math.round(e.y);
      const flash = e.flash > 0;
      groundShadow(x, y + e.r + 1, e.r * 1.15);

      if (e.isBoss) drawBoss(x, y, e, flash);
      else if (e.kind === 'slime') drawSlime(x, y, e, flash);
      else if (e.kind === 'bat') drawBat(x, y, e, flash);
      else if (e.kind === 'caster') drawCaster(x, y, e, flash);
      else drawBrute(x, y, e, flash);
    }
  }

  function drawSlime(x, y, e, flash) {
    const t = e.t * 5;
    const squash = Math.sin(t);
    const jiggle = Math.cos(t * 0.5) * 0.4;
    const rx = 6.5 + squash * 0.9;
    const ry = 5.5 - squash * 0.9;
    const body = flash ? '#ffffff' : '#43c96e';
    const shadow = flash ? '#ffffff' : '#1f7a3c';
    const light = flash ? '#ffffff' : '#a6f5bd';

    // 果冻身体：底部平、顶部圆
    ellipse(x, y + ry - 1, rx + 1, 2, OUTLINE);
    shadedOval(x + jiggle, y, rx, ry, body, shadow, light);
    rect(x - rx, y + ry - 1.5, rx * 2, 2, shadow);
    rimArc(x, y, rx, ry, '#c8ffe0', 0.5);

    // 底部滴落的黏液
    rect(x - rx + 1, y + ry, 1.5, 1, shadow);
    rect(x + rx - 3, y + ry - 0.5, 1.5, 1.5, shadow);

    // 大眼睛（带高光）
    if (!flash) {
      for (const ex of [-3, 1.5]) {
        rect(ex - 1, y - 2, 3, 3.5, '#062012');
        rect(ex - 1, y - 2, 1.4, 1.4, '#eafff0');
      }
      // 小嘴
      rect(x - 1, y + 2.5, 2, 1, '#062012');
    }
  }

  function drawBat(x, y, e, flash) {
    const flap = Math.sin(e.t * 14);
    const up = flap > 0;
    const wing = flash ? '#fff' : '#6f52b8';
    const wingEdge = flash ? '#fff' : '#9a7ce8';
    const body = flash ? '#fff' : '#c39bff';
    const wl = 4.5;

    // 三叉翅膀（更像蝙蝠：外高点、内低点）
    const wy = up ? y - 5 : y - 1;
    const tipY = up ? y - 7 : y - 2;
    for (const dir of [-1, 1]) {
      rect(x + dir * 3, wy, 3, 1.5, wing);
      rect(x + dir * 6, tipY, 2.5, 1.5, wingEdge);
      rect(x + dir * 4.5, wy + 1, 1.5, 1.5, wing);
      rect(x + dir * 7, up ? y - 3 : y, 1, 1, wingEdge);
    }

    // 身体
    shadedOval(x, y, 3, 3.5, body, '#7a5bc4', '#e6d6ff');
    // 耳朵
    rect(x - 2, y - 5.5, 1.2, 2.5, body);
    rect(x + 1, y - 5.5, 1.2, 2.5, body);
    // 红眼
    if (!flash) {
      glowEye(x - 1.2, y - 1, '#ff3d5e', 1.2);
      glowEye(x + 1.2, y - 1, '#ff3d5e', 1.2);
      // 尖牙
      rect(x - 1.2, y + 2, 1, 1.2, '#fff');
      rect(x + 0.5, y + 2, 1, 1.2, '#fff');
    }
  }

  function drawCaster(x, y, e, flash) {
    const charging = e.shootCd < 0.5;
    const robe = flash ? '#fff' : '#3f2159';
    const robeHi = flash ? '#fff' : '#6a3a8f';
    const trim = flash ? '#fff' : '#b87bff';
    const hood = flash ? '#fff' : '#8e4fb5';
    const sway = Math.sin(e.t * 2) * 0.5;

    // 长袍（梯形，带描边）
    rect(x - 4, y - 2, 9, 8, OUTLINE);
    rect(x - 3.5, y - 2, 8, 7, robe);
    rect(x - 5 + sway, y + 4.5, 10, 1.5, OUTLINE);
    rect(x - 4.5 + sway, y + 4.5, 9, 1, robe);
    // 袍摆发光纹路
    rect(x - 4, y + 3.5, 8, 1, trim);
    rect(x - 2, y + 1, 4, 2, robeHi);
    // 兜帽
    shadedOval(x, y - 4.5, 4, 3.5, hood, '#3f2159', '#c9a3ff');
    // 兜帽内的虚空
    ellipse(x, y - 3, 2.8, 2.2, '#120718');
    // 发光双眼
    const eyeCol = charging ? '#ffffff' : '#ff9be0';
    if (!flash) {
      glowEye(x - 1.2, y - 3, eyeCol, 1.1);
      glowEye(x + 1.2, y - 3, eyeCol, 1.1);
    }
    // 法杖 + 蓄力光球
    rect(x + 5, y - 6, 1.2, 10, flash ? '#fff' : '#5a3a7a');
    if (charging) {
      ctx.globalAlpha = 0.35 + 0.2 * Math.sin(time * 20);
      ellipse(x + 5.5, y - 7, 3.5, 3.5, '#ff9be0');
      ctx.globalAlpha = 1;
    }
    shadedOval(x + 5.5, y - 7, charging ? 2 : 1.3, charging ? 2 : 1.3,
      charging ? '#ffffff' : '#ff9be0', '#c34d9a', '#ffe0f2');
  }

  function drawBrute(x, y, e, flash) {
    const skin = flash ? '#fff' : '#e8663a';
    const skinLight = flash ? '#fff' : '#ff9d6b';
    const dark = flash ? '#fff' : '#8f2f16';
    const armor = flash ? '#fff' : '#3a2418';
    const armorHi = flash ? '#fff' : '#6b4530';
    const step = Math.sin(e.t * 6) > 0 ? 1 : 0;
    const breathe = Math.round(Math.sin(e.t * 3) * 0.5);

    // 腿
    rect(x - 4, y + 3.5, 3, 3 + step, armor);
    rect(x + 1, y + 3.5, 3, 4 - step, armor);
    // 躯干（宽厚）
    shadedOval(x, y + breathe, 6.5, 5.5, skin, dark, skinLight);
    // 护甲肩带
    rect(x - 5.5, y - 2.5 + breathe, 11, 2.5, armor);
    rect(x - 5.5, y - 2.5 + breathe, 11, 1, armorHi);
    rect(x - 1, y - 2.5 + breathe, 2, 7, armor);
    // 头
    shadedOval(x, y - 5.5 + breathe, 4, 3.5, skin, dark, skinLight);
    // 角
    rect(x - 4, y - 9 + breathe, 2, 2.5, '#e8d9c0');
    rect(x + 2, y - 9 + breathe, 2, 2.5, '#e8d9c0');
    rect(x - 3.5, y - 10 + breathe, 1, 1.5, '#fff4e0');
    rect(x + 2.5, y - 10 + breathe, 1, 1.5, '#fff4e0');
    // 凶眼
    if (!flash) {
      glowEye(x - 2, y - 5.5 + breathe, '#ff2b2b', 1.4);
      glowEye(x + 2, y - 5.5 + breathe, '#ff2b2b', 1.4);
      // 獠牙
      rect(x - 1.5, y - 3 + breathe, 1, 1.5, '#fff');
      rect(x + 0.5, y - 3 + breathe, 1, 1.5, '#fff');
    }
    // 拳头
    shadedOval(x - 6.5, y + 1, 2.2, 2.2, skin, dark, skinLight);
    shadedOval(x + 6.5, y + 1, 2.2, 2.2, skin, dark, skinLight);
  }

  function drawBoss(x, y, e, flash) {
    const breathe = Math.sin(e.t * 3) * 1.2;
    const core = flash ? '#ffffff' : '#e62b52';
    const dark = flash ? '#ffffff' : '#3a0a1e';
    const light = flash ? '#ffffff' : '#ff8fa6';
    const by = y + breathe;

    // 外层的暗能血肉
    shadedOval(x, by, 10, 10, dark, '#12020a', '#6b1430');
    // 主眼球
    shadedOval(x, by, 7.5, 7.5, core, '#8f0e2c', light);
    // 核心瞳孔
    shadedOval(x, by, 3.2, 3.2, flash ? '#fff' : '#2a0410', null, null);
    ellipse(x, by, 1.6, 1.6, '#ffffff');

    // 巨大的凝视之眼
    if (!flash) {
      glowEye(x - 5, by - 4, '#ffd0d8', 1.6);
      glowEye(x + 5, by - 4, '#ffd0d8', 1.6);
    }

    // 环绕的暗能触须 / 粒子
    for (let i = 0; i < 5; i++) {
      const a = e.t * 1.8 + i * 1.26;
      const px = x + Math.cos(a) * 12;
      const py = by + Math.sin(a) * 7;
      ctx.globalAlpha = 0.4 + 0.35 * Math.sin(e.t * 5 + i);
      ellipse(px, py, 1.8, 1.8, i % 2 ? '#ff7bd5' : '#b48cff');
    }
    ctx.globalAlpha = 1;

    // 尖角
    rect(x - 11, by - 12, 3, 7, '#5a0e24');
    rect(x + 8, by - 12, 3, 7, '#5a0e24');
    rect(x - 10.5, by - 13, 2, 3, '#ffb3c4');
    rect(x + 8.5, by - 13, 2, 3, '#ffb3c4');

    // 攻击预警
    if (e.state === 'telegraph' || e.state === 'burstPrep') {
      ctx.globalAlpha = 0.22 + 0.22 * Math.sin(time * 20);
      ellipse(x, by, 16, 16, '#ff4d6d');
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 20);
      ctx.strokeStyle = '#ff8fa6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, by, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawPlayer() {
    const p = player;
    if (p.invuln > 0 && Math.floor(time * 24) % 2 === 0) return;
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const bob = p.moving ? Math.round(Math.sin(p.walkT)) : 0;
    const faceLeft = Math.cos(p.angle) < 0;
    const stride = p.moving ? Math.sin(p.walkT) : 0;

    groundShadow(x, y + 6, 5);

    // 披风（身后飘动，带描边）
    const capeSway = Math.round(Math.sin(time * 4) * 1);
    rect(x - 3 - (faceLeft ? 0 : 1), y - 1 + bob, 5 + capeSway, 6, OUTLINE);
    rect(x - 2.5 - (faceLeft ? 0 : 1), y - 1 + bob, 4 + capeSway, 5, '#2b2450');
    rect(x - 2 - (faceLeft ? 0 : 1), y + bob, 3 + capeSway, 4, '#463a84');
    // 披风下摆破损
    rect(x - 2, y + 4 + bob, 1.5, 1.5, '#2b2450');
    rect(x + 1, y + 4 + bob, 1.5, 1, '#2b2450');

    // 身体（护甲）
    rect(x - 2, y - 1 + bob, 4, 4.5, OUTLINE);
    rect(x - 1.5, y - 1 + bob, 3, 4, '#6a5ad8');
    rect(x - 1.5, y - 1 + bob, 1, 4, '#a99bff');
    rect(x - 1, y + 2 + bob, 2, 1, '#e8d9c0');

    // 头
    rect(x - 2, y - 6 + bob, 4, 4, '#f0dcc0');
    rect(x - 2, y - 6 + bob, 1, 4, '#ffeede');
    // 兜帽（描边 + 高光）
    rect(x - 3, y - 9 + bob, 6, 3, OUTLINE);
    rect(x - 2.5, y - 8.5 + bob, 5, 2.5, '#7a68e0');
    rect(x - 2.5, y - 8.5 + bob, 5, 1, '#a99bff');
    rect(x - 3, y - 7 + bob, 1.5, 3, '#7a68e0');
    rect(x + 2, y - 7 + bob, 1.5, 3, '#7a68e0');

    // 眼睛（朝向鼠标方向，发光）
    const ex = faceLeft ? x - 1.5 : x + 0.5;
    rect(ex, y - 5 + bob, 1.2, 1.2, '#1a1430');
    rect(faceLeft ? x + 0.5 : x - 1.5, y - 5 + bob, 1.2, 1.2, '#1a1430');

    // 腿（走动时交替）
    const l1 = Math.max(0, stride) * 1.5;
    const l2 = Math.max(0, -stride) * 1.5;
    rect(x - 3, y + 3.5 + bob - l1, 2, 2.5 + l1, '#2a2050');
    rect(x + 1, y + 3.5 + bob - l2, 2, 2.5 + l2, '#2a2050');

    // 武器挥砍（沿鼠标方向的弧形刀光）
    if (p.attackTimer > 0) {
      const prog = 1 - p.attackTimer / 0.16;
      const a0 = p.swingAngle - 1.1 + prog * 2.2;
      ctx.globalAlpha = 0.85 * (1 - prog * 0.6);
      for (let i = 0; i < 7; i++) {
        const a = a0 - i * 0.09;
        const rr = p.stats.range * 0.55 + i * 1.6;
        const sx = p.x + Math.cos(a) * rr;
        const sy = p.y + Math.sin(a) * rr;
        const sz = 3.2 - i * 0.38;
        rect(sx - sz / 2, sy - sz / 2, sz, sz, i < 3 ? '#ffffff' : (i % 2 ? '#d8f3ff' : '#9b8bff'));
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawProjectiles() {
    for (const pr of projectiles) {
      ctx.globalAlpha = 0.35;
      rect(pr.x - pr.r - 1, pr.y - pr.r - 1, pr.r * 2 + 2, pr.r * 2 + 2, pr.color);
      ctx.globalAlpha = 1;
      rect(pr.x - pr.r + 1, pr.y - pr.r + 1, pr.r * 2 - 2, pr.r * 2 - 2, '#ffffff');
    }
  }

  function drawParticles() {
    for (const pt of particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      rect(pt.x, pt.y, pt.size, pt.size, pt.color);
    }
    ctx.globalAlpha = 1;
  }

  function drawTexts() {
    ctx.textAlign = 'center';
    ctx.font = 'bold 7px "Courier New", monospace';
    for (const t of texts) {
      ctx.globalAlpha = clamp(t.life / t.maxLife, 0, 1);
      ctx.fillStyle = '#000';
      ctx.fillText(t.str, Math.round(t.x) + 1, Math.round(t.y) + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, Math.round(t.x), Math.round(t.y));
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function render() {
    ctx.fillStyle = '#05040a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (!dungeon) return;

    const sx = shakeT > 0 ? rand(-shakeMag, shakeMag) : 0;
    const sy = shakeT > 0 ? rand(-shakeMag, shakeMag) : 0;

    ctx.save();
    ctx.translate(-Math.round(cam.x) + Math.round(sx), -Math.round(cam.y) + Math.round(sy));
    drawTiles();
    drawStairs();
    drawAltar();
    drawPickups();
    drawEnemies();
    drawProjectiles();
    drawPlayer();
    drawParticles();
    drawTexts();
    ctx.restore();

    // 暗角
    const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.7);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // 受击红色闪光
    if (hitFlash > 0) {
      ctx.globalAlpha = clamp(hitFlash * 1.8, 0, 0.6);
      ctx.fillStyle = '#ff2b3d';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.globalAlpha = 1;
    }
  }

  // ============================================================
  // HUD
  // ============================================================
  let charmSignature = '';
  let heartSignature = '';

  // 半心单位渲染成心形：满心 / 半心 / 空心
  function updateHearts() {
    const total = Math.ceil(player.maxHp / 2);
    const sig = player.hp + '/' + player.maxHp;
    if (sig === heartSignature) return;
    heartSignature = sig;
    let html = '';
    for (let i = 0; i < total; i++) {
      const units = player.hp - i * 2;
      const cls = units >= 2 ? 'full' : units === 1 ? 'half' : 'empty';
      html += `<span class="heart ${cls}">♥</span>`;
    }
    ui.hearts.innerHTML = html;
  }

  function updateHud() {
    updateHearts();
    ui.floorText.textContent = `第 ${floorNum} 层`;
    ui.weaponText.textContent = WEAPONS[player.weaponTier];
    ui.coinText.textContent = '◆ ' + player.coins;
    ui.bestText.textContent = '最佳 ' + bestFloor;

    const sig = CHARM_ORDER.map((k) => `${k}:${player.charms[k] || 0}`).join('|');
    if (sig !== charmSignature) {
      charmSignature = sig;
      ui.charms.innerHTML = CHARM_ORDER
        .filter((k) => player.charms[k])
        .map((k) => {
          const m = CHARM_META[k];
          return `<span class="charm" style="color:${m.color};border-color:${m.color}55">${m.glyph}${player.charms[k]}</span>`;
        })
        .join('');
    }

    if (boss && !boss.dead && dungeon && dungeon.isBossFloor) {
      ui.bossBar.classList.remove('hidden');
      ui.bossFill.style.width = clamp((boss.hp / boss.maxHp) * 100, 0, 100) + '%';
    } else {
      ui.bossBar.classList.add('hidden');
    }
  }

  // ============================================================
  // 商店 / 祭坛
  // ============================================================
  function makeCharmItem(id) {
    const meta = CHARM_META[id];
    const owned = player.charms[id] || 0;
    const price = Math.round(10 + floorNum * 4 + owned * 5);
    return { kind: 'charm', id, name: meta.name, desc: meta.desc, color: meta.color, price, sold: false };
  }

  function rollShop() {
    const pool = [...CHARM_ORDER];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    shopItems = [makeCharmItem(pool[0]), makeCharmItem(pool[1])];

    if (player.weaponTier < WEAPONS.length - 1) {
      shopItems.push({
        kind: 'weapon',
        name: '锻造 · ' + WEAPONS[player.weaponTier + 1],
        desc: `攻击力 +6，攻击距离 +2`,
        color: '#6fd6ff',
        price: 22 + player.weaponTier * 14 + floorNum * 3,
        sold: false,
      });
    } else {
      shopItems.push({
        kind: 'heal',
        name: '深渊药剂',
        desc: '回复 1 颗心',
        color: '#ff6b6b',
        price: 10 + floorNum * 2,
        sold: false,
      });
    }
  }

  function renderShop() {
    ui.shopCoins.textContent = '◆ ' + player.coins;
    ui.shopList.innerHTML = shopItems.map((it, i) => {
      const afford = player.coins >= it.price && !it.sold;
      const cls = it.sold ? 'sold' : '';
      const label = it.sold ? '已售出' : '◆ ' + it.price;
      return `<button class="shop-item ${cls}" data-i="${i}" ${afford ? '' : 'disabled'}>
        <span class="si-main"><b style="color:${it.color}">${it.name}</b><small>${it.desc}</small></span>
        <span class="si-price">${label}</span>
      </button>`;
    }).join('') +
    `<button class="shop-item shop-close" data-close="1"><span class="si-main"><b>离开祭坛</b><small>按 E 或 Esc 也可以</small></span><span class="si-price">→</span></button>`;

    ui.shopList.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.close) { closeShop(); return; }
        buyItem(Number(btn.dataset.i));
      });
    });
  }

  function buyItem(i) {
    const it = shopItems[i];
    if (!it || it.sold || player.coins < it.price) return;
    player.coins -= it.price;
    it.sold = true;

    if (it.kind === 'charm') {
      player.charms[it.id] = (player.charms[it.id] || 0) + 1;
      recompute();
      if (it.id === 'vitality') player.hp = player.maxHp;
    } else if (it.kind === 'weapon') {
      player.weaponTier++;
      recompute();
    } else if (it.kind === 'heal') {
      player.hp = Math.min(player.maxHp, player.hp + 2);
    }

    AudioFX.buy();
    showToast('获得：' + it.name);
    renderShop();
    updateHud();
  }

  function openShop() {
    mode = 'shop';
    rollShop();
    renderShop();
    showScreen(ui.shopScreen);
    AudioFX.tone(420, 0.12, 'sine', 0.04, 120);
  }

  function closeShop() {
    if (mode !== 'shop') return;
    mode = 'playing';
    hideOverlay();
    updateHud();
  }

  // ============================================================
  // 屏幕 / 流程
  // ============================================================
  function showScreen(screen) {
    ui.overlay.classList.remove('hidden');
    for (const s of [ui.titleScreen, ui.deathScreen, ui.pauseScreen, ui.shopScreen]) {
      s.classList.toggle('hidden', s !== screen);
    }
  }

  function hideOverlay() {
    ui.overlay.classList.add('hidden');
  }

  function togglePause() {
    if (mode === 'playing') {
      mode = 'paused';
      showScreen(ui.pauseScreen);
    } else if (mode === 'paused') {
      mode = 'playing';
      hideOverlay();
    }
  }

  function onEscape() {
    if (mode === 'shop') closeShop();
    else if (mode === 'playing' || mode === 'paused') togglePause();
  }

  function toggleMute() {
    AudioFX.muted = !AudioFX.muted;
    ui.muteBtn.classList.toggle('off', AudioFX.muted);
    ui.muteBtn.textContent = AudioFX.muted ? '♪̸' : '♪';
    if (!AudioFX.muted) AudioFX.tone(660, 0.08, 'triangle', 0.04, 120);
  }

  function startRun() {
    AudioFX.ensure();
    player.charms = {};
    player.weaponTier = 0;
    player.coins = 0;
    player.hp = 0;
    player.invuln = 0;
    player.dashCd = 0;
    player.dashTimer = 0;
    player.attackCd = 0;
    player.attackTimer = 0;
    player.angle = Math.PI / 2;
    recompute();
    player.hp = player.maxHp;
    floorNum = 1;
    kills = 0;
    runTime = 0;
    charmSignature = '';
    heartSignature = '';
    hitFlash = 0;
    lastHitSource = null;
    mode = 'playing';
    generateFloor();
    hideOverlay();
    updateCamera();
    updateHud();
    showToast('第 1 层 · 深入裂隙');
  }

  function restartRun() {
    startRun();
  }

  ui.startBtn.addEventListener('click', startRun);
  ui.restartBtn.addEventListener('click', restartRun);
  ui.muteBtn.addEventListener('click', toggleMute);

  // 初始标题画面
  ui.bestText.textContent = '最佳 ' + bestFloor;

  // ============================================================
  // 主循环
  // ============================================================
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
  }
  requestAnimationFrame(frame);

  // 仅在测试环境启用的调试出口（Node 测试台会先设置 window.__PD_DEBUG__）
  if (typeof window !== 'undefined' && window.__PD_DEBUG__ === true) {
    window.__PD_DEBUG__ = {
      startRun, nextFloor, openShop, closeShop, buyItem, rollShop, hurtPlayer, interact,
      step(dt) { update(dt); render(); },
      keys,
      mouse,
      setFloor(n) { floorNum = n; },
      state() {
        return { mode, floorNum, player, enemies, projectiles, pickups, dungeon, boss,
          shop: shopItems, isBossFloor: dungeon ? dungeon.isBossFloor : false };
      },
    };
  }
})();
