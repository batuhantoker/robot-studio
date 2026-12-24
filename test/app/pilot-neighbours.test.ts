/** Pilot among other robots: it never drives into one, and never gets stuck on one. */
import * as THREE from 'three';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PilotController } from '@/app/controller/pilot/controller';
import type { Studio } from '@/app/controller/studio';
import type { RobotSession } from '@/app/robots/session';
import type { RobotBase } from '@/app/state/types';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { limbQ } from '@/core/chain/limbs/types';
import { identityTransform } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';

const FRAME = 1 / 60;
const listeners = vi.hoisted(() => new Map<string, ((e: unknown) => void)[]>());
// The model is posed here: MuJoCo has nothing to say about a robot made of points.
vi.mock('@/app/robots/session', async (original) => ({
  ...(await original<object>()),
  pose: (s: { posed: number[] }, q: number[]) => (s.posed = q),
}));

beforeEach(() => {
  listeners.clear();
  vi.stubGlobal('addEventListener', (type: string, fn: (e: unknown) => void) => listeners.set(type, [...(listeners.get(type) ?? []), fn]));
});
afterAll(() => vi.unstubAllGlobals());

type Kind = 'legs' | 'skid' | 'steered';
const at = (p: Vec3) => ({ ...identityTransform(), p });

/** Four legs of hip roll, hip pitch and knee, its knees bent forward, or four wheels, under a body 0.6 m long that is all points. */
function robot(kind: Kind) {
  const joint = (axis: Vec3, p: Vec3, limits: [number, number], continuous = false) => ({ name: 'j', type: 'hinge' as const, fixed: at(p), axis, limits, q0: 0, continuous });
  const corners = [[0.25, 0.15, 'front left'], [0.25, -0.15, 'front right'], [-0.25, 0.15, 'rear left'], [-0.25, -0.15, 'rear right']] as const;
  let n = 0;
  const limbs = corners.map(([x, y, name]) => {
    const turn = 5 * 2 * Math.PI, steers = kind === 'steered' && x > 0;
    const joints = kind === 'legs'
      ? [joint([1, 0, 0], [x, y, 0], [-1, 1]), joint([0, 1, 0], [0, 0, 0], [-2, 2]), joint([0, 1, 0], [0, 0, -0.2], [0, 2.6])]
      : [...(steers ? [joint([0, 0, 1], [x, y, -0.2], [-0.6, 0.6])] : []), joint([0, 1, 0], steers ? [0, 0.4 * y, 0] : [x, y, -0.2], [-turn, turn], true)];
    const chain = { name, base: identityTransform(), joints, tip: at(kind === 'legs' ? [0, 0, -0.2] : [0, 0, 0]), masses: [], gravity: [0, 0, -9.81] };
    return { name: `${name} ${kind === 'legs' ? 'leg' : 'wheel'}`, chain, index: joints.map(() => n++) };
  });
  const joints = limbs.flatMap((l) => l.chain.joints), home = limbs.flatMap((l) => (kind === 'legs' ? [0, -0.6, 1.2] : l.index.map(() => 0)));
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.1)));
  return { id: kind, category: kind === 'legs' ? 'legged' : 'mobile', limbs, joints, home, posed: home, assembly: { root, floorZ: -0.33 } } as unknown as RobotSession & { posed: number[] };
}

/** What stands on the stage: whatever a point of the robot must not get into. `height` is how high its frame is drawn. */
type Other = (p: Vec3) => boolean;
const wall = (x: number): Other => (p) => p[0] >= x;
const plate = (x: number, thick: number): Other => (p) => p[0] >= x && p[0] <= x + thick;

interface Setup {
  start?: RobotBase;
  height?: (q: number[]) => number;
}

const FOOT = { a: 'foot', b: 'UR5e · wrist_2', robot: 'r2' };

