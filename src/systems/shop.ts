// 祭坛商店：商品池、购买逻辑

import type { Player } from '../entities/player';
import { CHARM_META, CHARM_ORDER, WEAPONS, WEAPON_BY_ID, recompute } from '../entities/player';
import { FULL_HEART } from '../core/constants';

export interface ShopItem {
  kind: 'charm' | 'weapon' | 'heal';
  id?: string;
  /** 武器商品：要换成的武器 id */
  weaponId?: string;
  name: string;
  desc: string;
  color: string;
  price: number;
  sold: boolean;
}

function makeCharmItem(id: string, floorNum: number, player: Player): ShopItem {
  const meta = CHARM_META[id];
  const owned = player.charms[id] ?? 0;
  const price = Math.round(10 + floorNum * 4 + owned * 5);
  return { kind: 'charm', id, name: meta.name, desc: meta.desc, color: meta.color, price, sold: false };
}

export function rollShop(player: Player, floorNum: number, rng: () => number = Math.random): ShopItem[] {
  const pool = [...CHARM_ORDER];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const items: ShopItem[] = [makeCharmItem(pool[0], floorNum, player), makeCharmItem(pool[1], floorNum, player)];

  // 武器：提供一个不同于当前武器的替换选项
  const alternatives = WEAPONS.filter((w) => w.id !== player.weaponId);
  const offered = alternatives[Math.floor(rng() * alternatives.length)];
  if (offered) {
    items.push({
      kind: 'weapon',
      weaponId: offered.id,
      name: '换装 · ' + offered.name,
      desc: offered.desc + `（取代 ${WEAPON_BY_ID[player.weaponId]?.name ?? '当前武器'}）`,
      color: offered.color,
      price: 18 + offered.tier * 12 + floorNum * 3,
      sold: false,
    });
  } else {
    items.push({
      kind: 'heal',
      name: '深渊药剂',
      desc: '回复 1 颗心',
      color: '#ff6b6b',
      price: 10 + floorNum * 2,
      sold: false,
    });
  }
  return items;
}

/** 购买商品，成功返回 true */
export function buyItem(player: Player, item: ShopItem | undefined): boolean {
  if (!item || item.sold || player.coins < item.price) return false;
  player.coins -= item.price;
  item.sold = true;

  if (item.kind === 'charm' && item.id) {
    player.charms[item.id] = (player.charms[item.id] ?? 0) + 1;
    recompute(player);
    if (item.id === 'vitality') player.hp = player.maxHp;
  } else if (item.kind === 'weapon' && item.weaponId) {
    player.weaponId = item.weaponId;
    recompute(player);
  } else if (item.kind === 'heal') {
    player.hp = Math.min(player.maxHp, player.hp + FULL_HEART);
  }
  return true;
}
