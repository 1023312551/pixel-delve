// 玩家实体与成长（角色、武器、符文、属性重算）

import { START_HEARTS } from '../core/constants';

// ============================================================
// 角色
// ============================================================
export interface CharacterSpecial {
  id: 'blink' | 'bulwark' | 'drain' | 'volley' | 'rage';
  name: string;
  cooldown: number;
  desc: string;
}

export interface CharacterDef {
  id: string;
  name: string;
  tagline: string;
  color: string;
  /** 额外半心（负数为减少） */
  hpBonus: number;
  damageMult: number;
  moveMult: number;
  attackSpeedMult: number;
  rangeBonus: number;
  critBonus: number;
  lifesteal: number;
  thorns: number;
  dashMult: number;
  extraShots: number;
  special: CharacterSpecial;
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'rogue', name: '潜行者', tagline: '迅捷而致命，擅于切入与闪避',
    color: '#8f7bff',
    hpBonus: 0, damageMult: 1, moveMult: 1.05, attackSpeedMult: 1, rangeBonus: 0,
    critBonus: 0.08, lifesteal: 0, thorns: 0, dashMult: 0.85, extraShots: 0,
    special: { id: 'blink', name: '瞬影', cooldown: 3.5, desc: '朝鼠标方向瞬移一段距离' },
  },
  {
    id: 'guardian', name: '守卫', tagline: '厚实的血量与反伤，稳扎稳打',
    color: '#6fe3b4',
    hpBonus: 4, damageMult: 0.9, moveMult: 0.9, attackSpeedMult: 0.92, rangeBonus: 0,
    critBonus: 0, lifesteal: 0, thorns: 10, dashMult: 1.15, extraShots: 0,
    special: { id: 'bulwark', name: '壁垒', cooldown: 6, desc: '短暂无敌并震退周围敌人' },
  },
  {
    id: 'warlock', name: '术士', tagline: '以血换力量，攻击吸取生命',
    color: '#ff7bd5',
    hpBonus: -2, damageMult: 1.1, moveMult: 0.95, attackSpeedMult: 1, rangeBonus: 6,
    critBonus: 0.02, lifesteal: 1.2, thorns: 0, dashMult: 1, extraShots: 0,
    special: { id: 'drain', name: '噬魂', cooldown: 5, desc: '汲取周围敌人生命并造成伤害' },
  },
  {
    id: 'ranger', name: '游侠', tagline: '远距离与多重攻击',
    color: '#6fd6ff',
    hpBonus: 0, damageMult: 0.95, moveMult: 1.1, attackSpeedMult: 1.1, rangeBonus: 8,
    critBonus: 0.03, lifesteal: 0, thorns: 0, dashMult: 0.9, extraShots: 1,
    special: { id: 'volley', name: '箭雨', cooldown: 4, desc: '向四周射出多重剑气' },
  },
  {
    id: 'berserker', name: '狂战士', tagline: '高攻低血，越战越勇',
    color: '#ff8a5c',
    hpBonus: -2, damageMult: 1.3, moveMult: 1.05, attackSpeedMult: 1.12, rangeBonus: 0,
    critBonus: 0.05, lifesteal: 0, thorns: 0, dashMult: 1, extraShots: 0,
    special: { id: 'rage', name: '狂怒', cooldown: 5, desc: '短时间大幅提升攻击力' },
  },
];

export const CHARACTER_BY_ID: Record<string, CharacterDef> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
export const DEFAULT_CHARACTER = 'rogue';

// ============================================================
// 武器
// ============================================================
export interface WeaponDef {
  id: string;
  name: string;
  desc: string;
  /** 攻击倍率 */
  damageMult: number;
  /** 攻击距离倍率 */
  rangeMult: number;
  /** 攻击扇形半角（弧度） */
  arc: number;
  /** 攻速倍率 */
  attackSpeedMult: number;
  /** 击退强度 */
  knockback: number;
  /** 颜色（刀光） */
  color: string;
  /** 每次命中吸血 */
  lifesteal: number;
  /** 价格系数 */
  tier: number;
  /** 远程武器：攻击发射投射物 */
  ranged?: boolean;
  /** 投射物颜色 */
  projColor?: string;
  /** 投射物速度 */
  projSpeed?: number;
}

