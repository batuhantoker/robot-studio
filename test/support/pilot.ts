/** Pilot in Node: a robot made of points among walls and posts, driven by keys a test holds down. Importing it stands in for the page's events. */
import * as THREE from 'three';
import { afterAll, beforeEach, vi } from 'vitest';
import { PilotController } from '@/app/controller/pilot/controller';
import type { Studio } from '@/app/controller/studio/studio';
import type { RobotSession } from '@/app/robots/session';
import type { RobotBase } from '@/app/state/types';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { limbQ } from '@/core/chain/limbs/types';
import { identityTransform } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';

export const FRAME = 1 / 60;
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

type Kind = 'legs' | 'skid' | 'steered' | 'mecanum';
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
  return { id: kind, category: kind === 'legs' ? 'legged' : 'mobile', limbs, rigs: [], joints, home, posed: home, assembly: { root, floorZ: -0.33 } } as unknown as RobotSession & { posed: number[] };
}

/** What stands on the stage: whatever a point of the robot must not get into. `height` is how high its frame is drawn. */
export type Other = (p: Vec3) => boolean;
export const wall = (x: number): Other => (p) => p[0] >= x;
export const plate = (x: number, thick: number): Other => (p) => p[0] >= x && p[0] <= x + thick;
/** Where they usually stand, ahead of the robot (m). */
export const FAR = 1.2;

interface Setup {
  start?: RobotBase;
  height?: (q: number[]) => number;
}

export const FOOT = { a: 'foot', b: 'UR5e · wrist_2', robot: 'r2' };

export function pilot(kind: Kind, other: Other | null, { start = { x: 0, y: 0, yaw: 0 }, height = () => 0.33 }: Setup = {}) {
  const s = Object.assign(robot(kind), { mecanum: kind === 'mecanum' }), on = new Map<string, (st: unknown) => void>();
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
  const mode = { mode: 'pilot', explode: 0, surroundings: { environment: 'open' } };
  const viewport = {
    canvas: { addEventListener() {}, style: {} }, overlay: new THREE.Group(), bystanderKeys: () => ['r2'], site: { visible: false },
    stage: { camera: new THREE.PerspectiveCamera(32), controls: { target: new THREE.Vector3(), update() {} } },
    setWorldShift() {}, backOff() {}, supportBelow: () => -Infinity, sceneryHit: () => null, props: () => ({ near: () => null }),
    settleActive: () => ((drawn = height(s.posed)), []), keepView: () => () => {},
  };
  const p = new PilotController({
    session: s,
    store: { state: mode, on: ([key]: string[], fn: (st: unknown) => void) => on.set(key, on.get(key) ?? fn), set() {} },
    viewport,
  } as unknown as Studio);
  on.get('mode')!(mode);
  p.pose = { ...start };
  const ground = p['pilots'].ground, q = () => ground['train'].q;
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
  return { p, s, q, viewport, stances: ground['neighbours']['stances'], ready: q(), hold, touches, looks: () => looks };
}
