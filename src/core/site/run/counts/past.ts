/** What one thing did with its time, and what left it: sums since the start, and what they were at marks over the last ten minutes. */
import { type Good, lengthAlong } from '../../goods';
import type { Port } from '../../kind';
import type { Placed } from '../../layout';
import type { State } from '../behaviour';

/** Marks this far apart (s), and so many of them, so that what is kept doesn't grow: ten minutes. */
export const MARK = 10;
const MARKS = 60;
export const KEPT = MARK * MARKS;
/** What is summed up: seconds in each state, how many left it, when the first and the last of them did, and how long they were. */
const AT: Readonly<Record<State, number>> = { works: 0, waits: 1, blocked: 2, off: 3 };
const LEFT = 4, FIRST = 5, LAST = 6, LONG = 7, SUMS = 8;

export interface Lately {
  /** Goods that left it, or that it brought in, since the start. */
  parts: number;
  /** Shares of its time. */
  works: number;
  waits: number;
  blocked: number;
  off: number;
  /** How many left it in that time. */
  left: number;
  /** Seconds from one that left it to the next, null before there were two, and how many such times that is the mean of. */
  every: number | null;
  gaps: number;
  /** When the last one left. */
  last: number;
  /** How much of the way out they took up, on average (m). */
  long: number;
}

/** How much of the way a good takes up where it leaves a thing, however it lies there; 0 where there is no way. */
function along(good: Good, { ports: [first, ...more] }: Pick<Placed, 'ports'>): number {
  const far = ({ at }: Port) => Math.hypot(at.x - good.at.x, at.y - good.at.y);
  return first ? lengthAlong(good, good.at.yaw - more.reduce((a, b) => (far(b) < far(a) ? b : a), first).at.yaw) : 0;
}

export class Past {
  private readonly now = new Float64Array(SUMS);
  private readonly was = new Float64Array(SUMS * MARKS);

  does(state: State, dt: number): void {
    this.now[AT[state]] += dt;
  }

  /** A good leaves the thing, which is `placed` like this now, or the hand of a robot. */
  pass(time: number, good?: Good, placed: Pick<Placed, 'ports'> = { ports: [] }): void {
    if (!this.now[LEFT]++) this.now[FIRST] = time;
    this.now[LAST] = time;
    if (good) this.now[LONG] += along(good, placed);
  }

  mark(k: number): void {
    this.was.set(this.now, (k % MARKS) * SUMS);
  }

  /** Over the last seconds, ten minutes at most, `k` being the last mark passed. Before it was there, all was 0. */
  lately(k: number, seconds = KEPT): Lately {
    const { now, was } = this, from = ((k + 1 + MARKS - Math.ceil(seconds / MARK)) % MARKS) * SUMS, since = (i: number) => now[i] - was[from + i];
    const [works, waits, blocked, off] = [AT.works, AT.waits, AT.blocked, AT.off].map(since), time = works + waits + blocked + off || 1, left = since(LEFT);
    // The wait that began before the first mark counts from there on.
    const before = was[from + LEFT] > 0, gaps = Math.max(0, left - (before ? 0 : 1));
    return {
      parts: now[LEFT], works: works / time, waits: waits / time, blocked: blocked / time, off: off / time, left,
      every: gaps ? (now[LAST] - (before ? was[from + LAST] : now[FIRST])) / gaps : null, gaps, last: now[LAST], long: since(LONG) / (left || 1),
    };
  }
}
