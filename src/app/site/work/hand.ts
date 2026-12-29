/** The arm of a loaded robot as its job on the stage needs it: with its tool, where it stands, and what it runs into. */
import type { EffectorRig } from '../../../cad/assembly/types';
import { armPart } from '../../../core/build/parts/table';
import type { Transform } from '../../../core/math/linear/transform';
import type { Solid } from '../../../core/site/kind';
import { othersOf, readied } from '../../../core/site/robots/arm/ready';
import type { Arm } from '../../../core/site/robots/arm/types';
import type { Thing } from '../../../core/site/run/things';
import { barsOf } from '../../collision/bars';
import { PLANNED, scrapes } from '../../collision/scenery';
import { toolWeight } from '../../library/builder/tool-weight';
import { type Limb, limbOf, toolLimb } from '../../modes/task/limb';
import { taskSetup } from '../../modes/task/setup';
import type { RobotSession } from '../../robots/session';
import { coversOf, weldsOf } from './covers';

export interface Hand {
  arm: Arm;
  rig: EffectorRig;
  /** The whole robot with its arm like this, and the arm of a whole robot. */
  whole(q: readonly number[]): number[];
  own(q: readonly number[]): number[];
  /** Its jaws, if it has any, are that far open; as they are with nothing to do when nothing is said. Cups follow what is so much further than the tool under each. */
  opens(gap?: number, deep?: readonly number[]): void;
}

const things = new WeakMap<readonly Solid[], Thing[]>();

const thing = (s: Solid): Thing => ({ id: s.part, solids: [s], x: s.at.x, y: s.at.y, r: Math.hypot(s.size[0], s.size[1]) / 2 });

/** Each by itself, so that only those near the robot are looked at. */
function thingsOf(solids: readonly Solid[]): Thing[] {
  const all = things.get(solids) ?? solids.map(thing);
  things.set(solids, all);
  return all;
}

/** The limb with the tool it works with: one that holds things, or else one that works on parts. */
function atWork(s: RobotSession): (Limb & { rig: EffectorRig; limb?: number }) | null {
  const setup = taskSetup(s), limb = setup ? null : toolLimb(s, 0, (r) => !!(coversOf(r) || weldsOf(r)));
  if (setup) return { chain: setup.ctx.chain, home: setup.home, expand: setup.expand, rig: setup.rig, limb: setup.limb };
  return limb === null ? null : { ...limbOf(s, limb), rig: s.rigs[limb]!, limb };
}

/** `at` is its own frame on the stage. A text says why it can't work. */
export function handOf(session: RobotSession, at: Transform): Hand | string {
  const on = atWork(session), { collision } = session;
  if (!on) return session.rigs.some((r) => r && r.kind !== 'flange') ? 'Its tool can’t do that' : 'Has no tool to work with';
  const { chain, home, rig, limb, expand } = on, { grip, run } = rig, wide = weldsOf(rig), covers = coversOf(rig) ?? undefined, isFine = !!(covers || wide), stands = isFine || grip?.takes === 'top' || !!grip?.bolts, whole = (q: readonly number[]) => (expand ? expand([...q]) : [...q]);
  const own = (q: readonly number[]) => (limb === undefined ? [...q] : session.limbs[limb].index.map((i) => q[i])), free = (q: number[]) => !collision?.hit(whole(q));
  const ready = readied({ chain, tool: rig.tool }, home, free), id = session.recipe?.arm ?? session.id, { rating, speeds } = armPart(id) ?? {}, payload = rating?.payload ?? null;
  if (!ready) return 'Can’t point its tool straight down';
  const opens = (gap = grip?.rest ?? wide, deep?: readonly number[]) => {
    grip?.follows?.(deep);
    if (gap !== undefined) grip?.set(gap);
    if (gap !== undefined && wide) run!.set(1 - gap / wide, 0, Infinity);
  };
  let others: number[][] | undefined;
  const arm: Arm = {
    // Only worked out for one that asks.
    get others() {
      return stands ? (others ??= othersOf({ chain, tool: rig.tool }, ready, free)) : undefined;
    },
    chain, tool: rig.tool, base: at, ready,
    grip: grip ? { ...grip, takes: grip.takes, onlySteel: rig.kind === 'magnet' } : { min: 0, max: wide ?? 0 }, covers, welds: !!wide,
    lifts: payload && payload - (session.fitted ? toolWeight(id, session.fitted).kg : 0),
    fast: speeds?.joints.map((v, k) => (chain.joints[k]?.type === 'hinge' ? (v * Math.PI) / 180 : v / 1000)), cobot: speeds?.cobot,
    touches(q, solids, gap, held, to, deep) {
      opens(gap, deep);
      const pose = whole(q);
      return !!collision?.hit(pose) || scrapes([{ key: '', session, q: pose, to: to && whole(to), at: arm.base, body: null, running: false }], held ? [...thingsOf(solids), { ...thing(held), held: true }] : thingsOf(solids), isFine ? PLANNED : undefined).length > 0;
    },
    bars: (q) => barsOf(session, whole(q), arm.base),
  };
  return { arm, rig, whole, own, opens };
}
