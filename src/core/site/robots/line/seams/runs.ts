/** What an arm can do of a seam in one go, for each way it can stand and hold its tool. */
import type { Arm, Poses } from '../../arm/types';
import { facing } from '../../arm/upright';
import type { Held, Holding } from './holding';

/** Where a joint is this far off in the next pose the arm would have to stand another way, and runs whose joints are no further apart than that are the same (rad). */
const JUMP = 0.9, SAME = 0.03;
/** Every other way to turn the tool counts as if a joint were so much further off (rad). */
const TURNED = 0.1;
const WHOLE = 2 * Math.PI;

const far = (a: readonly number[], b: readonly number[]): number => Math.max(...a.map((v, k) => Math.abs(v - b[k])));

/** The same with every joint turned back by whole turns to where it is nearest to how the arm is ready, as far as its stops let it. */
function unwound({ chain: { joints }, ready }: Arm, held: Held): Held {
  const by = joints.map(({ type, limits: [lo, hi], continuous }, k) => {
    const turn = type === 'hinge' ? WHOLE * Math.round((ready[k] - held.poses[0][k]) / WHOLE) : 0;
    return turn && (continuous || held.poses.every((q) => q[k] + turn >= lo && q[k] + turn <= hi)) ? turn : 0;
  });
  return by.some(Boolean) ? { ...held, poses: held.poses.map((q) => q.map((v, k) => v + by[k])) } : held;
}

/** The pieces of a list without a gap or a jump. */
function pieces(track: readonly (Held | null)[]): Held[][] {
  const all: Held[][] = [];
  let last: Held | null = null;
  for (const held of track) {
    if (held && last && far(last.poses.at(-1)!, held.poses[0]) < JUMP) all.at(-1)!.push(held);
    else if (held) all.push([held]);
    last = held;
  }
  return all;
}

/** The longest runs first, and of those that are as long the ones where no joint is far from how it is when the arm is ready. It takes some moments. */
export function* runsOf(arm: Arm, holding: Holding, some: readonly number[], stop: number): Generator<undefined, Held[][]> {
  const runs: { held: Held[]; far: number }[] = [], { ready, others = [] } = arm;
  let looks = 0;
  for (let turn = 0; turn < holding.turns; turn++) for (const seed of [ready, ...others]) {
    const track: (Held | null)[] = [];
    let last: Held | null = null;
    for (const i of some) {
      if (looks && looks % holding.once === 0) yield;
      looks++;
      const next: Poses | null = last && holding.holds(i, stop, turn, last.poses.at(-1)!), first: Poses | null = next ? null : holding.holds(i, stop, turn, facing(arm, seed, holding.at(i, stop)));
      const held: Held | null = next ? { i, turn, poses: next } : first && unwound(arm, { i, turn, poses: first });
      last = held ?? last;
      track.push(held);
    }
    for (const held of pieces(track)) {
      if (runs.some(({ held: h }) => h[0].i === held[0].i && h.length === held.length && far(h[0].poses[0], held[0].poses[0]) < SAME)) continue;
      runs.push({ held, far: turn * TURNED + Math.max(...held.flatMap(({ poses }) => poses.map((q) => far(q.slice(1), ready.slice(1))))) });
    }
  }
  return runs.sort((a, b) => b.held.length - a.held.length || a.far - b.far).map(({ held }) => held);
}
