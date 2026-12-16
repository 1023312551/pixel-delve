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

/** 载入所有精灵；在无 Image 的环境（如测试沙箱）里安全跳过 */
export function loadSprites(base = 'sprites/'): void {
  if (typeof Image === 'undefined') return;
  for (const name of Object.keys(SPRITE_META)) {
    const img = new Image();
    img.onload = () => ready.add(name);
    img.onerror = () => { /* 缺失则回退到程序化绘制 */ };
    img.src = `${base}${name}.png`;
    images.set(name, img);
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
