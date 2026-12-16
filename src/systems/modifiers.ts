// 楼层修饰：每层有几率带一个特殊规则，改变这一层的玩法。
// 数据驱动，方便不断加新效果。

export interface FloorModifier {
  id: string;
  name: string;
  desc: string;
  color: string;
}

export const MODIFIERS: Record<string, FloorModifier> = {
  bouncy: {
    id: 'bouncy',
    name: '弹球迷宫',
    desc: '一切撞墙都会反弹：怪物、金币，甚至你自己',
    color: '#6fd6ff',
  },
  mirror: {
    id: 'mirror',
    name: '镜面回廊',
    desc: '敌方弹幕撞墙会反弹一次',
    color: '#b48cff',
  },
  horde: {
    id: 'horde',
    name: '狂欢',
    desc: '这一层敌人翻倍，但金币也翻倍',
    color: '#f2c14e',
  },
  lowgrav: {
    id: 'lowgrav',
    name: '低重力',
    desc: '所有东西移动更快，惯性更大',
    color: '#6fe3b4',
  },
  frenzy: {
    id: 'frenzy',
    name: '狂暴',
    desc: '敌人攻击更快，但血更少',
    color: '#ff6b6b',
  },
  fog: {
    id: 'fog',
    name: '迷雾',
    desc: '视野被浓雾压缩，敌人从暗处扑来',
    color: '#8a86b8',
  },
  brittle: {
    id: 'brittle',
    name: '易碎',
    desc: '你能一击打掉大量敌人，但自己也更脆弱',
    color: '#ffb84d',
  },
  ironhide: {
    id: 'ironhide',
    name: '铁皮',
    desc: '敌人血厚耐打，但移动更慢',
    color: '#7d8fb0',
  },
  swarm: {
    id: 'swarm',
    name: '虫潮',
    desc: '大量弱小敌人涌出，数量极多',
    color: '#9be36f',
  },
  greed: {
    id: 'greed',
    name: '贪婪',
    desc: '金币满地，但敌人掉落更多红心诱惑你冒险',
    color: '#f2c14e',
  },
  noDash: {
    id: 'noDash',
    name: '禁足',
    desc: '这一层无法冲刺，只能走位',
    color: '#ff8aa6',
  },
};

export const MODIFIER_IDS = Object.keys(MODIFIERS);

/**
 * 掷出本层修饰。前 3 层不出现，之后每层约 28% 概率。
 */
export function rollModifier(floorNum: number): FloorModifier | null {
  if (floorNum < 4) return null;
  if (Math.random() > 0.28) return null;
  const ids = MODIFIER_IDS;
  return MODIFIERS[ids[Math.floor(Math.random() * ids.length)]];
}

export function hasModifier(mod: FloorModifier | null | undefined, id: string): boolean {
  return mod?.id === id;
}
