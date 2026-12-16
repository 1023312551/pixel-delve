// 地牢生成：随机房间 + 走廊连接 + 起点/楼梯/祭坛定位

import { MAP_W, MAP_H, TILE } from '../core/constants';
import type { Room, Vec2 } from '../core/constants';
import { randInt, pick, dist } from '../core/math';
import { rollModifier, type FloorModifier } from '../systems/modifiers';

export type EventKind = 'treasure' | 'curse' | 'shrine';

export interface Dungeon {
  map: Uint8Array;
  rooms: Room[];
  start: Vec2;
  stairs: Vec2;
  altar: Vec2 | null;
  event: { kind: EventKind; x: number; y: number; used: boolean } | null;
  modifier: FloorModifier | null;
  isBossFloor: boolean;
}

function roomsOverlap(a: Room, b: Room, pad: number): boolean {
  return (
    a.x - pad < b.x + b.w &&
    a.x + a.w + pad > b.x &&
    a.y - pad < b.y + b.h &&
    a.y + a.h + pad > b.y
  );
}

export function generateDungeon(floorNum: number, bossEvery: number): Dungeon {
  const map = new Uint8Array(MAP_W * MAP_H); // 0 = 墙, 1 = 地
  const rooms: Room[] = [];

  for (let attempt = 0; attempt < 80 && rooms.length < 9; attempt++) {
    const w = randInt(5, 9);
    const h = randInt(4, 7);
    const x = randInt(1, MAP_W - w - 2);
    const y = randInt(1, MAP_H - h - 2);
    const room: Room = { x, y, w, h };
    if (rooms.some((o) => roomsOverlap(room, o, 1))) continue;
    rooms.push(room);
  }

  const carve = (x: number, y: number): void => {
    if (x > 0 && y > 0 && x < MAP_W - 1 && y < MAP_H - 1) map[y * MAP_W + x] = 1;
  };

  for (const r of rooms) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) carve(x, y);
    }
  }

  const corridor = (ax: number, ay: number, bx: number, by: number): void => {
    const midX = Math.floor((ax + bx) / 2);
    for (let x = Math.min(ax, midX); x <= Math.max(ax, midX); x++) { carve(x, ay); carve(x, ay + 1); }
    for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) { carve(midX, y); carve(midX + 1, y); }
    for (let x = Math.min(midX, bx); x <= Math.max(midX, bx); x++) { carve(x, by); carve(x, by + 1); }
  };

  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1];
    const b = rooms[i];
    corridor(
      Math.floor(a.x + a.w / 2), Math.floor(a.y + a.h / 2),
      Math.floor(b.x + b.w / 2), Math.floor(b.y + b.h / 2),
    );
  }
  if (rooms.length > 2) {
    const a = rooms[rooms.length - 1];
    const b = rooms[0];
    corridor(Math.floor(a.x + a.w / 2), Math.floor(a.y + a.h / 2),
             Math.floor(b.x + b.w / 2), Math.floor(b.y + b.h / 2));
  }

  const centerOf = (r: Room): Vec2 => ({ x: (r.x + r.w / 2) * TILE, y: (r.y + r.h / 2) * TILE });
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

  // 事件房：在既不是起点、也不是楼梯的房间里放一个宝箱/诅咒神龛/祭坛事件
  const eventCandidates = rooms.filter(
    (r) => r !== startRoom && r !== stairsRoom && (!altarRoom || r !== altarRoom),
  );
  let event: Dungeon['event'] = null;
  if (eventCandidates.length) {
    const er = pick(eventCandidates);
    const c = centerOf(er);
    const kind: EventKind = pick<EventKind>(['treasure', 'curse', 'shrine']);
    event = { kind, x: c.x, y: c.y, used: false };
  }

  return {
    map, rooms, start, stairs, altar, event,
    modifier: rollModifier(floorNum),
    isBossFloor: floorNum % bossEvery === 0,
  };
}
