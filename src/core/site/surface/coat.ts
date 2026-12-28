/** What a tool gives the dots of a part, from where it truly is and points: so what an arm only means to do doesn't count. */
import type { Vec3 } from '../../math/linear/vec';
import type { Finish } from './finishes';
import type { Patch } from './patch';

/** A tool at work: its working end, and which way it points. */
export interface Stroke {
  finish: Finish;
  p: Vec3;
  way: Vec3;
}

/** No tool gives anything so many times as far from its middle as usual. */
const REACH = 2;

/** `got` is what each dot has, and gets more for so many seconds. Whether it hits the part at all, and how many dots have enough now that hadn't before. */
export function coated({ dots, outs }: Patch, got: number[], { finish, p: [px, py, pz], way: [wx, wy, wz] }: Stroke, dt: number): { hits: boolean; more: number } {
  const { enough, wide } = finish, most = (REACH * wide) ** 2;
  let hits = false, more = 0;
  for (let i = 0, k = 0; i < got.length; i++, k += 3) {
    const x = dots[k] - px, y = dots[k + 1] - py, z = dots[k + 2] - pz, far = x * wx + y * wy + z * wz, aside = x * x + y * y + z * z - far * far;
    if (aside > most) continue;
    const gives = finish.gives(far, Math.sqrt(Math.max(aside, 0)), -(outs[k] * wx + outs[k + 1] * wy + outs[k + 2] * wz));
    if (!gives) continue;
    hits = true;
    if (got[i] < enough && got[i] + gives * dt >= enough) more++;
    got[i] += gives * dt;
  }
  return { hits, more };
}
