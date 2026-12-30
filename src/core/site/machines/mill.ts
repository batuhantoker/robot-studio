/** A small vertical machining centre: someone lays a metal block in its vice, it shuts its door and mills it. */
import { upon } from '../frames';
import type { Kind, Made, Solid } from '../kind';
import { isAs } from '../loose/all';
import { GOODS } from '../loose/ready';
import { DOOR, PANEL, WALL, cutOf, doorsOf } from './cnc/front';
import { type Program, during, reached, timed } from './cnc/program';
import { IDLE, type Tended, tended } from './cnc/tended';
import { LIFT, milling, swap } from './mill/milling';
import { MILL_SIZES, type MillSize, VICE, WHEEL } from './mill/size';

export interface MillSet extends Record<string, number | boolean | string> {
  cycle: number;
  auto: boolean;
  size: string;
}

/** The head round the spindle (m). */
export const HEAD = { front: 0.125, back: 0.3, wide: 0.33 };

export const sizeOf = (it: Made<MillSet>): MillSize => MILL_SIZES[it.set.size];

const programs = new WeakMap<Made<MillSet>, Program>();

export function programOf(it: Made<MillSet>): Program {
  let p = programs.get(it);
  if (!p) {
    const { travel, table, nose } = sizeOf(it), load = travel.x / 2, home = nose - table.z - VICE.rest;
    programs.set(it, (p = timed([-load, 0, home], milling({ load, home }), it.set.cycle, { change: 3, over: 0.423 })));
  }
  return p;
}

export interface Axes {
  /** The middle of the table, and the height of the spindle's nose. */
  x: number;
  y: number;
  nose: number;
  /** The tool in the spindle, or -1 while it has none. */
  tool: number;
  turns: boolean;
  /** The tool wheel: how near it is to the spindle, and which tool is at the place where they meet, on its way from one to the next. */
  near: number;
  from: number;
  to: number;
  turned: number;
}

/** Where the table, the head and the tool wheel are. */
export function axesOf(it: Made<MillSet>, m: Tended): Axes {
  const { spindle, axis, travel, table, nose } = sizeOf(it), { at, line, share, before } = reached(programOf(it), m.line);
  const change = line.how === 'change' ? swap(share) : { near: 0, up: 0, turn: 1 };
  // To stop, the tool goes up before the table comes to the door.
  const up = during(m.back, 0, 0.45), door = during(m.back, 0.4, 1), high = table.z + VICE.rest + at[2] + change.up * LIFT;
  return {
    x: spindle - at[0] + door * (travel.x / 2 + at[0]),
    y: axis - at[1] * (1 - door),
    nose: high + up * (nose - high),
    tool: line.how === 'change' ? (change.up > 0 ? -1 : change.turn < 1 ? before : line.tool) : line.tool,
    turns: m.at === 'works' && m.back === 0 && line.how !== 'change' && m.line > 0,
    near: change.near,
    from: before,
    to: line.tool,
    turned: change.turn,
  };
}

/** From the middle of the vice to its jaws, a hair off the part (m). */
const HALF = GOODS.blank.size[1] / 2 + 0.0005;

/** How far the jaw on the door's side is from the part. */
export const jawOf = (m: Tended): number => (1 - m.grip) * VICE.play;

type Span = [from: number, to: number];

function solids(it: Made<MillSet>, m: Tended = IDLE): Solid[] {
  const s = sizeOf(it), { x, y, nose } = axesOf(it, m), { front, back, rear, sill, lintel, top, spindle, axis, table } = s;
  const box = (part: string, [x0, x1]: Span, [y0, y1]: Span, [z0, z1]: Span, moves?: true): Solid =>
    ({ part, shape: 'box', at: upon(z0, (x0 + x1) / 2, (y0 + y1) / 2), size: [x1 - x0, y1 - y0, z1 - z0], ...(moves && { moves }) });
  const about = (c: number, size: number): Span => [c - size / 2, c + size / 2];
  const w = s.width / 2, [left, right] = cutOf(s), inner = front - DOOR.behind - DOOR.thick, wall: Span = [sill, top], bed = table.z, disc = 2 * (WHEEL.r + 0.032);
  return [
    box('base', [back, front], [-w, w], [0, sill]),
    box('column', [rear, back], [-w, w], [0, 2.2]),
    // The left side is one thick piece: the door slides into it, and the table's end.
    box('pocket', [back, front], [-w, left], wall),
    box('front', [front - WALL, front], [right, w], wall),
    box('front', [inner, front], [left, right], [lintel, top]),
    box('side', [back, front - WALL], [w - WALL, w], wall),
    ...doorsOf(s, m.door).map((along) => box('door', [inner, inner + DOOR.thick], along, [sill, lintel], true)),
    box('table', about(x, table.w), about(y, table.l), [sill, bed], true),
    ...[-1, 1].map((i) => box('vice', about(x + i * (HALF + VICE.jaw / 2) + (i > 0 ? jawOf(m) : 0), VICE.jaw), about(y, VICE.wide), [bed, bed + VICE.top], true)),
    box('head', [spindle - HEAD.back, spindle + HEAD.front], about(axis, HEAD.wide), [nose, nose + s.cover], true),
    // It only leaves its place behind the shut door.
    { part: 'wheel', shape: 'drum', at: upon(s.nose - LIFT - 0.14, spindle, axis - WHEEL.r - WHEEL.slides), size: [disc, disc, 0.39] },
    box('panel', about(front + PANEL.ahead, PANEL.deep), [right + PANEL.beside, right + PANEL.beside + PANEL.wide], about(PANEL.up, PANEL.high)),
  ];
}

export const mill: Kind<MillSet, Tended> = {
  id: 'mill',
  group: 'machines',
  label: 'CNC mill',
  hint: 'Cuts shapes into metal blocks',
  fields: {
    cycle: { type: 'number', label: 'Time a part', min: 15, max: 600, step: 5, start: 45, unit: 's' },
    auto: { type: 'switch', label: 'Starts by itself', start: true },
    size: { type: 'choice', label: 'Size', options: [['small', 'Small'], ['large', 'Large']], start: 'small' },
  },
  solids,
  stands: (it) => [{ x: sizeOf(it).front + 0.4, y: sizeOf(it).axis, yaw: Math.PI }],
  takes: ['blank'],
  nests: (it, good) => (isAs(good.what, 'blank') ? [1, -1].map((side) => ({ ...partOf(it, IDLE), yaw: (side * Math.PI) / 2 })) : []),
  runs: tended<MillSet>({
    takes: 'blank', doing: 'Milling', wants: 'a metal block', mark: 'milled', program: programOf, slides: (it) => sizeOf(it).slides, part: partOf, lies: true,
  }),
};

/** The block lies in the vice with its long side along the table. */
function partOf(it: Made<MillSet>, m: Tended) {
  const { x, y } = axesOf(it, m);
  return upon(sizeOf(it).table.z + VICE.rest, x, y, Math.PI / 2);
}
