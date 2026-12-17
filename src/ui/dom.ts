// DOM 界面：HUD、心形血量、提示、各类覆盖层

import type { Player } from '../entities/player';
import { CHARM_META, CHARM_ORDER, WEAPON_BY_ID } from '../entities/player';
import type { ShopItem } from '../systems/shop';
import { RELIC_META } from '../systems/relics';
import type { Settings } from '../systems/save';
import type { Mode } from '../state';

const $ = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing element #${id}`);
  return el;
};

export interface Ui {
  hearts: HTMLElement;
  charms: HTMLElement;
  floorText: HTMLElement;
  themeText: HTMLElement;
  weaponText: HTMLElement;
  coinText: HTMLElement;
  bestText: HTMLElement;
  muteBtn: HTMLButtonElement;
  bossBar: HTMLElement;
  bossFill: HTMLElement;
  toast: HTMLElement;
  overlay: HTMLElement;
  titleScreen: HTMLElement;
  deathScreen: HTMLElement;
  pauseScreen: HTMLElement;
  shopScreen: HTMLElement;
  deathStats: HTMLElement;
  shopList: HTMLElement;
  shopCoins: HTMLElement;
  characterList: HTMLElement;
  startBtn: HTMLButtonElement;
  settingsBtn: HTMLButtonElement;
  slotList: HTMLElement;
  settingsScreen: HTMLElement;
  volumeRange: HTMLInputElement;
  sfxRange: HTMLInputElement;
  volumeVal: HTMLElement;
  sfxVal: HTMLElement;
  hintsToggle: HTMLInputElement;
  clearSavesBtn: HTMLButtonElement;
  settingsCloseBtn: HTMLButtonElement;
  codexBtn: HTMLButtonElement;
  pauseCodexBtn: HTMLButtonElement;
  saveQuitBtn: HTMLButtonElement;
  codexCloseBtn: HTMLButtonElement;
  codexScreen: HTMLElement;
  codexTabs: HTMLElement;
  codexGrid: HTMLElement;
  restartBtn: HTMLButtonElement;
}

export function getUi(): Ui {
  return {
    hearts: $('hearts'),
    charms: $('charms'),
    floorText: $('floorText'),
    themeText: $('themeText'),
    weaponText: $('weaponText'),
    coinText: $('coinText'),
    bestText: $('bestText'),
    muteBtn: $('muteBtn') as HTMLButtonElement,
    bossBar: $('bossBar'),
    bossFill: $('bossFill'),
    toast: $('toast'),
    overlay: $('overlay'),
    titleScreen: $('titleScreen'),
    deathScreen: $('deathScreen'),
    pauseScreen: $('pauseScreen'),
    shopScreen: $('shopScreen'),
    deathStats: $('deathStats'),
    shopList: $('shopList'),
    shopCoins: $('shopCoins'),
    characterList: $('characterList'),
    startBtn: $('startBtn') as HTMLButtonElement,
    settingsBtn: $('settingsBtn') as HTMLButtonElement,
    slotList: $('slotList'),
    settingsScreen: $('settingsScreen'),
    volumeRange: $('volumeRange') as HTMLInputElement,
    sfxRange: $('sfxRange') as HTMLInputElement,
    volumeVal: $('volumeVal'),
    sfxVal: $('sfxVal'),
    hintsToggle: $('hintsToggle') as HTMLInputElement,
    clearSavesBtn: $('clearSavesBtn') as HTMLButtonElement,
    settingsCloseBtn: $('settingsCloseBtn') as HTMLButtonElement,
    codexBtn: $('codexBtn') as HTMLButtonElement,
    pauseCodexBtn: $('pauseCodexBtn') as HTMLButtonElement,
    saveQuitBtn: $('saveQuitBtn') as HTMLButtonElement,
    codexCloseBtn: $('codexCloseBtn') as HTMLButtonElement,
    codexScreen: $('codexScreen'),
    codexTabs: $('codexTabs'),
    codexGrid: $('codexGrid'),
    restartBtn: $('restartBtn') as HTMLButtonElement,
  };
}

let charmSignature = '';
let heartSignature = '';

