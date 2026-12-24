/** How a robot stands: where it touches the floor, and the middle of its volume for a model that states no weights. */
import type { Vec3 } from '@/core/math/linear/vec';
import type { Triangles } from './surface';

/** What comes this close to the floor touches it (m): the Create 3's wheels hang 2 mm high, for want of a spring. */
const TOUCH = 0.003;
/** Closer together than this it is one contact (m): a foot made of two bodies. */
const APART = 0.04;

interface Patch {
  x: [number, number];
  y: [number, number];
}

const middle = (p: Patch): [number, number] => [(p.x[0] + p.x[1]) / 2, (p.y[0] + p.y[1]) / 2];
const grown = (p: Patch, x: number, y: number): Patch => ({ x: [Math.min(p.x[0], x), Math.max(p.x[1], x)], y: [Math.min(p.y[0], y), Math.max(p.y[1], y)] });

/** Where a mesh meets the level z: its corners below, and where its edges pass through. */
function below({ xyz: t }: Triangles, z: number): [number, number][] {
  const out: [number, number][] = [];
  for (let q = 0; q < t.length; q += 9) {
    for (let s = 0; s < 3; s++) {
      const a = q + 3 * s, b = q + 3 * ((s + 1) % 3), [za, zb] = [t[a + 2] - z, t[b + 2] - z];
      if (za <= 0) out.push([t[a], t[a + 1]]);
      if (za * zb < 0) out.push([t[a] + ((t[b] - t[a]) * za) / (za - zb), t[a + 1] + ((t[b + 1] - t[a + 1]) * za) / (za - zb)]);
    }
  }
  return out;
}

/** The middle of every contact, from straight ahead round by the left. A wheel or a foot is one; the trunk can have several (castors). */
export function contacts(parts: Triangles[], floor: number, onTrunk: (module: string) => boolean): [number, number][] {
  const patches: Patch[] = [];
  for (const module of new Set(parts.map((p) => p.module))) {
    const own: Patch[] = [], apart = onTrunk(module) ? APART : Infinity;
    for (const [x, y] of parts.filter((p) => p.module === module).flatMap((p) => below(p, floor + TOUCH))) {
      const i = own.findIndex((p) => x > p.x[0] - apart && x < p.x[1] + apart && y > p.y[0] - apart && y < p.y[1] + apart);
      if (i < 0) own.push({ x: [x, x], y: [y, y] });
      else own[i] = grown(own[i], x, y);
    }
    patches.push(...own);
  }
  const found: [number, number][] = [];
  for (const p of patches.map(middle)) if (found.every((f) => Math.hypot(f[0] - p[0], f[1] - p[1]) > APART)) found.push(p);
  const c = [0, 1].map((k) => found.reduce((t, p) => t + p[k], 0) / found.length);
  // The small turn keeps a castor straight ahead first, whichever side of the middle it is a hair on.
  const turn = (p: [number, number]) => (Math.atan2(p[1] - c[1], p[0] - c[0]) + 2 * Math.PI + 0.05) % (2 * Math.PI);
  return found.sort((a, b) => turn(a) - turn(b));
}

/** The middle of the volume the robot's shapes enclose. */
export function volumeMiddle(parts: Triangles[]): Vec3 {
  const sum: Vec3 = [0, 0, 0];
  let all = 0;
  for (const { xyz: t } of parts) {
    const own: Vec3 = [0, 0, 0];
    let volume = 0;
    for (let q = 0; q < t.length; q += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.subarray(q, q + 9);
      const v = (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
      volume += v;
      own[0] += (v * (ax + bx + cx)) / 4;
      own[1] += (v * (ay + by + cy)) / 4;
      own[2] += (v * (az + bz + cz)) / 4;
    }
    // A mesh wound inside out encloses a negative volume.
    all += Math.abs(volume);
    for (let k = 0; k < 3; k++) sum[k] += Math.sign(volume) * own[k];
  }
  return [sum[0] / all, sum[1] / all, sum[2] / all];
}
