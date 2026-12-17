// 诅咒：强力但附带负面代价的增益。
// 玩家在事件/祭坛中主动选择是否承受，形成“风险 vs 收益”的取舍。

import type { Player } from '../entities/player';

export interface CurseDef {
  id: string;
  name: string;
  glyph: string;
  color: string;
  /** 好处 */
  boon: string;
  /** 代价 */
  bane: string;
}

export const CURSES: Record<string, CurseDef> = {
  glasscannon: {
    id: 'glasscannon', name: '玻璃大炮', glyph: '⚔', color: '#ff5d6c',
    boon: '攻击力 +60%', bane: '生命上限 -2 颗心',
  },
  bloodpact: {
    id: 'bloodpact', name: '血契', glyph: '☩', color: '#c0273a',
    boon: '每击杀回复大量生命', bane: '受伤时额外失去半颗心',
  },
  berserk: {
    id: 'berserk', name: '狂乱', glyph: '✷', color: '#ff8a5c',
    boon: '攻击速度 +50%', bane: '敌人移动更快',
  },
  hoarder: {
    id: 'hoarder', name: '守财', glyph: '◆', color: '#f2c14e',
    boon: '金币获取翻倍', bane: '祭坛价格翻倍',
  },
  hungry: {
    id: 'hungry', name: '饥渴', glyph: '☾', color: '#b48cff',
    boon: '攻击距离 +6，暴击率 +15%', bane: '每层缓慢流失生命',
  },
  doomed: {
    id: 'doomed', name: '厄运', glyph: '☠', color: '#8a86b8',
    boon: '额外获得一件随机遗物', bane: '无法获得红心治疗',
  },
};

export const CURSE_ORDER = Object.keys(CURSES);

export function rollCurse(rng: () => number = Math.random): CurseDef {
  return CURSES[CURSE_ORDER[Math.floor(rng() * CURSE_ORDER.length)]];
}

export function hasCurse(player: Player, id: string): boolean {
  return (player.curses ?? []).includes(id);
}

export function grantCurse(player: Player, id: string): void {
  player.curses = player.curses ?? [];
  if (!player.curses.includes(id)) player.curses.push(id);
}
