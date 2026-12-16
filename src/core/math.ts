// 通用数学与工具函数

/** 把 v 限制在 [a, b] 区间内 */
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** [a, b) 区间的随机浮点数 */
export const rand = (a: number, b: number): number => a + Math.random() * (b - a);

/** [a, b] 区间的随机整数 */
export const randInt = (a: number, b: number): number => Math.floor(rand(a, b + 1));

/** 从数组中随机取一个元素 */
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

/** 两点距离 */
export const dist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);

/** 两个角度之间的最小差值，结果在 (-π, π] */
export function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** 基于整数坐标的确定性哈希，返回 [0, 1)，用于稳定的程序化纹理 */
export function hash2(x: number, y: number): number {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

/** 线性插值 */
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
