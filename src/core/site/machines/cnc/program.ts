/** A machine's program: moves one after the other, timed so that all of them together fill the time that is set. */
import { type Vec3, add, norm, scale, sub } from '../../../math/linear/vec';

export interface Line {
  /** Where it ends (m), as seen from the part. */
  to: Vec3;
  /** Across at full speed, at a cutting feed, or while the tool is changed. */
  how: 'over' | 'cut' | 'change';
  /** The tool in use, by its number; in a change the one that comes. */
  tool: number;
  /** Cuts at so many times the feed of the others. */
  feed?: number;
}

export interface Program {
  from: Vec3;
  lines: readonly Line[];
  /** What each line takes. */
  seconds: readonly number[];
}

/** How long a tool change takes (s), and how fast an axis goes at most (m/s). */
export interface Pace {
  change: number;
  over: number;
}

/** Starts and ends at rest. */
export const smooth = (t: number): number => t * t * (3 - 2 * t);

/** How much of the way from `a` to `b` has gone by, at rest at both ends. */
export const during = (t: number, a: number, b: number): number => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));

const sum = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0);

/** Moves across and changes take what they take, up to half of the time; cutting fills the rest. */
export function timed(from: Vec3, lines: readonly Line[], total: number, pace: Pace): Program {
  const lengths = lines.map((l, i) => norm(sub(l.to, i ? lines[i - 1].to : from)));
  const idle = lines.map(({ how }, i) => (how === 'change' ? pace.change : how === 'over' ? 0.1 + (1.5 * lengths[i]) / pace.over : 0));
  const cuts = lines.map(({ how, feed = 1 }, i) => (how === 'cut' ? lengths[i] / feed : 0));
  const hurry = Math.min(1, total / 2 / sum(idle)), slow = (total - hurry * sum(idle)) / sum(cuts);
  return { from, lines, seconds: lines.map((_, i) => hurry * idle[i] + slow * cuts[i]) };
}

/** Where a program is: its line, and how much of the time for that has gone by. */
export interface Reached {
  at: Vec3;
  line: Line;
  share: number;
  /** The tool there was before this line. */
  before: number;
}

/** `line` counts the lines that are done, and the share of the next one. */
export function reached({ from, lines }: Program, line: number): Reached {
  const i = Math.min(Math.floor(line), lines.length - 1), share = line - i, now = lines[i], was = i ? lines[i - 1].to : from;
  const way = now.how === 'cut' ? share : smooth(share);
  return { at: add(was, scale(sub(now.to, was), way)), line: now, share, before: i ? lines[i - 1].tool : now.tool };
}

/** The line it is at after another `dt` seconds. */
export function onward({ seconds }: Program, line: number, dt: number): number {
  let i = Math.floor(line), share = line - i;
  for (; i < seconds.length; i++, share = 0) {
    const rest = (1 - share) * seconds[i];
    if (dt < rest) return i + share + dt / seconds[i];
    dt -= rest;
  }
  return seconds.length;
}

/** Seconds from there to the end. */
export const left = ({ seconds }: Program, line: number): number =>
  sum(seconds.slice(Math.floor(line))) - (line % 1) * (seconds[Math.floor(line)] ?? 0);

/** Whether it was cutting `ago` seconds before it came this far. */
export function wasCutting({ lines, seconds }: Program, line: number, ago: number): boolean {
  let i = Math.min(Math.floor(line), lines.length - 1), past = (line - i) * seconds[i];
  for (; ago > past && i > 0; past = seconds[i]) {
    ago -= past;
    i--;
  }
  return lines[i].how === 'cut' && ago <= past;
}