function pilot(kind: Kind, other: Other | null, { start = { x: 0, y: 0, yaw: 0 }, height = () => 0.33 }: Setup = {}) {
  const s = robot(kind), on = new Map<string, (st: unknown) => void>();
  let drawn = height(s.home), looks = 0;
  /** Its feet or wheels, its knees, and the edge of its body, on the stage. */
  const touches = (q: number[], base: RobotBase, z = drawn) => {
    const pts: Vec3[] = [];
    for (let x = -0.3; x <= 0.31; x += 0.05) for (const y of [-0.15, 0, 0.15]) pts.push([x, y, 0]);
    for (const l of s.limbs) {
      const f = chainFrames(l.chain, limbQ(l, q));
      pts.push(...f.origins, f.tip.p);
    }
    const [c, n] = [Math.cos(base.yaw), Math.sin(base.yaw)];
    return !!other && pts.some((p) => other([base.x + c * p[0] - n * p[1], base.y + n * p[0] + c * p[1], z + p[2]]));
  };
  if (other) s.neighbours = (q, drive = { x: 0, y: 0, yaw: 0 }) => (looks++, touches(q, drive) ? [FOOT] : []);
  const mode = { mode: 'pilot', explode: 0 };
  const p = new PilotController({
    session: s,
    store: { state: mode, on: ([key]: string[], fn: (st: unknown) => void) => on.set(key, on.get(key) ?? fn), set() {} },
    viewport: {
      canvas: { addEventListener() {}, style: {} }, overlay: new THREE.Group(), bystanderKeys: () => ['r2'],
      stage: { camera: new THREE.PerspectiveCamera(32), controls: { target: new THREE.Vector3(), update() {} } },
      setWorldShift() {}, supportBelow: () => -Infinity, sceneryHit: () => null, props: () => ({ near: () => null }),
      settleActive: () => ((drawn = height(s.posed)), []), keepView: () => () => {},
    },
  } as unknown as Studio);
  on.get('mode')!(mode);
  p.pose = { ...start };
  const q = () => (p as unknown as { q: number[] }).q;
  const key = (type: string, code: string) => listeners.get(type)!.forEach((fn) => fn({ code, target: null, preventDefault() {} }));
  /** Hold keys down for a while; true when at no frame, as then drawn, did it touch. */
  const hold = (codes: string, seconds: number, dt = FRAME) => {
    let clear = true;
    const keys = codes.split(' ').filter(Boolean);
    keys.forEach((c) => key('keydown', c));
    for (let t = 0; t < seconds; t += dt) {
      p.step(s, dt);
      drawn = height(q());
      clear &&= !touches(q(), p.pose);
    }
    keys.forEach((c) => key('keyup', c));
    return clear;
  };
  return { p, s, q, ready: q(), hold, touches, looks: () => looks };
}

const FAR = 1.2;

