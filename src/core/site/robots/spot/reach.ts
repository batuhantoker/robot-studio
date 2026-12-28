/** How an arm stands over what is round it with its tool straight down, by how far out and how high that is. What has been worked out is kept. */
import { chainFrames } from '../../../chain/kinematics/frames';
import type { Vec3 } from '../../../math/linear/vec';
import { FINE, stepped } from '../../edit/snap/grid';
import { out, turned } from '../../frames';
import type { Spot } from '../../types';
import type { Arm } from '../arm/types';
import { endOf, pointed } from '../arm/upright';

/** Over each point it gets so much higher too, to come from there (m). */
export const OVER = 0.1;
/** Points this far apart are looked at (m). */
const STEP = 0.05;
/** Further from where it can't go any more it doesn't matter (in steps). */
const FAR = 3;
/** An arm stands square to the hall if it can, or half or a sixth of that; and its first joint stays so far from its stops (rad). */
const SQUARES = [90, 45, 15].map((deg) => (deg * Math.PI) / 180), STOPS = 0.05;

export interface Reached {
  q: readonly number[];
  /** How far it is from there to where it can't go (m). */
  spare: number;
}

/** The narrowest angle with all these directions in it: its middle, and how wide it is (rad). */
function fan(ways: readonly number[]): { middle: number; wide: number } {
  const all = ways.map((v) => turned(v)).sort((a, b) => a - b), gaps = all.map((v, i) => (all[i + 1] ?? all[0] + 2 * Math.PI) - v), most = Math.max(...gaps), after = gaps.indexOf(most), wide = 2 * Math.PI - most;
  return { middle: (all[after + 1] ?? all[0]) + wide / 2, wide };
}

export class Reach {
  /** Its first joint turns the arm about the vertical: from the middle of how far that goes, it can turn so far to each side; and where its tool is then, in its own frame (rad). Null for an arm that is built otherwise. */
  readonly turns: { half: number; middle: number } | null;
  /** Where that joint is in its own frame. */
  readonly axis: Vec3;
  private readonly front: number;
  private readonly rows = new Map<number, (readonly number[] | null)[]>();

  constructor(private readonly arm: Arm, private readonly long: number) {
    const { chain, ready } = arm, [first] = chain.joints, { origins: [axis], axes: [way] } = chainFrames(chain, ready), { p } = endOf(arm, ready);
    [this.axis, this.front] = [axis, Math.atan2(p[1] - axis[1], p[0] - axis[0])];
    const [lo, hi] = first.continuous ? [ready[0] - 2 * Math.PI, ready[0] + 2 * Math.PI] : first.limits;
    this.turns = first.type === 'hinge' && Math.abs(way[2]) > 0.99 ? { half: (hi - lo) / 2, middle: this.front + Math.sign(way[2]) * ((lo + hi) / 2 - ready[0]) } : null;
  }

  /** Where its foot could be with its first joint about there, for that to turn to all of these ways. */
  feet(x: number, y: number, ways: readonly number[]): Spot[] {
    const { turns, axis: [ax, ay] } = this;
    if (!turns) return [];
    const { middle, wide } = fan(ways), play = turns.half - STOPS - wide / 2, best = middle - turns.middle;
    return SQUARES.map((by) => Math.round(best / by) * by).filter((yaw) => Math.abs(yaw - best) <= play).map((yaw) => { const at = out({ x, y, yaw: turned(yaw) }, { x: -ax, y: -ay, yaw: 0 }); return { ...at, x: stepped(at.x, FINE), y: stepped(at.y, FINE) }; });
  }

  /** Its pose with the tool so far out from its first joint and so high in its own frame, facing the way it is ready; null where it doesn't get. */
  at(out: number, high: number): Reached | null {
    const row = this.row(Math.round(high / STEP)), i = Math.floor(out / STEP), q = row[i];
    if (!q || !row[i + 1]) return null;
    let n = 1;
    while (n < FAR && row[i - n] && row[i + 1 + n]) n++;
    return { q, spare: n * STEP };
  }

  private row(k: number): (readonly number[] | null)[] {
    const was = this.rows.get(k);
    if (was) return was;
    const { arm, axis: [x, y], front } = this, row: (readonly number[] | null)[] = [null];
    let last: readonly number[] = arm.ready;
    for (let i = 1; i * STEP <= this.long + STEP; i++) {
      const p: Vec3 = [x + i * STEP * Math.cos(front), y + i * STEP * Math.sin(front), k * STEP], q = pointed(arm, p, null, last), gets = q && pointed(arm, [p[0], p[1], p[2] + OVER], null, q);
      row.push(gets ? q : null);
      if (gets) last = q;
    }
    this.rows.set(k, row);
    return row;
  }
}
