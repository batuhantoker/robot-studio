/** One cycle, solved: the body rides the pendulum over its planned ZMP, the legs reach their feet, and both are corrected until they agree. */
import { applyTransform, invert } from '../../../math/linear/transform';
import type { P2 } from '../../../math/planar/hull';
import { pendulumPath, smoothPath, zmpOf } from '../balance';
import { type LegShape, kneeFlex, kneesBent, legShape } from '../foot';
import type { Footwork } from './footwork';
import { type Gait, SAMPLES, midFlight, wrap } from './gait';
import type { Posture } from './posture';
import { MISSED, STOP, type Standing, bodyFrame } from './standing';
import { zmpPlan } from './zmp-plan';

/** Passes of measuring the whole robot's ZMP and correcting the centre of mass for what the pendulum left out. */
const REFINE = 6;
/** Harmonics of the cycle kept in the body's final path. */
const SMOOTH = 12;
/** How far the ZMP may stray from its plan along and across the foot (m) before the centre of mass is moved for it. */
const BAND = [0.02, 0.004];
/** The same with point feet, whose support is a thin line: there is no along. */
const BAND_POINT = [0.004, 0.004];

interface Loop {
  /** At each sample, the joints and then the body's shift, roll, pitch and yaw. */
  rows: number[][];
  /** The furthest a leg was left from its foot (m). */
  worst: number;
}

export interface Cycle extends Loop {
  /** Where the centre of mass goes, fore and aft and then sideways. */
  weight: number[][];
}

/** The body carries the solver's tolerance as noise, which accelerations multiply: smooth it and let the legs follow exactly. */
function steadied({ q0, legs, centre, com, reach }: Standing, gait: Gait, { footAt, inAir }: Footwork, { bowed }: Posture, solved: Loop): number[][] | null {
  const n = q0.length;
  const sway = [0, 1].map((a) => smoothPath(solved.rows.map((r) => r[n + a]), SMOOTH));
  const fore = sway[0].reduce((x, y) => x + y, 0) / SAMPLES;
  // The trunk takes a share of the fore-aft balance so the pelvis can hold still; how much a turn of it moves the weight comes from the model.
  const probe = (pitch: number) => {
    const q = solved.rows[0].slice(0, n), c = [...solved.rows[0].slice(n)];
    c[4] = pitch;
    const inv = invert(bodyFrame(centre, c));
    legs.forEach((_, i) => reach(i, inv, footAt(i, 0), q, inAir(i, 0)));
    return applyTransform(bodyFrame(centre, c), com(q))[0];
  };
  const trunk = Math.max((probe(gait.lean + 0.02) - probe(gait.lean - 0.02)) / 0.04, 0.05);
  const finish = (sink: number) => {
    let miss = 0;
    const list = solved.rows.map((r, k) => {
      const d = sway[0][k] - fore;
      const s = k / SAMPLES, c = [fore + (1 - gait.trunkShare) * d, sway[1][k], r[n + 2] - sink, r[n + 3], Math.max(bowed(s) + gait.trunkShare * d / trunk, 0), r[n + 5]];
      const q = r.slice(0, n), inv = invert(bodyFrame(centre, c));
      legs.forEach((_, i) => {
        const left = reach(i, inv, footAt(i, s), q, inAir(i, s));
        if (!inAir(i, s)) miss = Math.max(miss, left);
      });
      return [...q, ...c];
    });
    return { list, miss };
  };
  // Rounding the sway can ask a straight leg for more than it has; a few millimetres lower gives it back.
  let sink = 0, last = finish(0);
  while (last.miss > 2e-4 && sink < 0.02) last = finish((sink += 0.004));
  // A planted foot that cannot stay put is not a gait this body can do.
  if (last.miss > 1e-3) return null;
  return last.list;
}