describe('Pilot with another robot in the way', () => {
  for (const kind of ['legs', 'skid', 'steered'] as const) {
    it(`stops just short of it, stands still there, and says who it is (${kind})`, () => {
      const { p, q, hold, touches } = pilot(kind, wall(FAR));
      expect(p.kind()).toBe(kind === 'legs' ? 'legs' : 'wheels');
      expect(hold('KeyW', 12)).toBe(true);
      expect(p.blockedBy).toBe('foot ↔ UR5e · wrist_2');
      // Half a centimetre on is still clear; a few more would have touched.
      expect(touches(q(), { ...p.pose, x: p.pose.x + 0.005 })).toBe(false);
      expect(touches(q(), { ...p.pose, x: p.pose.x + 0.05 })).toBe(true);
      const [pose, joints] = [{ ...p.pose }, [...q()]];
      hold('KeyW', 1);
      expect(p.pose).toEqual(pose);
      q().forEach((v, i) => expect(v).toBeCloseTo(joints[i], 6));
      expect(p.speed()).toBe(0);
    });

    it(`backs off from it (${kind})`, () => {
      const { p, hold } = pilot(kind, wall(FAR));
      hold('KeyW', 12);
      const { x } = p.pose;
      expect(hold('KeyS', 4)).toBe(true);
      expect(p.pose.x).toBeLessThan(x - 0.2);
    });

    it(`still moves where the room is tighter than the gap it keeps (${kind})`, () => {
      // 2 cm ahead of its nose, or of a knee it lifts, and 2 cm behind its tail.
      const front = kind === 'legs' ? 0.425 : 0.32;
      for (const dt of [FRAME, 0.25]) {
        const { p, hold } = pilot(kind, (v) => v[0] >= front || v[0] <= -0.32);
        for (const [key, way] of [['KeyW', 1], ['KeyS', -1], ['KeyW', 1]] as const) {
          const { x } = p.pose;
          expect(hold(key, 1, dt)).toBe(true);
          expect(way * (p.pose.x - x)).toBeGreaterThan(0.005);
          const { pose } = p;
          hold(key, 1, dt);
          expect(p.pose).toEqual(pose);
        }
      }
    });

    it(`never steps through something thin, however slow the frames (${kind})`, () => {
      for (const dt of [0.05, 0.25]) {
        const { p, hold } = pilot(kind, plate(FAR, 0.04));
        expect(hold('KeyW ShiftLeft', 10, dt)).toBe(true);
        expect(p.pose.x).toBeLessThan(FAR - 0.25);
      }
    });

    it(`can leave when it touches from the start (${kind})`, () => {
      const { p, q, hold, touches } = pilot(kind, wall(FAR), { start: { x: FAR - 0.2, y: 0, yaw: 0 } });
      expect(touches(q(), p.pose)).toBe(true);
      hold('KeyS', 3);
      expect(touches(q(), p.pose)).toBe(false);
      expect(hold('KeyW', 12)).toBe(true);
    });

    it(`drives as ever when nothing is near (${kind})`, () => {
      const alone = pilot(kind, null), watched = pilot(kind, wall(100));
      for (const { hold } of [alone, watched]) {
        hold('KeyW', 1);
        hold('KeyW KeyA', 1);
        hold('KeyS KeyD', 0.7);
      }
      expect(watched.p.pose).toEqual(alone.p.pose);
      expect(watched.q()).toEqual(alone.q());
      expect(watched.p.blocked).toBe(false);
    });
  }

  for (const kind of ['legs', 'skid'] as const) {
    it(`never swings a corner past a post between two slow frames (${kind})`, () => {
      const post: Other = (v) => Math.hypot(v[0] - 0.1625, v[1] - 0.281) < 0.02;
      for (const yaw of [0, 0.04, 0.08, 0.12, 0.16, 0.2]) {
        const { p, hold } = pilot(kind, post, { start: { x: 0, y: 0, yaw } });
        expect(hold('KeyA ShiftLeft', 8, 0.25)).toBe(true);
        expect(p.pose.yaw).toBeLessThan(0.6);
      }
    });
  }

  it('goes only where it also fits at rest and with either foot up, so it can stop there and leave again', () => {
    const { stances } = pilot('legs', null).p as unknown as { stances: number[][] };
    expect(stances).toHaveLength(3);
    for (const stance of stances) {
      const { p, s, hold } = pilot('legs', wall(100));
      s.neighbours = (q, drive) => (drive!.x > 0.5 && q.every((v, i) => Math.abs(v - stance[i]) < 1e-9) ? [FOOT] : []);
      hold('KeyW', 8);
      const { x } = p.pose;
      expect(x).toBeGreaterThan(0.4);
      expect(x).toBeLessThanOrEqual(0.5);
      expect(p.blockedBy).toBe('foot ↔ UR5e · wrist_2');
      hold('KeyS', 3);
      expect(p.pose.x).toBeLessThan(x - 0.2);
    }
  });

  it('backs off from where it stands too close to lift a knee', () => {
    const { p, hold, touches } = pilot('legs', wall(FAR), { start: { x: FAR - 0.386, y: 0, yaw: 0 } });
    const [rest, ...lifted] = (p as unknown as { stances: number[][] }).stances;
    expect(touches(rest, p.pose)).toBe(false);
    expect(lifted.every((q) => touches(q, p.pose))).toBe(true);
    expect(hold('KeyS', 3)).toBe(true);
    expect(p.pose.x).toBeLessThan(FAR - 0.6);
  });

  it('drives off where there is no room to turn a front wheel', () => {
    // A post a hair ahead of the left one, which swings forward as it steers right.
    const { p, hold } = pilot('steered', (v) => Math.hypot(v[0] - 0.2705, v[1] - 0.21) < 0.02);
    expect(hold('KeyS KeyD', 3)).toBe(true);
    expect(p.pose.x).toBeLessThan(-0.3);
  });

  it('puts its feet down wherever it is stopped', () => {
    for (const dt of [FRAME, 0.05, 0.25]) for (const x of [0.6, 0.65, 0.7, 0.75, 0.8]) for (const keys of ['KeyW', 'KeyW ShiftLeft']) {
      const { p, q, ready, hold } = pilot('legs', plate(x, 0.04));
      expect(hold(keys, 6, dt)).toBe(true);
      expect(p.blockedBy).not.toBeNull();
      q().forEach((v, i) => expect(v).toBeCloseTo(ready[i], 1));
    }
  });

  it('stays as it is when nothing at all is clear, and goes on from there', () => {
    const { p, s, q, hold } = pilot('legs', wall(100));
    hold('KeyW', 1.1);
    const [joints, pose] = [[...q()], { ...p.pose }];
    const same = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
    s.neighbours = (now, at) => (same(now, joints) && same(Object.values(at!), Object.values(pose)) ? [] : [FOOT]);
    for (const keys of ['KeyW', 'KeyS', '']) hold(keys, 0.3);
    expect(q()).toEqual(joints);
    expect(p.pose).toEqual(pose);
    s.neighbours = () => [];
    hold('KeyW', FRAME);
    expect(Math.max(...q().map((v, i) => Math.abs(v - joints[i])))).toBeLessThan(0.15);
    hold('KeyW', 1);
    expect(p.pose.x).toBeGreaterThan(pose.x + 0.1);
  });

  for (const kind of ['legs', 'skid'] as const) for (const key of ['KeyW', 'KeyS']) {
    it(`scrapes past a robot that has moved up against its side (${kind}, ${key})`, () => {
      // A knee between two points of its side: a centimetre either way, and one of them is in it.
      const { p, hold } = pilot(kind, (v) => Math.hypot(v[0] - 0.025, v[1] - 0.165) < 0.02);
      expect(hold(key, 8)).toBe(true);
      expect(Math.abs(p.pose.x)).toBeGreaterThan(0.5);
      expect(Math.abs(p.pose.y)).toBeLessThan(0.01);
    });
  }

  it('slides along it and turns away from it', () => {
    const { p, hold } = pilot('legs', wall(FAR));
    hold('KeyW', 12);
    const { x, y, yaw } = p.pose;
    expect(hold('KeyW KeyQ', 2)).toBe(true);
    expect(p.pose.y).toBeGreaterThan(y + 0.05);
    expect(p.pose.x).toBeCloseTo(x, 1);
    hold('KeyS', 0.6);
    expect(hold('KeyA', 2)).toBe(true);
    expect(p.pose.yaw).toBeGreaterThan(yaw + 0.5);
  });

  it('turns the other way at once after a turn was held back', () => {
    // A wall along its right side: its nose would swing into it.
    const { p, hold } = pilot('skid', (v) => v[1] <= -0.18);
    hold('KeyD', 3);
    const { yaw } = p.pose;
    expect(p.blockedBy).not.toBeNull();
    hold('KeyA', 0.25);
    expect(p.pose.yaw).toBeGreaterThan(yaw + 0.02);
  });

  it('looks at the height it will be drawn at, not the one it had', () => {
    // Its body comes down as a leg swings, onto a shelf it would just have cleared.
    const height = (q: number[]) => 0.33 - 0.02 * Math.abs(q[1] - q[4]);
    const { hold } = pilot('legs', (v) => v[0] > 0.5 && v[2] > 0.3 && v[2] < 0.326, { height });
    expect(hold('KeyW', 8)).toBe(true);
  });

  it('asks nothing of a stage it has to itself', () => {
    const { p, s, looks } = pilot('legs', wall(FAR));
    (p as unknown as { studio: { viewport: { bystanderKeys: () => string[] } } }).studio.viewport.bystanderKeys = () => [];
    for (let k = 0; k < 10; k++) p.step(s, FRAME);
    expect(looks()).toBe(0);
  });

  it('calls scenery something, not a robot', () => {
    const { p, s, hold } = pilot('skid', wall(100));
    (p as unknown as { studio: { viewport: { supportBelow: () => number } } }).studio.viewport.supportBelow = () => s.assembly.floorZ + 0.3;
    hold('KeyW', 0.5);
    expect(p.blocked).toBe(true);
    expect(p.blockedBy).toBeNull();
  });
});