export const WEAPONS: WeaponDef[] = [
  { id: 'shortsword', name: '短剑', desc: '均衡的入门武器', damageMult: 1, rangeMult: 1, arc: 1.2, attackSpeedMult: 1, knockback: 46, color: '#e8f0ff', lifesteal: 0, tier: 0 },
  { id: 'longsword', name: '长剑', desc: '更长更稳的挥砍', damageMult: 1.15, rangeMult: 1.25, arc: 1.15, attackSpeedMult: 0.95, knockback: 54, color: '#dfe9ff', lifesteal: 0, tier: 1 },
  { id: 'dagger', name: '双匕', desc: '极快的短距离连击', damageMult: 0.7, rangeMult: 0.8, arc: 1.4, attackSpeedMult: 1.7, knockback: 30, color: '#d8f3ff', lifesteal: 0, tier: 1 },
  { id: 'spear', name: '长枪', desc: '超长距离的精准突刺', damageMult: 1.1, rangeMult: 1.7, arc: 0.55, attackSpeedMult: 0.9, knockback: 60, color: '#cfe6ff', lifesteal: 0, tier: 2 },
  { id: 'warhammer', name: '战锤', desc: '缓慢但范围巨大的重击', damageMult: 1.9, rangeMult: 1.1, arc: 1.9, attackSpeedMult: 0.55, knockback: 110, color: '#ffd8a8', lifesteal: 0, tier: 2 },
  { id: 'scythe', name: '巨镰', desc: '大范围横扫，带吸血', damageMult: 1.4, rangeMult: 1.3, arc: 2.2, attackSpeedMult: 0.8, knockback: 70, color: '#c8b0ff', lifesteal: 0.8, tier: 3 },
  { id: 'rapier', name: '细剑', desc: '高速高暴击的刺击', damageMult: 0.85, rangeMult: 1.2, arc: 0.9, attackSpeedMult: 1.5, knockback: 40, color: '#ffffff', lifesteal: 0, tier: 3 },
  { id: 'voidfang', name: '深渊之牙', desc: '传说武器：全能且吸血', damageMult: 1.6, rangeMult: 1.35, arc: 1.5, attackSpeedMult: 1.2, knockback: 80, color: '#b48cff', lifesteal: 1.2, tier: 4 },
  { id: 'staff', name: '奥术法杖', desc: '远程发射魔法弹', damageMult: 1.1, rangeMult: 1.4, arc: 0.3, attackSpeedMult: 0.9, knockback: 20, color: '#ff9be0', lifesteal: 0, tier: 2, ranged: true, projColor: '#ff9be0', projSpeed: 150 },
  { id: 'bow', name: '游侠长弓', desc: '远程射击，射程极远', damageMult: 1.15, rangeMult: 1.6, arc: 0.25, attackSpeedMult: 1.1, knockback: 25, color: '#6fe3b4', lifesteal: 0, tier: 2, ranged: true, projColor: '#9cf0b6', projSpeed: 220 },
];

export const WEAPON_BY_ID: Record<string, WeaponDef> = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

// ============================================================
// 符文
// ============================================================
export interface CharmMeta {
  name: string;
  glyph: string;
  color: string;
  desc: string;
}

export const CHARM_META: Record<string, CharmMeta> = {
  sharp: { name: '锋利符文', glyph: '⚔', color: '#ff9b6b', desc: '攻击力 +5' },
  swift: { name: '迅捷符文', glyph: '»', color: '#6fe3b4', desc: '攻击速度 +20%' },
  wind: { name: '疾风符文', glyph: '➤', color: '#6fd6ff', desc: '移动速度 +12%' },
  vitality: { name: '生命符文', glyph: '♥', color: '#ff6b6b', desc: '生命上限 +1 颗心并回满' },
  leech: { name: '汲取符文', glyph: '☽', color: '#b48cff', desc: '每次命中回复少量生命' },
  crit: { name: '暴击符文', glyph: '✦', color: '#f2c14e', desc: '暴击率 +12%' },
  reach: { name: '延展符文', glyph: '↔', color: '#6fd6ff', desc: '攻击距离 +4' },
  dash: { name: '疾行符文', glyph: '≫', color: '#6fe3b4', desc: '冲刺冷却 -22%' },
  magnet: { name: '磁石符文', glyph: '◎', color: '#f2c14e', desc: '拾取范围 +22' },
  thorns: { name: '荆棘符文', glyph: '✸', color: '#ff9b6b', desc: '接触你的敌人受到 6 伤害' },
};

export const CHARM_ORDER = Object.keys(CHARM_META);

// ============================================================
// 属性与玩家
// ============================================================
export interface PlayerStats {
  maxHp: number;
  damage: number;
  attackSpeed: number;
  range: number;
  arc: number;
  knockback: number;
  crit: number;
  critMult: number;
  lifesteal: number;
  moveSpeed: number;
  magnet: number;
  thorns: number;
  dashCdMax: number;
  /** 受伤后额外无敌时间（秒） */
  invulnBonus: number;
  /** 额外剑气数量 */
  extraShots: number;
}

