// 精灵资源：加载预渲染的像素化 PNG，并按逻辑像素尺寸绘制。
// 这些 PNG 已经是最终像素化结果，绘制时禁止平滑，且不做任何缩放处理。

export interface SpriteMeta {
  /** 显示尺寸（游戏逻辑像素） */
  display: number;
  /** 脚底在图像高度中的比例（来自 manifest 的 bottomFrac） */
  bottomFrac: number;
}

// 与 public/sprites/manifest.json（v2）保持一致
export const SPRITE_META: Record<string, SpriteMeta> = {
  'player-rogue': { display: 32, bottomFrac: 0.844 },
  'player-guardian': { display: 32, bottomFrac: 0.844 },
  'player-warlock': { display: 32, bottomFrac: 0.844 },
  'player-ranger': { display: 32, bottomFrac: 0.844 },
  'player-berserker': { display: 32, bottomFrac: 0.844 },
  'enemy-slime': { display: 24, bottomFrac: 0.833 },
  'enemy-bat': { display: 24, bottomFrac: 0.833 },
  'boss-eye': { display: 64, bottomFrac: 0.812 },
};

const images = new Map<string, HTMLImageElement>();
const ready = new Set<string>();

/** 武器 id 列表（与 WEAPONS 对齐），每把有待机与挥击两张 */
const WEAPON_IDS = [
  'shortsword', 'longsword', 'dagger', 'spear', 'warhammer',
  'scythe', 'rapier', 'voidfang', 'staff', 'bow',
];

/** 载入所有精灵；在无 Image 的环境（如测试沙箱）里安全跳过 */
export function loadSprites(base = 'sprites/'): void {
  if (typeof Image === 'undefined') return;
  const load = (name: string, file: string): void => {
    const img = new Image();
    img.onload = () => ready.add(name);
    img.onerror = () => { /* 缺失则回退到程序化绘制 */ };
    img.src = `${base}${file}`;
    images.set(name, img);
  };
  for (const name of Object.keys(SPRITE_META)) load(name, `${name}.png`);
  // 武器：weapon-<id> 与 weapon-<id>-swing
  for (const id of WEAPON_IDS) {
    load(`weapon-${id}`, `weapon-${id}.png`);
    load(`weapon-${id}-swing`, `weapon-${id}-swing.png`);
  }
}

export function hasSprite(name: string): boolean {
  return ready.has(name);
}

/**
 * 绘制精灵，返回是否成功。
 * cx：水平中心；footY：脚底所在的世界坐标 y；flip：是否水平翻转。
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  name: string,
  cx: number,
  footY: number,
  flip = false,
  alpha = 1,
): boolean {
  if (!ready.has(name)) return false;
  const img = images.get(name);
  const meta = SPRITE_META[name];
  if (!img || !meta) return false;
  const size = meta.display;
  const left = flip ? cx + size / 2 : cx - size / 2;
  const top = footY - meta.bottomFrac * size;

  const prevSmoothing = ctx.imageSmoothingEnabled;
  const prevAlpha = ctx.globalAlpha;
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.save();
    ctx.translate(Math.round(left), 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, Math.round(top), size, size);
    ctx.restore();
  } else {
    ctx.drawImage(img, Math.round(left), Math.round(top), size, size);
  }
  ctx.globalAlpha = prevAlpha;
  ctx.imageSmoothingEnabled = prevSmoothing;
  return true;
}

// 武器精灵：32×32，握把/支点在 (9.5, 22.5)
const WEAPON_SIZE = 32;
const WEAPON_PIVOT_X = 9.5;
const WEAPON_PIVOT_Y = 22.5;

/**
 * 绘制武器精灵，返回是否成功。
 * pivotX/pivotY：握把的世界坐标；angle：弧度，0 指向右；swing：是否用挥击帧。
 */
export function drawWeaponSprite(
  ctx: CanvasRenderingContext2D,
  weaponId: string,
  pivotX: number,
  pivotY: number,
  angle: number,
  swing: boolean,
): boolean {
  const name = swing ? `weapon-${weaponId}-swing` : `weapon-${weaponId}`;
  if (!ready.has(name)) return false;
  const img = images.get(name);
  if (!img) return false;

  const prevSmoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(angle);
  ctx.drawImage(img, -WEAPON_PIVOT_X, -WEAPON_PIVOT_Y, WEAPON_SIZE, WEAPON_SIZE);
  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmoothing;
  return true;
}
