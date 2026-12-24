/** Fields made of other fields: smooth unions and cuts, an offset, a box round one, and one that remembers. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import type { Field } from './primitives';

/** Polynomial smooth minimum; `k` is roughly the fillet's width. */
function smin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

export const joined = (parts: Field[], k: number): Field => (x, y, z) => {
  let d = parts[0](x, y, z);
  for (let i = 1; i < parts.length; i++) d = smin(d, parts[i](x, y, z), k);
  return d;
};

export const common = (a: Field, b: Field, k = 0): Field => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);

export const without = (a: Field, b: Field, k = 0): Field => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);

export const inset = (a: Field, by: number): Field => (x, y, z) => a(x, y, z) + by;

/** `a` inside a box, whose faces lie at least `pad` clear of its solid; outside, a cheap bound that stays that far off. */
export function within(a: Field, lo: Vec3, hi: Vec3, pad: number): Field {
  return (x, y, z) => {
    const ox = Math.max(lo[0] - x, x - hi[0], 0), oy = Math.max(lo[1] - y, y - hi[1], 0), oz = Math.max(lo[2] - z, z - hi[2], 0);
    return ox + oy + oz > 0 ? pad + Math.sqrt(ox * ox + oy * oy + oz * oz) : a(x, y, z);
  };
}

/** Remembers the last point: a solid's parts ask for the same field at the same point many times over. */
export function once(f: Field): Field {
  let lx = NaN, ly = NaN, lz = NaN, d = 0;
  return (x, y, z) => {
    if (x !== lx || y !== ly || z !== lz) {
      d = f(x, y, z);
      lx = x;
      ly = y;
      lz = z;
    }
    return d;
  };
}
