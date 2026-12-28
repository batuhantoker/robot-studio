/** What a tool gives the dots of a part, from where it truly is and points: so what an arm only means to do doesn't count. */
import { type Vec3, add, scale } from '../../math/linear/vec';
import type { Finish } from './finishes';
import { DOT, type Patch, countOf } from './patch';
import type { Rows } from './rows';

/** A tool at work: its working end, and which way it points. */
export interface Stroke {
  finish: Finish;
  p: Vec3;
  way: Vec3;
}

/** No tool gives anything so many times as far from its middle as usual. */
const REACH = 2;

/** `got` is what each dot has, and gets more for so many seconds: all of them, or only some, as far along and across as is said. Whether it hits the part at all, and how many dots have enough now that hadn't before. */
export function coated({ dots, outs, along, across }: Patch, got: number[], { finish, p: [px, py, pz], way: [wx, wy, wz] }: Stroke, dt: number, [left, right, low, high]: readonly number[] = [0, along, 0, across]): { hits: boolean; more: number } {
  const { enough, wide } = finish, most = (REACH * wide) ** 2;
  let hits = false, more = 0;
  for (let j = low; j < high; j++) for (let i = left + j * along; i < right + j * along; i++) {
    const k = 3 * i, x = dots[k] - px, y = dots[k + 1] - py, z = dots[k + 2] - pz, far = x * wx + y * wy + z * wz, aside = x * x + y * y + z * z - far * far;
    if (aside > most) continue;
    const gives = finish.gives(far, Math.sqrt(Math.max(aside, 0)), -(outs[k] * wx + outs[k + 1] * wy + outs[k + 2] * wz));
    if (!gives) continue;
    hits = true;
    if (got[i] < enough && got[i] + gives * dt >= enough) more++;
    got[i] += gives * dt;
  }
  return { hits, more };
}

/** What each dot would get if a tool went over all places in its rows that it `gets` to. */
export function coatOf(patch: Patch, finish: Finish, { us, vs }: Pick<Rows, 'us' | 'vs'>, gets: (at: number) => boolean): number[] {
  const { along, across, long } = patch, { off, pace } = finish, got = Array.from({ length: countOf(patch) }, () => 0), dt = (((us.at(-1)! - us[0]) / Math.max(us.length - 1, 1)) * long) / pace, near = Math.ceil((REACH * finish.wide) / DOT) + 2;
  const from = (v: number, n: number) => Math.min(Math.max(Math.floor(v * n) - near, 0), n), to = (v: number, n: number) => Math.min(Math.max(Math.ceil(v * n) + near, 0), n);
  vs.forEach((v, k) => us.forEach((u, i) => {
    if (!gets(i + k * us.length)) return;
    const { p, n } = patch.at(u, v);
    coated(patch, got, { finish, p: add(p, scale(n, off)), way: scale(n, -1) }, dt, [from(u, along), to(u, along), from(v, across), to(v, across)]);
  }));
  return got;
}
