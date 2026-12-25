/**
 * One moment of a beat: fingertip targets reached by least squares in motor space (coupled joints move as their motor
 * does), each finger's links kept out of the cube and off its neighbours. Scored on how close the fingertips came,
 * since not every hand can do this.
 */
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { jointsFor } from '../../../../../core/prosthesis/motors';
import { cubeBoxes } from '../../../../../core/rubik/script/cube-motion';
import { fingerTarget, touching } from '../../../../../core/rubik/script/fingertip';
import { HALF, type Layout, PAD, SHADOW_LAYOUT, type ThumbSpots, TOP } from '../../../../../core/rubik/script/layout';
import type { Beat } from '../../../../../core/rubik/timeline';
import type { HandRig, RigFinger } from '../rig/types';
import { type Box, boxDistance, fingerShapes } from './clearance';
import { leastSquares } from './least-squares';

const W_TIP = 1, W_REG = 0.004, W_POSTURE = 0.003;
const W_CLEAR = 3;
/** Gap kept between neighbouring fingers' links beyond their radii; links may graze the cube by CUBE_TOUCH. */
const FINGER_GAP = 0.0025, CUBE_TOUCH = 0.0015;

/** A left hand plays the right hand's script reflected across its midline, so its turns run the other way round. */
const SWAP: Partial<Record<Beat['kind'], Beat['kind']>> = { cw: 'ccw', ccw: 'cw', yawL: 'yawR', yawR: 'yawL' };

