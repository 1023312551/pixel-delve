// 遗物：整局生效的被动效果，和一次性的符文不同。
// 静态属性加成在 player.ts 的 recompute 中应用；这里放元数据与抽取逻辑。

import type { Player } from '../entities/player';

export interface RelicMeta {
  id: string;
  name: string;
  glyph: string;
  color: string;
  desc: string;
}

export const RELIC_META: Record<string, RelicMeta> = {
  bloodstone: { id: 'bloodstone', name: '血石', glyph: '♦', color: '#ff5d6c', desc: '击杀敌人回复半颗心' },
  quiver: { id: 'quiver', name: '回响箭袋', glyph: '➶', color: '#6fd6ff', desc: '攻击时向周围额外射出 2 道剑气' },
  ember: { id: 'ember', name: '余烬心脏', glyph: '♥', color: '#ff9b6b', desc: '生命上限 +2 颗心，并回满' },
  razor: { id: 'razor', name: '剃刀之环', glyph: '◉', color: '#f2c14e', desc: '暴击伤害提升为 3 倍' },
  hourglass: { id: 'hourglass', name: '沙漏', glyph: '⌛', color: '#b48cff', desc: '攻击速度 +25%' },
  aegis: { id: 'aegis', name: '守护之誓', glyph: '⛨', color: '#6fe3b4', desc: '受伤后无敌时间延长' },
  lodestone: { id: 'lodestone', name: '引路磁石', glyph: '◎', color: '#f2c14e', desc: '拾取范围大幅提升，金币价值 +1' },
  thorncrown: { id: 'thorncrown', name: '荆棘王冠', glyph: '✸', color: '#ff9b6b', desc: '接触你的敌人受到 12 伤害' },
  windboots: { id: 'windboots', name: '疾风长靴', glyph: '➤', color: '#6fd6ff', desc: '移动速度 +18%，冲刺冷却 -30%' },
  luckycoin: { id: 'luckycoin', name: '幸运币', glyph: '★', color: '#f2c14e', desc: '敌人更常掉落红心与金币' },
};

export const RELIC_ORDER = Object.keys(RELIC_META);

export function hasRelic(player: Player, id: string): boolean {
  return (player.relics ?? []).includes(id);
}

/** 从池中随机抽取 n 个玩家还没有的遗物 */
export function rollRelics(player: Player, n: number): RelicMeta[] {
  const owned = new Set(player.relics ?? []);
  const pool = RELIC_ORDER.filter((id) => !owned.has(id)).map((id) => RELIC_META[id]);
  const out: RelicMeta[] = [];
  for (let i = 0; i < n && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

export function grantRelic(player: Player, id: string): void {
  player.relics = player.relics ?? [];
  if (!player.relics.includes(id)) player.relics.push(id);
}

