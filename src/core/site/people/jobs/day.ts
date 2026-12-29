/** What all people do in every step, whatever their job is. */
import { into } from '../../frames';
import type { ItemField, NumberField } from '../../kind';
import type { Say } from '../../run/behaviour';
import { goesOn } from '../hands/deed';
import { levels } from '../hands/level';
import { holds } from '../hands/load';
import { PERSON } from '../person';
import { givesWay } from '../walk/go';
import { handsHeldUp, heldUp } from '../walk/held';
import { appear, someone } from '../walk/others/crowd';
import { getsOut } from '../walk/out';
import { type Walker, type WalkerMemory, does, halt, walker } from '../walk/walker';
import { lets, say } from './words';

export interface WorkerMemory extends WalkerMemory {
  /** What they do, and what keeps their hands from it at the moment. */
  say: Say;
  held: Say | null;
}

export const worker = (first: Say = say('waits', 'Looks for something to do')): WorkerMemory => ({ ...walker(), say: first, held: null });
export const says = ({ say: said, held }: WorkerMemory): Say => held ?? said;

/** Who has no round of their own stands where they are put, with what they hold. */
export function moved(now: Walker<WorkerMemory>): void {
  for (const good of now.goods()) good.at = into(now.m.at, good.at);
  now.m.at = { x: 0, y: 0, yaw: 0 };
}

/** Seconds they look about after someone has put them somewhere else. */
const RESTS = 0.5;

export const pace: NumberField = { type: 'number', label: 'Pace', min: 0.5, max: 1.7, step: 0.1, start: 1.3, unit: 'm/s' };
export const look: NumberField = { type: 'number', label: 'Looks', min: 1, max: 8, step: 1, start: 1, unit: '' };

/** Something they take things from or bring them to; a machine in a line is only fed by its conveyors. */
export const place = (label: string): ItemField => ({ type: 'item', label, start: '', takes: (kind) => !!kind.stands && (kind.group !== 'machines' || !!kind.nests) });

/** Somebody has picked up their item and put it down elsewhere: nothing they knew of the stage is where it was. */
function wasMoved({ m, at }: Walker): boolean {
  const { home } = m;
  if (home && home.x === at.x && home.y === at.y && home.yaw === at.yaw) return false;
  m.home = { x: at.x, y: at.y, yaw: at.yaw };
  return home !== null;
}

/** Whether they have to get out of something first, or away from it. */
function isIn(now: Walker<WorkerMemory>): boolean {
  const { m } = now, out = getsOut(now);
  if (out === 'no') return false;
  m.spot = null;
  if (out === 'shut') m.say = say('blocked', 'Can’t get out of here');
  return true;
}

/** One step of somebody with a job: `job` is what they do when nothing else comes first. */
export function lives(now: Walker<WorkerMemory>, quick: number, job: () => void): void {
  const { m, dt } = now;
  if (wasMoved(now)) {
    halt(m);
    [m.deed, m.spot, m.yields, m.rest] = [null, null, '', RESTS];
    if (!m.load) [m.hands, m.apart] = [null, 0];
  }
  m.held = null;
  if (m.rest > 0) {
    m.rest = Math.max(0, m.rest - dt);
    does(m, 'stands', dt);
  } else if (m.deed && m.deed.step !== 'goes') {
    goesOn(now);
    m.held = handsHeldUp(now);
  } else if (!isIn(now)) {
    if (givesWay(now, quick)) m.say = someone(now, m.yields)?.what === 'robot' ? lets(now.around.layout, m.yields) : say('waits', 'Makes way');
    else {
      job();
      m.say = heldUp(now) ?? m.say;
    }
  }
  levels(now);
  holds(now);
  appear(now, PERSON.r);
}
