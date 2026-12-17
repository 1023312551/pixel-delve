// 存档系统：跨局进度（meta+设置）+ 多槽位局内续玩（run），持久化到 localStorage。
// 所有读写都容错：损坏/版本不符的存档会被丢弃，不让游戏崩溃。

import type { Player } from '../entities/player';

const META_KEY = 'pixeldelve.meta.v1';
const RUN_KEY_PREFIX = 'pixeldelve.run.v1.slot';
/** 存档版本：结构变化时递增，旧存档会被安全丢弃 */
const SAVE_VERSION = 1;
/** 续玩槽位数量 */
export const SLOT_COUNT = 3;

export interface Settings {
  muted: boolean;
  /** 0..1 主音量 */
  volume: number;
  /** 0..1 音效音量 */
  sfxVolume: number;
  /** 是否显示操作提示 */
  showHints: boolean;
}

export interface MetaSave {
  version: number;
  bestFloor: number;
  selectedCharacter: string;
  settings: Settings;
}

/** 局内存档：只保存能可靠重建进度的字段 */
export interface RunSave {
  version: number;
  floorNum: number;
  kills: number;
  runTime: number;
  characterId: string;
  weaponId: string;
  coins: number;
  hp: number;
  maxHp: number;
  charms: Record<string, number>;
  relics: string[];
  /** 本局世界主题 */
  themeId?: string;
  /** 已承受的诅咒 */
  curses?: string[];
  savedAt: number;
}

const runKey = (slot: number): string => `${RUN_KEY_PREFIX}${slot}`;

export const DEFAULT_SETTINGS: Settings = { muted: false, volume: 0.7, sfxVolume: 0.8, showHints: true };

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // 隐私模式 / 配额满：静默失败，不影响游戏
    return false;
  }
}

function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* 忽略 */
  }
}

function clamp01(v: unknown, def: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : def;
}

// ---------------- Meta ----------------
export function loadMeta(): MetaSave {
  const def: MetaSave = { version: SAVE_VERSION, bestFloor: 0, selectedCharacter: 'rogue', settings: { ...DEFAULT_SETTINGS } };
  const data = readJson<Partial<MetaSave>>(META_KEY);
  if (!data || data.version !== SAVE_VERSION) return def;
  const rs = (data.settings ?? {}) as Partial<Settings>;
  return {
    version: SAVE_VERSION,
    bestFloor: Number.isFinite(data.bestFloor) ? Number(data.bestFloor) : 0,
    selectedCharacter: typeof data.selectedCharacter === 'string' ? data.selectedCharacter : 'rogue',
    settings: {
      muted: Boolean(rs.muted),
      volume: clamp01(rs.volume, DEFAULT_SETTINGS.volume),
      sfxVolume: clamp01(rs.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      showHints: rs.showHints === undefined ? true : Boolean(rs.showHints),
    },
  };
}

export function saveMeta(meta: Omit<MetaSave, 'version'>): void {
  writeJson(META_KEY, { version: SAVE_VERSION, ...meta });
}

// ---------------- Run（多槽位） ----------------
function parseRun(data: Partial<RunSave> | null): RunSave | null {
  if (!data || data.version !== SAVE_VERSION) return null;
  if (typeof data.floorNum !== 'number' || typeof data.characterId !== 'string') return null;
  return {
    version: SAVE_VERSION,
    floorNum: data.floorNum,
    kills: data.kills ?? 0,
    runTime: data.runTime ?? 0,
    characterId: data.characterId,
    weaponId: typeof data.weaponId === 'string' ? data.weaponId : 'shortsword',
    coins: data.coins ?? 0,
    hp: data.hp ?? 6,
    maxHp: data.maxHp ?? 6,
    charms: data.charms && typeof data.charms === 'object' ? data.charms : {},
    relics: Array.isArray(data.relics) ? data.relics.filter((r) => typeof r === 'string') : [],
    themeId: typeof data.themeId === 'string' ? data.themeId : undefined,
    curses: Array.isArray(data.curses) ? data.curses.filter((r) => typeof r === 'string') : undefined,
    savedAt: data.savedAt ?? 0,
  };
}

export function loadRun(slot: number): RunSave | null {
  return parseRun(readJson<Partial<RunSave>>(runKey(slot)));
}

/** 某个槽位是否有可续玩的存档 */
export function hasRun(slot: number): boolean {
  return loadRun(slot) !== null;
}

/** 所有槽位的快照（null 表示空槽） */
export function listSlots(): Array<RunSave | null> {
  const out: Array<RunSave | null> = [];
  for (let i = 0; i < SLOT_COUNT; i++) out.push(loadRun(i));
  return out;
}

/** 找到第一个空槽，没有则返回 -1 */
export function firstEmptySlot(): number {
  for (let i = 0; i < SLOT_COUNT; i++) if (!hasRun(i)) return i;
  return -1;
}

export function saveRun(slot: number, player: Player, floorNum: number, kills: number, runTime: number, themeId?: string): void {
  const run: RunSave = {
    version: SAVE_VERSION,
    floorNum,
    kills,
    runTime,
    characterId: player.charId,
    weaponId: player.weaponId,
    coins: player.coins,
    hp: player.hp,
    maxHp: player.maxHp,
    charms: { ...player.charms },
    relics: [...(player.relics ?? [])],
    themeId,
    curses: [...(player.curses ?? [])],
    savedAt: Date.now(),
  };
  writeJson(runKey(slot), run);
}

export function clearRun(slot: number): void {
  removeKey(runKey(slot));
}

export function clearAllRuns(): void {
  for (let i = 0; i < SLOT_COUNT; i++) removeKey(runKey(i));
}
