/** Two lines that become one: goods take turns, one at a time in the mouth where they meet. */
import type { Kind } from '../kind';
import { said } from './belt';
import { type Fork, type ForkSet, type LaneId, choices, joining, opened, sizes, solidsOf } from './parts/fork';
import { type Run, type Traffic, comeIn, handOn, isOn, keepOn, moveOn, roomIn, runsThrough, traffic, upTo, waitsAt } from './parts/lanes';
import { refused } from './parts/rails';

export interface MergeMemory {
  runs: Run[];
  /** The lane whose good was let go on last, and the one whose good waits for one from the other now. */
  last: LaneId;
  waits: LaneId | '';
  /** Seconds the first one has stood still. */
  stood: number;
  /** How far its belts have run (m): the main one before the mouth, the one from the side, and the one from there on. */
  ran: number[];
  /** Why a good can't come in. */
  refused: string;
}

/** A good that has stood this long is stuck (s), and slower than this it stands (m). */
const STUCK = 0.5, STILL = 1e-5;
const LANES: readonly LaneId[] = ['main', 'side'];

/** The main belt before the mouth ends just past where goods wait, and the one from the side at the edge of the main one. */
export const lanesOf = ({ ways, hold, arm, width, angle }: Fork): Traffic['lanes'] => ({
  main: { ...ways.main, from: 'in', to: 'out', belts: [{ belt: 0, from: 0 }, { belt: 2, from: hold + 0.02 }] },
  side: { ...ways.side, from: 'side', to: 'out', belts: [{ belt: 1, from: 0 }, { belt: 2, from: arm - width / 2 / Math.sin(angle) }] },
});

export const merge: Kind<ForkSet, MergeMemory> = {
  id: 'merge',
  group: 'belts',
  label: 'Merge',
  hint: 'Two lines become one',
  fields: { ...choices, ...sizes },
  solids: ({ set }) => solidsOf(joining(set), set),
  ports({ set }) {
    const { ways: { main, side } } = joining(set), { width } = set;
    return [{ id: 'in', way: 'in', at: main.at(0), width }, { id: 'side', way: 'in', at: side.at(0), width }, { id: 'out', way: 'out', at: main.at(main.length), width }];
  },
  opens: ({ set }) => opened(joining(set), set),
  runs: {
    start: () => ({ runs: [], last: 'side', waits: '', stood: 0, ran: [0, 0, 0], refused: '' }),
    step(now) {
      const { set } = now.it, m = now.m, fork = joining(set), t = traffic(now, fork, lanesOf(fork), m.runs), step = set.speed * now.dt, ran = m.ran.map(() => step);
      const went = new Map<Run, number>(), stands = (r: Run) => went.get(r)! < STILL;
      const move = (r: Run, until: number) => went.set(r, moveOn(t, r, step, ran, m.runs.slice(0, m.runs.indexOf(r)), { until }));
      const gone = m.runs.filter((r) => r.go), wait = LANES.map((lane) => m.runs.find((r) => !r.go && r.lane === lane));
      gone.forEach((r) => move(r, Infinity));
      // Whoever has come up to the mouth goes next; of two, the one whose turn it is. The way may get free in the middle of a step.
      const ready = wait.filter((r) => r && isOn(t, r) && r.s + step > waitsAt(t, r)), next = ready.find((r) => r!.lane !== m.last) ?? ready[0];
      const by = next && !(gone.length && stands(gone.at(-1)!)) ? upTo(step, (d) => runsThrough(t, next, d, t.lanes[next.lane].length, gone, stands)) : 0;
      if (next && by) {
        [next.go, m.last] = [true, next.lane];
        m.runs.sort((a, b) => Number(b.go) - Number(a.go));
        move(next, next.s + by);
      }
      for (const r of m.runs) if (!went.has(r)) move(r, waitsAt(t, r));
      const held = ready.filter((r) => stands(r!) && gone.some((o) => o.lane !== r!.lane)).map((r) => r!.lane);
      m.waits = held.find((lane) => lane !== m.last) ?? held[0] ?? '';
      m.stood = gone.length && stands(gone[0]) ? m.stood + now.dt : 0;
      m.ran = m.ran.map((far, i) => (far + ran[i]) % 1000);
      m.refused = refused(now, 'in', set.width) || refused(now, 'side', set.width);
      handOn(t);
    },
    room(now, port, good) {
      const fork = joining(now.it.set), t = traffic(now, fork, lanesOf(fork), [...now.m.runs]), lane = port === 'side' ? 'side' : 'main';
      return roomIn(t, lane, good, t.runs.filter((r) => r.lane === lane));
    },
    enter(now, good, port, over) {
      const lane = port === 'side' ? 'side' : 'main';
      comeIn(now.m.runs, joining(now.it.set).ways[lane], lane, good, over);
    },
    lay: () => null,
    says({ runs, waits, stood, refused }) {
      if (refused) return { state: 'blocked', text: refused, wrong: true };
      if (!runs.length || !waits || stood > STUCK) return said(runs.length, stood <= STUCK);
      return { state: 'works', text: waits === 'main' ? 'Lets the side go first' : 'The side waits for a gap' };
    },
    adapt(now) {
      const fork = joining(now.it.set);
      keepOn(now, fork, lanesOf(fork), now.m.runs);
    },
  },
};