function updateHearts(ui: Ui, player: Player): void {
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

function updateCharms(ui: Ui, player: Player): void {
  const relics = player.relics ?? [];
  const sig = CHARM_ORDER.map((k) => `${k}:${player.charms[k] ?? 0}`).join('|') + '#' + relics.join(',');
  if (sig === charmSignature) return;
  charmSignature = sig;
  const charmHtml = CHARM_ORDER
    .filter((k) => player.charms[k])
    .map((k) => {
      const m = CHARM_META[k];
      return `<span class="charm" style="color:${m.color};border-color:${m.color}55">${m.glyph}${player.charms[k]}</span>`;
    })
    .join('');
  const relicHtml = relics
    .map((id) => {
      const m = RELIC_META[id];
      if (!m) return '';
      return `<span class="charm relic" title="${m.name}：${m.desc}" style="color:${m.color};border-color:${m.color}77">${m.glyph}</span>`;
    })
    .join('');
  ui.charms.innerHTML = relicHtml + charmHtml;
}

export function resetHudCache(): void {
  charmSignature = '';
  heartSignature = '';
}

export function updateHud(
  ui: Ui,
  player: Player,
  floorNum: number,
  bestFloor: number,
  boss: { hp: number; maxHp: number } | null,
  isBossFloor: boolean,
  theme?: { name: string; color: string },
): void {
  updateHearts(ui, player);
  updateCharms(ui, player);
  ui.floorText.textContent = `第 ${floorNum} 层`;
  if (theme) {
    ui.themeText.textContent = theme.name;
    ui.themeText.style.color = theme.color;
  }
  ui.weaponText.textContent = WEAPON_BY_ID[player.weaponId]?.name ?? '短剑';
  ui.coinText.textContent = '◆ ' + player.coins;
  ui.bestText.textContent = '最佳 ' + bestFloor;

  if (boss && boss.hp > 0 && isBossFloor) {
    ui.bossBar.classList.remove('hidden');
    ui.bossFill.style.width = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) + '%';
  } else {
    ui.bossBar.classList.add('hidden');
  }
}

const SCREENS = ['titleScreen', 'deathScreen', 'pauseScreen', 'shopScreen', 'settingsScreen', 'codexScreen'] as const;

export function showScreen(ui: Ui, screen: HTMLElement): void {
  ui.overlay.classList.remove('hidden');
  for (const name of SCREENS) {
    ui[name].classList.toggle('hidden', ui[name] !== screen);
  }
}

export function hideOverlay(ui: Ui): void {
  ui.overlay.classList.add('hidden');
}

export function renderShop(ui: Ui, items: ShopItem[], coins: number, onBuy: (i: number) => void, onClose: () => void): void {
  ui.shopCoins.textContent = '◆ ' + coins;
  ui.shopList.innerHTML =
    items
      .map((it, i) => {
        const afford = coins >= it.price && !it.sold;
        const cls = it.sold ? 'sold' : '';
        const label = it.sold ? '已售出' : '◆ ' + it.price;
        return `<button class="shop-item ${cls}" data-i="${i}" ${afford ? '' : 'disabled'}>
        <span class="si-main"><b style="color:${it.color}">${it.name}</b><small>${it.desc}</small></span>
        <span class="si-price">${label}</span>
      </button>`;
      })
      .join('') +
    `<button class="shop-item shop-close" data-close="1"><span class="si-main"><b>离开祭坛</b><small>按 E 或 Esc 也可以</small></span><span class="si-price">→</span></button>`;

  ui.shopList.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const el = btn as HTMLButtonElement;
      if (el.dataset.close) { onClose(); return; }
      onBuy(Number(el.dataset.i));
    });
  });
}

export function renderDeathStats(ui: Ui, stats: { floor: number; kills: number; coins: number; weapon: string; time: string; best: number }): void {
  ui.deathStats.innerHTML =
    `<div class="stat"><b>${stats.floor}</b><span>层数</span></div>` +
    `<div class="stat"><b>${stats.kills}</b><span>击杀</span></div>` +
    `<div class="stat"><b>${stats.coins}</b><span>金币</span></div>` +
    `<div class="stat"><b>${stats.weapon}</b><span>武器</span></div>` +
    `<div class="stat"><b>${stats.time}</b><span>时间</span></div>` +
    `<div class="stat"><b>${stats.best}</b><span>最佳</span></div>`;
}

