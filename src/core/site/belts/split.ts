/** One line that becomes two: small wheels under the goods send each of them straight on or aside. */
import type { Good } from '../goods';
import type { Kind } from '../kind';
import { isOne } from '../loose/all';
import { READY, goodsField } from '../loose/field';
import { MOST } from '../run/behaviour';
import { type Exits, endOf, leavesWay, lookOut, noneFull } from './parts/exits';
import { type Fork, type ForkSet, type LaneId, choices, opened, parting, sizes, solidsOf } from './parts/fork';
import { type Run, type Traffic, comeIn, goodOf, halfOf, handOn, isOn, keepOn, moveOn, roomIn, runsThrough, traffic, upTo, waitsAt } from './parts/lanes';
import { lieOn, nextIn, refused } from './parts/rails';
import { type Field, fieldOf, hasLeft, isSet, rowAt, turnFor } from './parts/wheels';

export interface SplitSet extends ForkSet {
  sends: string;
}

export interface SplitMemory {
  runs: Run[];
  /** Where the last good was sent, and the way the next one waits for. */
  last: LaneId;
  waits: LaneId | '';
  exits: Exits;
  /** How far each row of wheels is turned aside, from 0 to 1. */
  turns: number[];
  /** How far its belts have run (m): the one before the wheels, the wheels, the one straight on, and the one to the side. */
  ran: number[];
  /** Why a good can't come in. */
  refused: string;
}

/** Who goes on by less than this in a step stands (m). */
const STILL = 1e-5;
/** How close to each other the places are where a good is looked at on its way over the wheels (m). */
const STRIDE = 0.05;
const LANES: readonly LaneId[] = ['main', 'side'];

const sends = goodsField('sends', { label: 'Sends aside', start: 'turn', options: [['turn', 'In turn'], ...READY, ['rejected', 'Turned down']] });

export function lanesOf(fork: Fork): Traffic['lanes'] {
  const { ways: { main, side }, hold, arm, angle, width } = fork, field = fieldOf(fork), before = [{ belt: 0, from: 0 }, { belt: 1, from: hold, loose: true as const }];
  return {
    main: { ...main, from: 'in', to: 'out', belts: [...before, { belt: 2, from: hold + field.rows * field.pitch }] },
    side: { ...side, from: 'in', to: 'side', belts: [...before, { belt: 3, from: side.length - arm + width / 2 / Math.sin(angle) }] },
  };
}

/** Where a good is to go. Taking turns passes over a way that is full. */
function laneFor(m: SplitMemory, rule: string, good: Good): LaneId {
  if (rule !== 'turn') return isOne(good.what, rule) || good.done.includes(rule) ? 'side' : 'main';
  const [turn, other]: LaneId[] = m.last === 'side' ? ['main', 'side'] : ['side', 'main'];
  return m.exits[turn].full && !m.exits[other].full ? other : turn;
}

/** Whether the wheels have the time to turn between a good that goes `by` in this step and one before it that goes the other way: that is off each row `lead` metres earlier. */
function inTime(t: Traffic, field: Field, r: Run, by: number, before: Run, lead: number): boolean {
  for (let on = 0; ; on += STRIDE) {
    const at = lieOn(t.lanes[r.lane], r, r.s + by + on), row = rowAt(field, goodOf(t, r), { ...at, x: at.x + 0.01 });
    if (row >= 0 && !hasLeft(field, row, goodOf(t, before), lieOn(t.lanes[before.lane], before, before.s + on - lead))) return false;
    if (row === field.rows - 1) return true;
  }
}

