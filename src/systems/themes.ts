// 局主题：每一局随机一个“世界规则”，影响整局的玩法基调。
// 主题是一组数值与开关，由 game.ts 在生成楼层、结算伤害等处读取。

export interface ThemeDef {
  id: string;
  name: string;
  desc: string;
  color: string;
  /** 敌人移动速度倍率 */
  enemySpeedMult: number;
  /** 敌人生命倍率 */
  enemyHpMult: number;
  /** 敌人伤害倍率（半心单位） */
  enemyDmgMult: number;
  /** 玩家金币获取倍率 */
  coinMult: number;
  /** 敌人掉落红心概率加成 */
  heartBonus: number;
  /** 祭坛商品价格倍率 */
  shopPriceMult: number;
  /** 每层领悟的额外效果标签（仅用于展示） */
  tags: string[];
}

export const THEMES: ThemeDef[] = [
  {
    id: 'abyss',
    name: '深渊低语',
    desc: '标准的世界，但暗处潜伏着更凶的怪。',
    color: '#8f7bff',
    enemySpeedMult: 1, enemyHpMult: 1, enemyDmgMult: 1, coinMult: 1, heartBonus: 0, shopPriceMult: 1,
    tags: [],
  },
  {
    id: 'boiling',
    name: '沸血熔炉',
    desc: '敌人更快更狠，但掉落的金币也更多。',
    color: '#ff6b4a',
    enemySpeedMult: 1.2, enemyHpMult: 0.95, enemyDmgMult: 1.25, coinMult: 1.5, heartBonus: 0.05, shopPriceMult: 0.9,
    tags: ['敌人 +20% 速度', '敌人 +25% 伤害', '金币 +50%'],
  },
  {
    id: 'plague',
    name: '疫病之地',
    desc: '敌人多而弱，红心更常见，考验你的持久战。',
    color: '#9be36f',
    enemySpeedMult: 0.9, enemyHpMult: 0.8, enemyDmgMult: 1, coinMult: 1.1, heartBonus: 0.15, shopPriceMult: 1,
    tags: ['敌人更弱更多', '红心掉落更高'],
  },
  {
    id: 'avarice',
    name: '贪婪深渊',
    desc: '金币遍地，但祭坛索价昂贵、敌人更硬。',
    color: '#f2c14e',
    enemySpeedMult: 1, enemyHpMult: 1.15, enemyDmgMult: 1, coinMult: 2, heartBonus: -0.05, shopPriceMult: 1.4,
    tags: ['金币 ×2', '敌人更硬', '祭坛更贵'],
  },
  {
    id: 'echo',
    name: '回响虚空',
    desc: '一切都在回响：敌人更快，但你的拾取与暴击更强。',
    color: '#6fd6ff',
    enemySpeedMult: 1.15, enemyHpMult: 1, enemyDmgMult: 1, coinMult: 1.2, heartBonus: 0, shopPriceMult: 1,
    tags: ['敌人 +15% 速度', '金币 +20%'],
  },
  {
    id: 'famine',
    name: '荒芜',
    desc: '几乎没有补给，红心稀少，商店是你的救命稻草。',
    color: '#b08a6a',
    enemySpeedMult: 1, enemyHpMult: 1, enemyDmgMult: 1.1, coinMult: 1.3, heartBonus: -0.1, shopPriceMult: 0.8,
    tags: ['红心稀少', '金币 +30%', '祭坛更便宜'],
  },
];

export const THEME_BY_ID: Record<string, ThemeDef> = Object.fromEntries(THEMES.map((t) => [t.id, t]));

export function rollTheme(rng: () => number = Math.random): ThemeDef {
  return THEMES[Math.floor(rng() * THEMES.length)];
}

export function getTheme(id: string): ThemeDef {
  return THEME_BY_ID[id] ?? THEMES[0];
}
