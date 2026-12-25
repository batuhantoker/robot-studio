/** A person on the move: from what is remembered of them to how the body stands now. */
import * as THREE from 'three';
import type { Doing, PersonMemory } from '../../../../core/site/people/person';
import type { Spot } from '../../../../core/site/types';
import { ease } from '../body/follow';
import { resting, turning, walking } from './body';
import { stepLength } from './feet/gait';
import type { Legs } from './feet/places';
import { type Held, putFeet, toward } from './feet/planted';
import { type Steps, goOn, stepsOf } from './feet/steps';
import { type Hold, reach } from './reach';
import type { Rig } from './rig';
import { rested, stance } from './stance';

/** Seconds in which arms go over to something or let go of it, and how fast empty hands close on it (m/s). */
const OVER = 0.33, CLOSING = 1.4;
/** Between the palms when there is nothing in the hands (m). */
const FREE = 0.22;

/** What the drawing keeps from one moment to the next. It can always do without: `fresh` makes it from the memory alone. */
interface Kept {
  time: number;
  walked: number;
  at: Spot;
  steps: Steps;
  feet: Held | null;
  hold: Hold;
  /** What it was told last. */
  hands: boolean;
  does: Doing;
  /** What the hands are still short of their place after a jump (m), and the seconds it takes to make up for it. */
  short: THREE.Vector3;
  late: number;
}

const wide = ({ apart }: PersonMemory): number => apart || FREE;

function fresh(m: PersonMemory, time: number, legs: Legs): Kept {
  const [x, y, z] = m.hands ?? [0.3, 0, 1], held = m.hands ? 1 : 0;
  return { time, walked: m.walked, at: { ...m.at }, steps: stepsOf(m, legs), feet: null, hold: { x, y, z, gap: wide(m), held, busy: m.does === 'works' ? 1 : 0, walks: 0, empty: !m.apart }, hands: !!m.hands, does: m.does, short: new THREE.Vector3(), late: 0 };
}

/** Whether it is told something else than before. */
function differs({ hold, hands, does, walked, at }: Kept, m: PersonMemory): boolean {
  return hands !== !!m.hands || does !== m.does || walked !== m.walked || at.x !== m.at.x || at.y !== m.at.y || at.yaw !== m.at.yaw || (!!m.hands && (m.hands[0] !== hold.x || m.hands[1] !== hold.y || m.hands[2] !== hold.z));
}

const v = new THREE.Vector3();

function hands(k: Kept, m: PersonMemory, dt: number): void {
  const { hold } = k;
  if (m.hands) {
    const [x, y, z] = m.hands, jump = Math.hypot(x - hold.x, y - hold.y, z - hold.z);
    if (hold.held > 0 && jump > 0.04 + 3 * dt) {
      k.short.multiplyScalar(ease(k.late / OVER)).add(v.set(hold.x - x, hold.y - y, hold.z - z));
      k.late = OVER;
    }
    if (hold.held <= 0) hold.gap = wide(m);
    [hold.x, hold.y, hold.z] = [x, y, z];
    hold.empty = !m.apart;
  }
  k.late = Math.max(k.late - dt, 0);
  hold.gap = toward(hold.gap, wide(m), CLOSING * dt);
  hold.held = toward(hold.held, m.hands ? 1 : 0, dt / OVER);
  hold.busy = toward(hold.busy, m.does === 'works' ? 1 : 0, dt / OVER);
}

/** Poses `rig` from a memory; `own` seconds keep people from breathing in step. */
export function mover(rig: Rig, own: number): (m: PersonMemory, time: number) => void {
  const s = stance(), ankle = rig.joint('ankle'), legs: Legs = { long: rig.leg[0] + rig.leg[1], ahead: ankle.x, aside: ankle.y };
  let kept: Kept | null = null;
  return (m, time) => {
    const dt = kept ? time - kept.time : -1, moved = kept ? m.walked - kept.walked : 0, far = kept ? Math.hypot(m.at.x - kept.at.x, m.at.y - kept.at.y) : 0;
    // Back in time, somewhere else at once, or changed while time stands still: begin anew.
    if (!kept || dt < 0 || dt > 1 || moved < 0 || moved > 0.1 + 2.5 * dt || far > moved + 0.3 || (!dt && differs(kept, m))) kept = fresh(m, time, legs);
    else if (dt > 0) {
      goOn(kept.steps, m, legs, kept.at, moved, dt);
      hands(kept, m, dt);
      Object.assign(kept, { time, walked: m.walked, at: { ...m.at }, hands: !!m.hands, does: m.does });
    }
    const { steps, hold, short, late } = kept, share = ease(steps.walk), held = ease(hold.held), size = Math.min(steps.stride / stepLength(1.31, legs.long), 1.15), lag = ease(late / OVER);
    hold.walks = share;
    rested(s, rig.hang);
    walking(s, steps.phase + steps.lag, share, size, Math.max(steps.pace, 0.5), held);
    turning(s, steps.way.round);
    resting(s, time + own, 1 - share, 1 - 0.75 * held);
    reach(s, rig, { ...hold, x: hold.x + short.x * lag, y: hold.y + short.y * lag, z: hold.z + short.z * lag }, time + own);
    kept.feet = putFeet(s, rig, kept.at, steps, legs, kept.feet, Math.min(size, 1.05), Math.max(dt, 0));
    rig.stand(s);
  };
}