export function solveCycle(standing: Standing, gait: Gait, footwork: Footwork, posture: Posture): Cycle | null {
  const { robot, q0, footing, body, legs, centre, com, points, gravity, pull, trunkJoints, contacts, stand } = standing;
  const { feet, footAt, inAir } = footwork, { turn, sunk, bowed, upper, rise } = posture;
  const n = q0.length, dt = gait.period / SAMPLES;
  const shapes = legs.map((p) => legShape(robot, q0, p.limb, body.left));
  const swingMid = midFlight(gait);

  const script = gait.script;
  const zmp = zmpPlan(feet, gait, body.forward, body.left, SAMPLES).map((p, k): P2 => {
    const w = script?.weight?.(k / SAMPLES) ?? 0;
    return [p[0] + body.left[0] * w, p[1] + body.left[1] * w];
  });
  const weight = [0, 1].map((a) => pendulumPath(zmp.map((p) => p[a]), gait.period, pull));

  const ready = kneesBent(robot, q0, legs.map((p, i) => ({ limb: p.limb, shape: shapes[i] })), body.forward, trunkJoints);
  /** What the legs add to the body's height so that the whole robot rises and falls smoothly, not in jerks with each knee. */
  const lift = new Array<number>(SAMPLES).fill(0);
  const solveLoop = (top: number, from: number[][] | null): Loop => {
    const q = from ? from[0].slice(0, n) : [...ready], c = from ? from[0].slice(n) : [0, 0, top, 0, gait.lean, 0];
    const rows: number[][] = [];
    let worst = 0;
    for (let k = 0; k < SAMPLES; k++) {
      const s = k / SAMPLES;
      upper(s, q);
      c[2] = top - gait.dip * (1 - rise[k]) + lift[k] - (gait.bob ?? 0) * sunk(s);
      c[3] = gait.hipRoll * turn(s) - body.forward[0] * (script?.lean?.(s) ?? 0);
      c[4] = bowed(s);
      c[5] = -gait.hipTurn * turn(s);
      worst = Math.max(worst, stand(feet.map((_, i) => footAt(i, s)), c, [weight[0][k], weight[1][k]], q, legs.map((_, i) => inAir(i, s))));
      if (worst > MISSED) break;
      rows.push([...q, ...c]);
    }
    return { rows, worst };
  };
  const pinched = (rows: number[][]) => legs.some((p) => robot.limbs[p.limb].index.some((i) => {
    const [lo, hi] = robot.joints[i].limits;
    return rows.some((r) => r[i] - lo < STOP || hi - r[i] < STOP);
  }));

  const legLength = centre[2] - footing.floor, band = contacts.some(Boolean) ? BAND_POINT : BAND;
  let top = -(gait.crouch ?? 0.05) * legLength, solved = solveLoop(top, null);
  if (solved.worst > MISSED) return null;
  const refine = (passes: number) => {
    for (let pass = 0; pass < passes; pass++) {
      const measured = zmpOf(solved.rows.map((r) => {
        const T = bodyFrame(centre, r.slice(n));
        return points(r.slice(0, n)).map((b) => ({ m: b.m, p: applyTransform(T, b.p) }));
      }), dt, gravity, footing.floor);
      const kept = [...weight.map((w) => [...w]), [...lift]];
      [0, 1].forEach((a) => {
        // Inside a band the ZMP may wander: chasing it exactly would pump the pelvis for no gain in balance.
        const off = zmp.map((p, k) => {
          const e = p[a] - measured[k][a];
          return Math.sign(e) * Math.max(Math.abs(e) - band[a], 0);
        });
        const fix = pendulumPath(off, gait.period, pull);
        weight[a] = weight[a].map((v, k) => v + 0.8 * fix[k]);
      });
      const height = solved.rows.map((r) => applyTransform(bodyFrame(centre, r.slice(n)), com(r.slice(0, n)))[2]);
      const steady = smoothPath(height, script ? SMOOTH : 2 * legs.length);
      height.forEach((v, k) => (lift[k] += 0.8 * (steady[k] - v)));
      const next = solveLoop(top, solved.rows);
      if (next.rows.length < SAMPLES) {
        [weight[0], weight[1]] = kept;
        lift.splice(0, SAMPLES, ...kept[2]);
        return;
      }
      solved = next;
    }
  };
  // Up from a safe crouch until the standing knee reaches its mark, short of the stop where a foot would slide.
  const shaped = legs.findIndex((_, i) => shapes[i]);
  const straighten = () => {
    if (shaped < 0) return;
    const limb = legs[shaped].limb, shape = shapes[shaped] as LegShape;
    const mid = Math.round(wrap(swingMid[(shaped + 1) % legs.length]) * SAMPLES) % SAMPLES;
    let limit = 0.03;
    for (let i = 0; i < 8; i++) {
      const flex = kneeFlex(robot, solved.rows[mid].slice(0, n), limb, shape);
      if (Math.abs(flex - gait.knee) < 0.02) return;
      // Near straight a leg's length goes as thigh · shin / length · flex²/2.
      const want = 0.5 * (flex * flex - gait.knee * gait.knee) * shape.thigh * shape.shin / (shape.thigh + shape.shin);
      const step = Math.min(Math.max(want, -limit), limit);
      const next = solveLoop(top + step, solved.rows);
      if (next.worst > 1e-3 || next.rows.length < SAMPLES || pinched(next.rows)) limit /= 2;
      else {
        top += step;
        solved = next;
      }
    }
  };
  refine(REFINE);
  straighten();
  refine(2);
  if (solved.rows.length < SAMPLES || solved.worst > MISSED) return null;
  const rows = steadied(standing, gait, footwork, posture, solved);
  return rows && { rows, weight, worst: solved.worst };
}
