/** How a machine runs that someone loads through its door: the door, the part in it, and a program that can be stopped and gone on with. */
import { turned } from '../../frames';
import type { Good } from '../../goods';
import type { Made } from '../../kind';
import { isAs } from '../../loose/all';
import type { LooseId } from '../../loose/ready';
import type { Behaviour, Order, Say } from '../../run/behaviour';
import type { Pose, Settings } from '../../types';
import { type Program, left, onward } from './program';

export interface Tended {
  at: 'open' | 'shuts' | 'works' | 'stops' | 'opens';
  /** What is in it: nothing, a raw part, one that is cut in part, or one that is done. */
  has: '' | 'raw' | 'begun' | 'done';
  /** How far the door is open, from 0 to 1. */
  door: number;
  /** The line its program is at, and the share of it that has gone by. */
  line: number;
  /** How far it has drawn back from its work: 1 with the part at the door. */
  back: number;
  /** Seconds the part has lain there with the door open. */
  lain: number;
  /** How tightly its jaws hold the part, from 0 to 1. */
  grip: number;
  /** Someone has stopped it, so it doesn't start by itself. */
  held: boolean;
}

export interface Work<S extends Settings> {
  takes: LooseId;
  /** For the user: "Milling", "a metal block". */
  doing: string;
  wants: string;
  /** What is in `done` of a part once it is finished. */
  mark: string;
  program(it: Made<S>): Program;
  /** Seconds its door takes. */
  slides(it: Made<S>): number;
  /** Where the part is held. */
  part(it: Made<S>, m: Tended): Pose;
  /** The part lies in there by its own weight: turned round as well, and let go of as soon as the door opens. */
  lies?: true;
}

/** After that long (s) it starts by itself: hands and grippers are out by then. */
export const PAUSE = 3;
/** Drawing back to the door takes that long (s), and so do the jaws to close or open. */
export const RETREAT = 1.8;
const GRIPS = 0.4;
/** On a part that is cut in part: it looks finished then, and its machine draws what is still to go. */
export const BEGUN = 'begun';

export const IDLE: Tended = { at: 'open', has: '', door: 1, line: 0, back: 0, lain: 0, grip: 0, held: false };

const toward = (v: number, to: number, by: number): number => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export function tended<S extends Settings & { auto: boolean }>(work: Work<S>): Behaviour<S, Tended> {
  const stateOf = (g: Good | undefined): Tended['has'] => (!g ? '' : g.done.includes(work.mark) ? 'done' : g.done.includes(BEGUN) ? 'begun' : 'raw');
  const mark = (g: Good, as: string) => (g.done = [...g.done.filter((d) => d !== BEGUN), as]);
  const seconds = (it: Made<S>, m: Tended) => `${Math.max(1, Math.ceil(left(work.program(it), m.line) - 1e-6))} s left`;
  const rests = (it: Made<S>, m: Tended): Say => {
    if (m.has === 'begun') return { state: 'off', text: `Stopped, ${seconds(it, m)}` };
    if (m.held || !it.set.auto) return { state: 'waits', text: 'Waits to be started' };
    return { state: 'works', text: `Starts in ${Math.max(1, Math.ceil(PAUSE - m.lain - 1e-6))} s` };
  };

  const orders = (m: Tended): Order[] => {
    if (m.at === 'open' && (m.has === 'raw' || m.has === 'begun')) return [{ id: 'start', label: 'Start' }];
    return m.at === 'shuts' || m.at === 'works' ? [{ id: 'stop', label: 'Stop' }] : [];
  };

  return {
    start: () => ({ ...IDLE }),
    step(now) {
      const { it, m, dt } = now, [good] = now.goods(), program = work.program(it), slide = dt / work.slides(it);
      m.has = stateOf(good);
      if (m.at === 'open') {
        const fresh = m.has === 'raw' || m.has === 'begun';
        m.lain = fresh && it.set.auto && !m.held ? m.lain + dt : 0;
        if (m.lain >= PAUSE) m.at = 'shuts';
      } else if (m.at === 'shuts') {
        m.door = toward(m.door, 0, slide);
        if (m.door === 0) m.at = 'works';
      } else if (m.at === 'opens') {
        m.door = toward(m.door, 1, slide);
        if (m.door === 1) [m.at, m.lain] = ['open', 0];
      } else if (!good) {
        m.at = 'opens';
      } else if (m.at === 'stops' && program.lines[Math.floor(m.line)]?.how !== 'change') {
        if (m.line > 0) m.back = toward(m.back, 1, dt / RETREAT);
        if (m.line === 0 || m.back === 1) m.at = 'opens';
      } else if (m.back > 0) {
        m.back = toward(m.back, 0, dt / RETREAT);
      } else {
        m.line = onward(program, m.line, dt);
        if (m.has === 'raw' && program.lines[Math.floor(m.line)]?.how === 'cut') mark(good, BEGUN);
        if (m.line === program.lines.length) {
          mark(good, work.mark);
          m.at = 'opens';
        }
      }
      if (!good || (m.at === 'opens' && stateOf(good) === 'done')) [m.line, m.back] = [0, 0];
      m.grip = toward(m.grip, Number(!!good && !(work.lies && (m.at === 'open' || m.at === 'opens'))), dt / GRIPS);
      m.has = stateOf(good);
      if (good) good.at = { ...work.part(it, m), yaw: good.at.yaw };
    },
    says(m, it) {
      if (m.at === 'works') return { state: 'works', text: `${work.doing}, ${seconds(it, m)}` };
      if (m.at === 'stops') return { state: 'off', text: 'Stops, then opens its door' };
      if (m.at !== 'open') return { state: 'works', text: m.at === 'shuts' ? 'Shuts its door' : 'Opens its door' };
      if (m.has === 'done') return { state: 'blocked', text: 'Done, waits to be emptied' };
      return m.has ? rests(it, m) : { state: 'waits', text: `Waits for ${work.wants}` };
    },
    lay(now, good, at) {
      const { it, m } = now;
      if (m.at !== 'open' || now.goods().length || !isAs(good.what, work.takes) || stateOf(good) !== 'raw') return null;
      const pose = work.part(it, m), off = turned(at.yaw - pose.yaw);
      return { ...pose, yaw: work.lies && Math.abs(off) > Math.PI / 2 ? turned(pose.yaw + Math.PI) : pose.yaw };
    },
    laid({ m }) {
      [m.has, m.lain, m.held] = ['raw', 0, false];
    },
    frees: ({ m }, good) => m.at === 'open' && stateOf(good) !== 'begun',
    orders,
    told({ m }, order) {
      if (!orders(m).some((o) => o.id === order)) return;
      if (order === 'start') [m.at, m.held] = ['shuts', false];
      if (order === 'stop') [m.at, m.held] = [m.at === 'works' ? 'stops' : 'opens', true];
    },
    adapt(now) {
      const [good] = now.goods();
      if (good) good.at = { ...work.part(now.it, now.m), yaw: good.at.yaw };
    },
  };
}
