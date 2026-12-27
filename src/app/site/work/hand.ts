/** The arm of a loaded robot as its job on the stage needs it: with its tool, where it stands, and what it runs into. */
import type { EffectorRig } from '../../../cad/assembly/types';
import { armPart } from '../../../core/build/parts/table';
import type { Transform } from '../../../core/math/linear/transform';
import type { Solid } from '../../../core/site/kind';
import { readied } from '../../../core/site/robots/arm/ready';
import type { Arm } from '../../../core/site/robots/arm/types';
import type { Thing } from '../../../core/site/run/things';
import { barsOf } from '../../collision/bars';
import { scrapes } from '../../collision/scenery';
import { toolWeight } from '../../library/builder/tool-weight';
import { taskSetup } from '../../modes/task/setup';
import type { RobotSession } from '../../robots/session';

export interface Hand {
  arm: Arm;
  rig: EffectorRig;
  /** The whole robot with its arm like this, and the arm of a whole robot. */
  whole(q: readonly number[]): number[];
  own(q: readonly number[]): number[];
}

const things = new WeakMap<readonly Solid[], Thing[]>();

const thing = (s: Solid): Thing => ({ id: s.part, solids: [s], x: s.at.x, y: s.at.y, r: Math.hypot(s.size[0], s.size[1]) / 2 });

/** Each by itself, so that only those near the robot are looked at. */
function thingsOf(solids: readonly Solid[]): Thing[] {
  const all = things.get(solids) ?? solids.map(thing);
  things.set(solids, all);
  return all;
}

/** `at` is its own frame on the stage. A text says why it can't work. */
export function handOf(session: RobotSession, at: Transform): Hand | string {
  const setup = taskSetup(session), { collision } = session;
  if (!setup) return 'Has no tool to hold things with';
  const { ctx: { chain }, rig, limb, expand } = setup, grip = rig.grip!, whole = (q: readonly number[]) => (expand ? expand([...q]) : [...q]);
  const own = (q: readonly number[]) => (limb === undefined ? [...q] : session.limbs[limb].index.map((i) => q[i])), free = (q: number[]) => !collision?.hit(whole(q));
  const ready = readied({ chain, tool: rig.tool }, setup.home, free), id = session.recipe?.arm ?? session.id, { rating, speeds } = armPart(id) ?? {}, payload = rating?.payload ?? null;
  if (!ready) return 'Can’t point its tool straight down';
  const arm: Arm = {
    chain, tool: rig.tool, base: at, ready,
    grip: { ...grip, takes: grip.takes, onlySteel: rig.kind === 'magnet' },
    lifts: payload && payload - (session.fitted ? toolWeight(id, session.fitted).kg : 0),
    fast: speeds?.joints.map((v, k) => (chain.joints[k]?.type === 'hinge' ? (v * Math.PI) / 180 : v / 1000)), cobot: speeds?.cobot,
    touches(q, solids, gap, held) {
      grip.set(gap);
      const pose = whole(q);
      return !!collision?.hit(pose) || scrapes([{ key: '', session, q: pose, at: arm.base, body: null, running: false }], held ? [...thingsOf(solids), { ...thing(held), held: true }] : thingsOf(solids)).length > 0;
    },
    bars: (q) => barsOf(session, whole(q), arm.base),
  };
  return { arm, rig, whole, own };
}
