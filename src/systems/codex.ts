// 图鉴：从各数据表汇总武器、符文、遗物、角色的条目。

import { WEAPONS, CHARM_META, CHARM_ORDER, CHARACTERS } from '../entities/player';
import { RELIC_META, RELIC_ORDER } from './relics';

export interface CodexEntry {
  name: string;
  desc: string;
  color: string;
  glyph: string;
  /** 额外标签，例如武器的手感关键词 */
  tag?: string;
}

export interface CodexCategory {
  id: string;
  label: string;
  entries: CodexEntry[];
}

function weaponTag(w: (typeof WEAPONS)[number]): string {
  const speed = w.attackSpeedMult >= 1.3 ? '极快' : w.attackSpeedMult >= 1.05 ? '快' : w.attackSpeedMult <= 0.7 ? '慢' : '中';
  const range = w.rangeMult >= 1.5 ? '超长' : w.rangeMult >= 1.15 ? '长' : w.rangeMult <= 0.85 ? '短' : '中';
  const arc = w.arc >= 1.7 ? '大范围' : w.arc <= 0.7 ? '精准' : '扇形';
  return `速度${speed} · 距离${range} · ${arc}`;
}

export function buildCodex(): CodexCategory[] {
  return [
    {
      id: 'weapons',
      label: '武器',
      entries: WEAPONS.map((w) => ({
        name: w.name,
        desc: w.desc,
        color: w.color,
        glyph: '⚔',
        tag: weaponTag(w),
      })),
    },
    {
      id: 'charms',
      label: '符文',
      entries: CHARM_ORDER.map((id) => {
        const m = CHARM_META[id];
        return { name: m.name, desc: m.desc, color: m.color, glyph: m.glyph };
      }),
    },
    {
      id: 'relics',
      label: '遗物',
      entries: RELIC_ORDER.map((id) => {
        const m = RELIC_META[id];
        return { name: m.name, desc: m.desc, color: m.color, glyph: m.glyph };
      }),
    },
    {
      id: 'characters',
      label: '角色',
      entries: CHARACTERS.map((c) => ({
        name: c.name,
        desc: `${c.tagline}　技能「${c.special.name}」：${c.special.desc}`,
        color: c.color,
        glyph: '☗',
      })),
    },
  ];
}
