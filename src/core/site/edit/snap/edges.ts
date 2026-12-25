/** Edges and middles that line up with those of things nearby while something is dragged, and the lines that show it. */
import { flat, into, out, turned } from '../../frames';
import type { Spot } from '../../types';
import type { Hold, Stretch } from './catches';
import { type Foot, reachOf } from './foot';
import { neat, stopped } from './grid';

/** How far off things still count (m), and how far they may be from standing the same way or a quarter turn off (rad). */
const FAR = 6, SKEW = 1e-3;
/** Things that overlap by less than this stand next to each other (m). */
const TOUCH = 0.02;
/** So much nearer counts (m). */
const NEARER = 1e-6;
/** A line goes on this far past both, and the gap is shown so far beside them, when it is shorter than that (m). */
const PAST = 0.4, BESIDE = 0.15, GAP = 3;

type Pair = readonly [number, number];
/** An edge or the middle, by its side: of what is dragged, and of the other. */
const LINES: readonly Pair[] = [[-1, -1], [1, 1], [0, 0], [-1, 1], [1, -1]];

interface Fit {
  /** The direction: 0 for a line across x, 1 for one across y. */
  d: number;
  /** How far it is off, how much that counts, and where the line is. */
  off: number;
  less: number;
  line: number;
  /** The other one: how far away, its middle and half its size. */
  far: number;
  mid: Pair;
  half: Pair;
  /** Only good where one stands beside the other, for else they would stand in each other: all lines but the edges that face each other. */
  beside: boolean;
}

interface Near {
  reach: number;
  step: number;
  /** What it caught on a moment ago, and how much nearer (m) another line has to be. */
  was?: Hold | null;
  stays?: number;
  /** Whether it can't be moved so far. */
  bars?: (x: number, y: number) => boolean;
}

const nearer = (a: Fit, b: Fit): number => Math.round((a.less - b.less) / NEARER) || a.far - b.far;

/** The nearest two lines, one for each direction, that lead to a place it can have, else the nearest one that does by itself. */
function nearest(fits: readonly Fit[], fine: (lines: readonly Fit[]) => boolean): readonly Fit[] | null {
  const sorted = [...fits].sort(nearer), [across, along] = [0, 1].map((d) => sorted.filter((f) => f.d === d));
  let best: readonly Fit[] | null = null, least = Infinity;
  for (const a of across) for (const b of along) {
    if (a.less + b.less >= least - NEARER) break;
    if (fine([a, b])) [best, least] = [[a, b], a.less + b.less];
  }
  const one = best ? undefined : sorted.find((f) => fine([f]));
  return one ? [one] : best;
}

/**
 * How far to move something, pulled `by` from where it is `own`, so that it lines up with others; null when none is within `reach`.
 * Where only one direction does, `lead` stands on the grid along the other, or in steps from that neighbour if it is turned to the grid.
 */
export function atEdges(own: Foot, lead: Spot, by: { x: number; y: number }, others: Iterable<Foot>, { reach, step, was, stays = 0, bars }: Near): { x: number; y: number; hold: Hold } | null {
  const frame = flat(0, 0, own.at.yaw), axes = (p: Spot): Pair => { const { x, y } = into(frame, p); return [x, y]; }, from = axes(lead), last = was?.by === 'edge' && was.at ? axes(was.at) : null;
  const pull = axes(flat(by.x, by.y)), start = axes(own.at), mid = [start[0] + pull[0], start[1] + pull[1]], fits: Fit[] = [];
  for (const foot of others) {
    const turn = turned(foot.at.yaw - own.at.yaw);
    if (Math.abs(Math.sin(2 * turn)) > 2 * SKEW) continue;
    const o = axes(foot.at), half = reachOf(foot.half, turn), apart = [0, 1].map((d) => Math.abs(mid[d] - o[d]) - own.half[d] - half[d]), far = Math.hypot(Math.max(0, apart[0]), Math.max(0, apart[1]));
    if (far <= FAR) for (const d of [0, 1]) for (const [i, j] of LINES) {
      const line = o[d] + j * half[d], off = line - mid[d] - i * own.half[d], less = Math.abs(off) - (last && Math.abs(from[d] + pull[d] + off - last[d]) < NEARER ? stays : 0);
      if (less <= reach + 1e-9) fits.push({ d, off, less, line, far, mid: o, half, beside: i * j >= 0 && !own.mark && !foot.mark });
    }
  }
  const square = Math.abs(Math.sin(2 * own.at.yaw)) < 1e-9, grid = axes(flat(stopped(lead.x, by.x, step), stopped(lead.y, by.y, step)));
  const goes = (lines: readonly Fit[]): number[] => [0, 1].map((d) => {
    const f = lines.find((l) => l.d === d), [{ mid: m }] = lines;
    return f ? pull[d] + f.off : (square ? grid[d] : m[d] + stopped(from[d] - m[d], pull[d], step)) - from[d];
  });
  const lines = nearest(fits, (some) => {
    const go = goes(some), { x, y } = out(frame, flat(go[0], go[1]));
    return some.every(({ d, beside, mid: m, half }) => !beside || Math.abs(start[1 - d] + go[1 - d] - m[1 - d]) > own.half[1 - d] + half[1 - d] - TOUCH) && !bars?.(x, y);
  });
  if (!lines) return null;
  const go = goes(lines), { x, y } = out(frame, flat(go[0], go[1]));
  return { x, y, hold: { ...shown(frame, own, [start[0] + go[0], start[1] + go[1]], lines), at: { ...lead, x: lead.x + x, y: lead.y + y } } };
}

/** The lines along which it lines up now that its middle is at `mid`, and the gap to the nearer of those neighbours. */
function shown(frame: Spot, own: Foot, mid: Pair, fits: readonly Fit[]): Hold & { by: 'edge' } {
  const point = (d: number, along: number, line: number): [number, number] => {
    const p = out(frame, d ? flat(along, line) : flat(line, along));
    return [neat(p.x), neat(p.y)];
  };
  const lines: Stretch[] = [];
  let gap: (Stretch & { metres: number }) | undefined;
  for (const { d, ...f } of fits) {
    const spans = (k: number): Pair[] => [[mid[k] - own.half[k], mid[k] + own.half[k]], [f.mid[k] - f.half[k], f.mid[k] + f.half[k]]];
    const e = 1 - d, [mine, its] = spans(e), [near, next] = mid[e] < f.mid[e] ? [mine[1], its[0]] : [its[1], mine[0]];
    lines.push({ from: point(d, Math.min(mine[0], its[0]) - PAST, f.line), to: point(d, Math.max(mine[1], its[1]) + PAST, f.line) });
    // Beside the part that both of them have there, or beside both, away from the line.
    const [a, b] = spans(d), shared: Pair = [Math.max(a[0], b[0]), Math.min(a[1], b[1])], [from, to] = shared[1] - shared[0] > TOUCH ? shared : [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
    const metres = neat(next - near), beside = f.line - from > to - f.line + NEARER ? from - BESIDE : to + BESIDE;
    if (metres > TOUCH && metres < Math.min(GAP, gap?.metres ?? GAP)) gap = { from: point(d, near, beside), to: point(d, next, beside), metres };
  }
  return { by: 'edge', lines, ...(gap && { gap }) };
}