/** The thumb's spots and the cradle are found at once; every other pose when `solveAt` is asked for it. */
export function poseSolver(rig: HandRig) {
  const { map } = rig;
  const { points, body } = fingerShapes(rig);
  let layout: Layout = { columns: rig.columns, thumb: SHADOW_LAYOUT.thumb };
  let probing: Vec3 | null = null;
  const target = (kind: Beat['kind'], f: RigFinger, phase: number): Vec3 => {
    if (probing) return probing;
    const p = fingerTarget(rig.mirror ? SWAP[kind] ?? kind : kind, f.role, phase, layout);
    const x = (rig.mirror ? -p[0] : p[0]) * rig.scale, y = p[1] * rig.scale, n = Math.hypot(x, y) || 1;
    return [x + (x / n) * ease, y + (y / n) * ease, p[2] * rig.scale];
  };
  const boxes = (kind: Beat['kind'], phase: number): Box[] =>
    cubeBoxes(kind, phase).map((b) => ({ c: b.c.map((v) => v * rig.scale) as Vec3, R: b.R, half: b.half.map((v) => v * rig.scale) as Vec3 }));

  let hits = 0, tries = 0;

  /** Damped Gauss–Newton over one group's motors: its pads onto their targets, every link clear. */
  const reachGroup = (g: HandRig['groups'][number], u: number[], kind: Beat['kind'], phase: number, cube: Box[], iterations: number) => {
    const idx = g.motors;
    const fingers = g.fingers.map((i) => rig.fingers[i]);
    const goals = fingers.map((f) => target(kind, f, phase));
    const ranges = idx.map((i) => [map.motors[i].range[0], Math.min(map.motors[i].range[1], rig.ceiling.get(i) ?? Infinity)]);
    const ref = idx.map((i) => u[i]);
    const q0 = jointsFor(map, u, rig.q0);
    const others = rig.fingers.filter((f) => !fingers.includes(f)).flatMap((f) => body(f, q0));
    const residual = (x: number[]) => {
      const v = [...u];
      idx.forEach((i, k) => (v[i] = x[k]));
      const q = jointsFor(map, v, rig.q0);
      const res: number[] = [];
      fingers.forEach((f, n) => {
        const pts = points(f, q);
        pts[0].p.forEach((c, k) => res.push(W_TIP * (c - goals[n][k])));
        pts.forEach((pt, i) => {
          const d = Math.min(...cube.map((b) => boxDistance(pt.p, b)));
          res.push(W_CLEAR * Math.max(0, pt.clear - (i < 2 ? 0 : CUBE_TOUCH) - d));
          let worst = 0;
          for (const o of others) {
            const need = pt.clear + o.clear + FINGER_GAP - Math.hypot(pt.p[0] - o.p[0], pt.p[1] - o.p[1], pt.p[2] - o.p[2]);
            if (need > worst) worst = need;
          }
          res.push(W_CLEAR * worst);
        });
      });
      x.forEach((xi, k) => res.push(W_REG * (xi - ref[k])));
      idx.forEach((i, k) => {
        const want = rig.posture.get(i);
        if (want !== undefined) res.push(W_POSTURE * (x[k] - want));
      });
      return res;
    };
    const x = leastSquares(residual, ref, ranges, iterations);
    idx.forEach((i, k) => (u[i] = x[k]));
    const q = jointsFor(map, u, rig.q0);
    fingers.forEach((f, n) => {
      if (!touching(rig.mirror ? SWAP[kind] ?? kind : kind, f.role, phase, layout)) return;
      const pad = points(f, q)[0].p;
      const miss = Math.hypot(pad[0] - goals[n][0], pad[1] - goals[n][1], pad[2] - goals[n][2]);
      tries++;
      if (miss < 0.005 * rig.scale) hits++;
    });
  };

  /** Targets eased off the cube, for a pose whose links still touch each other. */
  let ease = 0;
  const solveAt = (kind: Beat['kind'], phase: number, from: number[], iterations: number) => {
    const cube = boxes(kind, phase);
    let u = [...from];
    for (const off of [0, 0.003, 0.006, 0.01]) {
      ease = off * rig.scale;
      u = [...from];
      // Two sweeps, so every finger has seen where all the others ended up.
      for (let sweep = 0; sweep < 2; sweep++) for (const g of rig.groups) reachGroup(g, u, kind, phase, cube, iterations);
      if (!rig.touches(jointsFor(map, u, rig.q0))) {
        ease = 0;
        return u;
      }
    }
    // Nothing clean nearby: hold the last pose that was, rather than play into a contact.
    ease = 0;
    return rig.touches(jointsFor(map, from, rig.q0)) ? u : [...from];
  };

  /**
   * Where on its own face this hand's thumb can actually press: a grid of spots tried from the open hand, the nearest
   * reach kept for each job (twists on the top layer, clockwise towards the wrist, counter-clockwise towards the fingers).
   */
  const probeThumb = (): ThumbSpots => {
    const thumb = rig.fingers.findIndex((f) => f.role === 'thumb');
    const group = rig.groups.find((g) => g.fingers.includes(thumb));
    if (!group) return SHADOW_LAYOUT.thumb;
    const S = HALF + PAD.thumb;
    const tried: { y: number; z: number; miss: number }[] = [];
    for (const y of [-0.018, -0.012, -0.006, 0, 0.006, 0.012, 0.018]) for (const z of [0, 0.006, 0.012, 0.018, 0.024]) {
      const u = [...rig.open];
      probing = [(rig.mirror ? -S : S) * rig.scale, y * rig.scale, z * rig.scale];
      reachGroup({ ...group, fingers: [thumb] }, u, 'hold', 0, boxes('hold', 0), 30);
      const q = jointsFor(map, u, rig.q0);
      const pad = points(rig.fingers[thumb], q)[0].p;
      const miss = Math.hypot(pad[0] - probing[0], pad[1] - probing[1], pad[2] - probing[2]) / rig.scale;
      tried.push({ y, z, miss: rig.touches(q) ? miss + 1 : miss });
      probing = null;
    }
    const best = (ok: (t: (typeof tried)[number]) => boolean): [number, number] => {
      const pick = tried.filter(ok).reduce((a, b) => (b.miss < a.miss ? b : a), { y: 0, z: TOP, miss: Infinity });
      return [pick.y, pick.z];
    };
    const top = (t: { z: number }) => t.z >= 0.012;
    return {
      rest: best(() => true),
      cw: best((t) => top(t) && t.y <= 0),
      ccw: best((t) => top(t) && t.y >= 0),
      yawR: best((t) => t.y <= 0),
      yawL: best((t) => t.y >= 0),
      flip: best((t) => Math.abs(t.y) <= 0.012),
    };
  };
  if (!rig.tuned) layout = { columns: rig.columns, thumb: probeThumb() };

  let cradle = rig.open;
  for (let i = 0; i < 4; i++) cradle = solveAt('hold', 0, cradle, 40);
  [hits, tries] = [0, 0];
  return { cradle, solveAt, reach: () => (tries ? hits / tries : 1) };
}
