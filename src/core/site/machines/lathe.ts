/** A small slant-bed turning centre: someone sets a round bar in its chuck, it shuts its door and turns it. */
import { upon } from '../frames';
import type { Kind, Made, Solid } from '../kind';
import { isAs } from '../loose/all';
import { PANEL } from './cnc/front';
import { type Program, during, left, reached, timed } from './cnc/program';
import { IDLE, RETREAT, type Tended, tended } from './cnc/tended';
import { HELD, LATHE, TURRET, doorAt, onSlope } from './lathe/size';
import { DRILL, SHAFT, turning } from './lathe/turning';

export interface LatheSet extends Record<string, number | boolean | string> {
  cycle: number;
  auto: boolean;
  conveyor: boolean;
}

/** Its panel, which hangs in front of the housing right of the door. */
export const DESK = { x: LATHE.front + PANEL.ahead, y: LATHE.opening[1] + 0.09 + PANEL.wide / 2, z: 1.38, deep: PANEL.deep, wide: PANEL.wide, high: PANEL.high };
/** The chip conveyor, when it has one: along x, how far it reaches out at the right, and how high (m); a bin stands under its mouth. */
export const CONVEYOR = { x: LATHE.axis.x, wide: 0.62, to: 2.142, high: 1.576 };

const REST = { off: TURRET.rest.off, high: TURRET.rest.y - LATHE.chuck.face };
const programs = new WeakMap<Made<LatheSet>, Program>();

export function programOf(it: Made<LatheSet>): Program {
  let p = programs.get(it);
  if (!p) programs.set(it, (p = timed([REST.off, 0, REST.high], turning(REST), it.set.cycle, { change: 1, over: 0.508 })));
  return p;
}

export interface Axes {
  /** The turret: how far its middle is from the spindle's axis, where its face is along y, and how far it has turned (rad). */
  off: number;
  y: number;
  turned: number;
  tool: number;
  /** Turns the chuck has made since the bar went in. */
  spun: number;
  /** The bar is spinning and the tool is at its place. */
  turns: boolean;
}

/** Turns a second as the eye sees them, for the real thousands would only flicker; and how long the chuck takes to come up to speed (s). */
const SPIN = 5.5, UP = 1.2;
/** With its three jaws a chuck looks the same after a third of a turn. */
const third = (turns: number): number => Math.round(3 * turns) / 3;

/** It stops as it began, one jaw up. */
function spun({ seconds }: Program, rest: number, m: Tended): number {
  const all = seconds.reduce((a, b) => a + b, 0), t = all - rest, whole = third(SPIN * (all - UP)), speed = whole / (all - UP);
  const at = t < UP ? (speed * t * t) / (2 * UP) : t < all - UP ? speed * (t - UP / 2) : whole - (speed * rest * rest) / (2 * UP);
  if (!m.back) return at;
  // It runs down while the turret draws back, and up again when that goes on.
  const by = (speed * RETREAT) / 2, b = m.back;
  return m.at === 'works' ? at - (at - third(at - by)) * b * b : at + (third(at + by) - at) * (2 * b - b * b);
}

/** Where the turret is and what the chuck does. */
export function axesOf(it: Made<LatheSet>, m: Tended): Axes {
  const program = programOf(it), { at: [off, , high], line, share, before } = reached(program, m.line);
  const way = (line.tool - before + 4) % 4, change = line.how === 'change';
  // To stop, a tool first goes the way it came: the drill along its bore, the others straight off the part.
  const first = during(m.back, 0, 0.5), then = during(m.back, 0.4, 1), [side, along] = line.tool === DRILL ? [then, first] : [first, then];
  return {
    off: off + side * (REST.off - off),
    y: LATHE.chuck.face + high + along * (REST.high - high),
    turned: (before + (change ? during(share, 0.15, 0.85) : 1) * way) * (Math.PI / 2),
    tool: change && share < 0.5 ? before : line.tool,
    spun: spun(program, left(program, m.line), m),
    turns: m.at === 'works' && m.back === 0 && m.line > 0,
  };
}

/** How far each jaw is from the bar. */
export const jawOf = (m: Tended): number => (1 - m.grip) * LATHE.jaws.play;

type Span = readonly [from: number, to: number];

function solids(it: Made<LatheSet>, m: Tended = IDLE): Solid[] {
  const { front, back, rear, base, over, sill, lintel, top, opening, roof, door, axis, wall, chuck, jaws } = LATHE, { off, y } = axesOf(it, m), disc = onSlope(-off, 0), leaf = doorAt(m.door);
  const box = (part: string, [x0, x1]: Span, [y0, y1]: Span, [z0, z1]: Span, moves?: true): Solid =>
    ({ part, shape: 'box', at: upon(z0, (x0 + x1) / 2, (y0 + y1) / 2), size: [x1 - x0, y1 - y0, z1 - z0], ...(moves && { moves }) });
  const about = (c: number, half: number): Span => [c - half, c + half];
  const inner = front - door.thick, slope = [-0.42, -0.24, -0.05].map((along) => onSlope(along, -LATHE.bed)), grip = SHAFT.raw + jawOf(m);
  return [
    box('base', [back, front], base, [0, sill]),
    box('cabinet', [rear, slope[0].x], [-0.98, 1.12], [0, top]),
    box('spindle', [back, inner - 0.02], [over[0], wall], [sill, lintel]),
    box('housing', [back, front], [opening[1], over[1]], [sill, 1.68]),
    box('bed', [slope[0].x, slope[2].x], [wall, opening[1]], [sill, slope[1].z]),
    box('roof', [slope[0].x, roof], base, [lintel, top]),
    box('door', [inner, front], leaf, [sill, lintel + 0.05], true),
    box('door', [roof, inner], leaf, [lintel + 0.01, lintel + 0.05], true),
    box('chuck', about(axis.x, chuck.r), [wall, chuck.face], about(axis.z, chuck.r)),
    box('jaw', about(axis.x, jaws.wide / 2), [chuck.face, jaws.end], [axis.z + grip, axis.z + jaws.r]),
    box('jaw', about(axis.x, jaws.r * 0.93), [chuck.face, jaws.end], [axis.z - jaws.r * 0.7, axis.z - grip]),
    box('turret', about(disc.x, TURRET.r + 0.03), [y - 0.03, y + 0.32], about(disc.z, TURRET.r + 0.03), true),
    box('panel', about(DESK.x, DESK.deep / 2), about(DESK.y, DESK.wide / 2), about(DESK.z, DESK.high / 2)),
    ...(it.set.conveyor ? [box('conveyor', about(CONVEYOR.x, CONVEYOR.wide / 2), [base[1], CONVEYOR.to], [0, CONVEYOR.high])] : []),
  ];
}

export const lathe: Kind<LatheSet, Tended> = {
  id: 'lathe',
  group: 'machines',
  label: 'Lathe',
  hint: 'Turns round bars',
  fields: {
    cycle: { type: 'number', label: 'Time a part', min: 30, max: 600, step: 5, start: 45, unit: 's' },
    auto: { type: 'switch', label: 'Starts by itself', start: true },
    conveyor: { type: 'switch', label: 'Chip conveyor', start: false },
  },
  solids,
  stands: () => [{ x: LATHE.front + 0.4, y: (LATHE.opening[0] + LATHE.opening[1]) / 2, yaw: Math.PI }],
  takes: ['bar'],
  nests: (_, good) => (isAs(good.what, 'bar') ? [HELD] : []),
  runs: tended<LatheSet>({ takes: 'bar', doing: 'Turning', wants: 'a round bar', mark: 'turned', program: programOf, slides: () => LATHE.door.slides, part: () => HELD }),
};