export interface Player {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  coins: number;
  charms: Record<string, number>;
  relics: string[];
  curses: string[];
  charId: string;
  weaponId: string;
  angle: number;
  attackCd: number;
  attackTimer: number;
  swingAngle: number;
  dashCd: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  /** 撞墙反弹时的速度（弹球迷宫修饰） */
  bounceX: number;
  bounceY: number;
  invuln: number;
  specialCd: number;
  rageTimer: number;
  walkT: number;
  moving: boolean;
  stats: PlayerStats;
}

export function createPlayer(): Player {
  return {
    x: 0, y: 0, w: 7, h: 9,
    hp: START_HEARTS, maxHp: START_HEARTS,
    coins: 0,
    charms: {},
    relics: [],
    curses: [],
    charId: DEFAULT_CHARACTER,
    weaponId: 'shortsword',
    angle: Math.PI / 2,
    attackCd: 0, attackTimer: 0, swingAngle: 0,
    dashCd: 0, dashTimer: 0, dashDirX: 0, dashDirY: 1,
    bounceX: 0, bounceY: 0,
    invuln: 0,
    specialCd: 0,
    rageTimer: 0,
    walkT: 0, moving: false,
    stats: {
      maxHp: START_HEARTS, damage: 12, attackSpeed: 3.4, range: 20, arc: 1.2, knockback: 46,
      crit: 0.05, critMult: 2, lifesteal: 0, moveSpeed: 90, magnet: 14, thorns: 0, dashCdMax: 0.85,
      invulnBonus: 0, extraShots: 0,
    },
  };
}

/** 根据角色、武器、符文、遗物重算属性 */
export function recompute(player: Player): void {
  const c = player.charms;
  const n = (id: string): number => c[id] ?? 0;
  const s = player.stats;
  const ch = CHARACTER_BY_ID[player.charId] ?? CHARACTERS[0];
  const wp = WEAPON_BY_ID[player.weaponId] ?? WEAPONS[0];

  // 生命以“半颗心”为单位：3 颗心 = 6。生命符文每层 +1 颗心。
  s.maxHp = START_HEARTS + ch.hpBonus + n('vitality') * 2;
  s.damage = (12 + n('sharp') * 5) * ch.damageMult * wp.damageMult;
  s.attackSpeed = 3.4 * (1 + n('swift') * 0.2) * ch.attackSpeedMult * wp.attackSpeedMult;
  s.range = (20 + n('reach') * 4 + ch.rangeBonus) * wp.rangeMult;
  s.arc = wp.arc;
  s.knockback = wp.knockback;
  s.crit = 0.05 + n('crit') * 0.12 + ch.critBonus;
  s.critMult = 2;
  s.lifesteal = n('leech') * 0.5 + ch.lifesteal + wp.lifesteal;
  s.moveSpeed = 90 * (1 + n('wind') * 0.12) * ch.moveMult;
  s.magnet = 14 + n('magnet') * 22;
  s.thorns = n('thorns') * 6 + ch.thorns;
  s.dashCdMax = 0.85 * Math.pow(0.78, n('dash')) * ch.dashMult;
  s.invulnBonus = 0;
  s.extraShots = ch.extraShots;

  // 遗物的静态加成（在基础值之上叠加）
  const has = (id: string): boolean => (player.relics ?? []).includes(id);
  if (has('ember')) s.maxHp += 4;
  if (has('hourglass')) s.attackSpeed *= 1.25;
  if (has('aegis')) s.invulnBonus = 0.5;
  if (has('lodestone')) s.magnet += 60;
  if (has('thorncrown')) s.thorns += 12;
  if (has('razor')) s.critMult = 3;
  if (has('quiver')) s.extraShots += 2;
  if (has('windboots')) {
    s.moveSpeed *= 1.18;
    s.dashCdMax *= 0.7;
  }

  // 诅咒的静态影响
  const cursed = (id: string): boolean => (player.curses ?? []).includes(id);
  if (cursed('glasscannon')) { s.damage *= 1.6; s.maxHp -= 4; }
  if (cursed('berserk')) s.attackSpeed *= 1.5;
  if (cursed('hungry')) { s.range += 6; s.crit += 0.15; }

  player.maxHp = Math.max(2, s.maxHp);
  player.hp = Math.min(player.hp, player.maxHp);
}
