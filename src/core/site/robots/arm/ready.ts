/** A pose to start work from: an arm bent over the place before it, its elbow up and its tool pointing straight down. Many rest stretched out, where they can't get anywhere. */
import { chainFrames } from '../../../chain/kinematics/frames';
import { jacobianAt } from '../../../chain/kinematics/jacobian';
import { type Vec3, norm, sub } from '../../../math/linear/vec';
import { rng } from '../../../math/random/rng';
import type { Arm } from './types';
import { endOf, facing, pointed } from './upright';

/** So many ways to begin are tried, up to so far from how it rests (rad). */
const TRIES = 24, FAR = 1.6;
/** Where its tool goes, in lengths of the arm: how far ahead, and how high against its shoulder. */
const AHEAD = [0.55, 0.45, 0.65], UP = [-0.25, -0.05], LOW = -0.35;

/** From its shoulder on, all of it stretched out (m). */
export function lengthOf({ chain, tool }: Pick<Arm, 'chain' | 'tool'>, q: readonly number[]): number {
  const { origins } = chainFrames(chain, q), all = [...origins.slice(Math.min(1, origins.length - 1)), endOf({ chain, tool }, q).p];
  return all.slice(1).reduce((sum, p, i) => sum + norm(sub(p, all[i])), 0);
}

/** How good it is to work from: bent upwards, far from its stops and from where it can't go on in some direction, and like it rests. */
function worth({ chain, tool }: Pick<Arm, 'chain' | 'tool'>, q: number[], home: readonly number[], long: number): number {
  const f = chainFrames(chain, q), end = endOf({ chain, tool }, q).p, { Jv, Jw } = jacobianAt(chain, f, end), high = f.origins.reduce((sum, p) => sum + p[2], 0) / f.origins.length / long;
  // The least it moves its tool by, whichever way: a row of what is left once the others are taken out.
  const rows = [...Jv.map((r) => r.map((v) => v / long)), ...Jw.slice(0, 2)], free: number[][] = [];
  let least = Infinity;
  for (const row of rows) {
    const rest = free.reduce((r, u) => { const by = r.reduce((s, v, k) => s + v * u[k], 0); return r.map((v, k) => v - by * u[k]); }, row), size = Math.hypot(...rest);
    least = Math.min(least, size);
    if (size > 1e-9) free.push(rest.map((v) => v / size));
  }
  const room = Math.min(...chain.joints.map((j, k) => (j.continuous || j.type !== 'hinge' ? 1 : Math.min(q[k] - j.limits[0], j.limits[1] - q[k], 1))));
  const off = q.reduce((sum, v, k) => sum + (k && k < q.length - 1 ? Math.min(Math.abs(v - home[k]), Math.PI) : 0), 0) / Math.max(q.length - 2, 1);
  return high + Math.min(least, 0.3) + 0.3 * Math.max(room, -1) - 0.15 * off;
}

/** Null for an arm that can't point its tool straight down before it. `clear` says whether it touches nothing of its own. */
export function readied(arm: Pick<Arm, 'chain' | 'tool'>, home: readonly number[], clear: (q: number[]) => boolean): number[] | null {
  const { chain } = arm, { joints } = chain, long = lengthOf(arm, home), at = chainFrames(chain, home).origins, foot = at[0], shoulder = at[Math.min(1, at.length - 1)], end = endOf(arm, home).p;
  const [dx, dy] = [end[0] - foot[0], end[1] - foot[1]], far = Math.hypot(dx, dy), [ux, uy] = far > 0.05 * long ? [dx / far, dy / far] : [1, 0], chance = rng(7);
  // One that only goes up and down a little is at the right height already, and one whose wrist bends no further than square has to reach down.
  for (const high of [...UP.map((up) => shoulder[2] + up * long), end[2], shoulder[2] + LOW * long]) {
    let best: number[] | null = null, most = -Infinity;
    for (const ahead of AHEAD) for (let i = 0; i < TRIES; i++) {
      const p: Vec3 = [foot[0] + ux * ahead * long, foot[1] + uy * ahead * long, high];
      const from = home.map((v, k) => { const [lo, hi] = joints[k].limits, to = i ? v + (joints[k].type === 'hinge' ? FAR * (2 * chance() - 1) : (hi - lo) * (chance() - 0.5)) : v; return joints[k].continuous ? to : Math.min(Math.max(to, lo), hi); });
      const q = pointed(arm, p, null, facing(arm, from, p)), good = q ? worth(arm, q, home, long) : -Infinity;
      if (q && good > most && clear(q)) [best, most] = [q, good];
    }
    if (best) return best;
  }
  return null;
}