export const split: Kind<SplitSet, SplitMemory> = {
  id: 'split',
  group: 'belts',
  label: 'Split',
  hint: 'One line becomes two',
  fields: { sends, ...choices, ...sizes },
  solids: ({ set }) => solidsOf(parting(set), set),
  ports({ set }) {
    const { ways: { main, side } } = parting(set), { width } = set;
    return [{ id: 'in', way: 'in', at: main.at(0), width }, { id: 'out', way: 'out', at: main.at(main.length), width }, { id: 'side', way: 'out', at: side.at(side.length), width }];
  },
  opens: ({ set }) => opened(parting(set), set),
  runs: {
    start: ({ set }) => ({ runs: [], last: 'side', waits: '', exits: noneFull(), turns: Array<number>(fieldOf(parting(set)).rows).fill(0), ran: [0, 0, 0, 0], refused: '' }),
    step(now) {
      const { set } = now.it, m = now.m, fork = parting(set), field = fieldOf(fork), t = traffic(now, fork, lanesOf(fork), m.runs), step = set.speed * now.dt, ran = m.ran.map(() => step);
      const went = new Map<Run, number>(), stands = (r: Run) => went.get(r)! < STILL;
      const move = (r: Run, until: number) => went.set(r, moveOn(t, r, step, ran, m.runs.slice(0, m.runs.indexOf(r)), { until, may: (at) => !r.go || isSet(field, m.turns, r.lane, goodOf(t, r), at) }));
      const gone = m.runs.filter((r) => r.go), waiting = m.runs.filter((r) => !r.go && isOn(t, r)), [next] = waiting;
      gone.forEach((r) => move(r, Infinity));
      if (next ?? gone[0]) lookOut(t, m.exits, next ?? gone[0]);
      let by = 0;
      if (next) {
        next.lane = laneFor(m, set.sends, goodOf(t, next));
        const end = endOf(t, next.lane, next), lead = (field.takes + 2 * MOST) * set.speed, { length } = t.lanes[next.lane];
        // What comes to stand in the way of others may go only if the one behind it is sure to go there too.
        const after = waiting[1] ? goodOf(t, waiting[1]) : nextIn(now, 'in')?.good, alike = set.sends !== 'turn' && !!after && laneFor(m, set.sends, after) === next.lane;
        // The way may get free in the middle of a step: then as much earlier as it goes less, everything was as much further back.
        const can = (d: number): boolean => {
          const clear = leavesWay(t, next, next.lane, end + d - step), to = Math.min(clear ? end - halfOf(t, next) - 0.01 : Infinity, length);
          return (clear || alike) && gone.every((r) => r.lane === next.lane || inTime(t, field, next, d, r, stands(r) ? 0 : lead)) && runsThrough(t, next, d, to, gone, stands);
        };
        if (next.s + step > waitsAt(t, next)) by = upTo(step, can);
        if (by) [next.go, m.last] = [true, next.lane];
      }
      m.turns.forEach((turn, row) => {
        const over = [...gone, ...waiting.slice(0, 1)].find((r) => !hasLeft(field, row, goodOf(t, r), lieOn(t.lanes[r.lane], r))), by = now.dt / field.takes;
        if (over) m.turns[row] = turn + Math.min(Math.max(turnFor(over.lane) - turn, -by), by);
      });
      for (const r of m.runs) if (!went.has(r)) move(r, r.go ? r.s + by : waitsAt(t, r));
      m.waits = next && !next.go && stands(next) ? next.lane : '';
      m.ran = m.ran.map((far, i) => (far + ran[i]) % 1000);
      m.refused = refused(now, 'in', set.width);
      handOn(t);
    },
    room(now, _port, good) {
      const fork = parting(now.it.set), t = traffic(now, fork, lanesOf(fork), [...now.m.runs]);
      return roomIn(t, 'main', good, t.runs);
    },
    enter: (now, good, _port, over) => comeIn(now.m.runs, parting(now.it.set).ways.main, 'main', good, over),
    lay: () => null,
    says({ runs, waits, refused, exits }, { set }) {
      const full = LANES.filter((lane) => exits[lane].full), names = { main: 'Straight on is full', side: 'The side is full' };
      if (refused) return { state: 'blocked', text: refused, wrong: true };
      if (!runs.length) return { state: 'waits', text: 'Empty' };
      if (!full.length) return { state: 'works', text: 'Runs' };
      if (full.length > 1) return { state: 'blocked', text: 'Both ways are full' };
      if (set.sends === 'turn') return { state: 'works', text: `${names[full[0]]}, all go ${full[0] === 'side' ? 'straight on' : 'to the side'}` };
      return { state: waits === full[0] ? 'blocked' : 'works', text: names[full[0]] };
    },
    adapt(now) {
      const fork = parting(now.it.set), { turns, runs } = now.m;
      now.m.turns = Array.from({ length: fieldOf(fork).rows }, (_, i) => turns[i] ?? 0);
      keepOn(now, fork, lanesOf(fork), runs);
    },
  },
};