export function showToast(ui: Ui, msg: string, seconds = 1.6): number {
  ui.toast.textContent = msg;
  ui.toast.classList.add('show');
  return seconds;
}

export function hideToast(ui: Ui): void {
  ui.toast.classList.remove('show');
}

export function setMuteVisual(ui: Ui, muted: boolean): void {
  ui.muteBtn.classList.toggle('off', muted);
  ui.muteBtn.textContent = muted ? '♪̸' : '♪';
}

export interface CharacterCard {
  id: string;
  name: string;
  tagline: string;
  color: string;
  specialName: string;
  specialDesc: string;
}

export function renderCharacters(ui: Ui, cards: CharacterCard[], selectedId: string, onSelect: (id: string) => void): void {
  ui.characterList.innerHTML = cards
    .map(
      (c) => `<button class="char-card ${c.id === selectedId ? 'selected' : ''}" data-id="${c.id}" style="--char-color:${c.color}">
        <span class="char-name" style="color:${c.color}">${c.name}</span>
        <span class="char-tag">${c.tagline}</span>
        <span class="char-special"><b>${c.specialName}</b> ${c.specialDesc}</span>
      </button>`,
    )
    .join('');
  ui.characterList.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLButtonElement).dataset.id;
      if (id) onSelect(id);
    });
  });
}

export type { Mode };

export interface SlotInfo {
  slot: number;
  floor: number;
  characterName: string;
  time: string;
}

export function renderSlots(ui: Ui, slots: Array<SlotInfo | null>, onContinue: (slot: number) => void, onDelete: (slot: number) => void): void {
  if (slots.every((s) => !s)) {
    ui.slotList.innerHTML = '';
    return;
  }
  ui.slotList.innerHTML =
    `<div class="slot-head">存档槽位</div>` +
    slots
      .map((s, i) => {
        if (!s) return `<div class="slot empty"><span class="slot-label">槽位 ${i + 1}</span><span class="slot-meta">空</span></div>`;
        return `<div class="slot" data-slot="${i}">
          <span class="slot-label">槽位 ${i + 1}</span>
          <span class="slot-meta">第 ${s.floor} 层 · ${s.characterName} · ${s.time}</span>
          <span class="slot-actions">
            <button class="slot-btn" data-continue="${i}">继续</button>
            <button class="slot-btn slot-del" data-delete="${i}">删除</button>
          </span>
        </div>`;
      })
      .join('');

  ui.slotList.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const el = btn as HTMLButtonElement;
      if (el.dataset.continue !== undefined) onContinue(Number(el.dataset.continue));
      else if (el.dataset.delete !== undefined) onDelete(Number(el.dataset.delete));
    });
  });
}

export function renderSettings(ui: Ui, s: Settings): void {
  ui.volumeRange.value = String(Math.round(s.volume * 100));
  ui.sfxRange.value = String(Math.round(s.sfxVolume * 100));
  ui.volumeVal.textContent = Math.round(s.volume * 100) + '%';
  ui.sfxVal.textContent = Math.round(s.sfxVolume * 100) + '%';
  ui.hintsToggle.checked = s.showHints;
}

export interface CodexCategoryView {
  id: string;
  label: string;
  entries: Array<{ name: string; desc: string; color: string; glyph: string; tag?: string }>;
}

/** 渲染图鉴；activeId 是当前选中的分类 */
export function renderCodex(ui: Ui, categories: CodexCategoryView[], activeId: string, onTab: (id: string) => void): void {
  ui.codexTabs.innerHTML = categories
    .map((c) => `<button class="codex-tab ${c.id === activeId ? 'active' : ''}" data-tab="${c.id}">${c.label}</button>`)
    .join('');

  const active = categories.find((c) => c.id === activeId) ?? categories[0];
  ui.codexGrid.innerHTML = active.entries
    .map(
      (e) => `<div class="codex-entry">
        <span class="codex-glyph" style="color:${e.color};border-color:${e.color}55">${e.glyph}</span>
        <span class="codex-body">
          <b style="color:${e.color}">${e.name}</b>
          <small>${e.desc}</small>
          ${e.tag ? `<em>${e.tag}</em>` : ''}
        </span>
      </div>`,
    )
    .join('');

  ui.codexTabs.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLButtonElement).dataset.tab;
      if (id) onTab(id);
    });
  });
}

