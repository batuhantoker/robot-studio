/** How far past the robot's own edge the tool touches the floor or a table, pointing straight down, and how high it gets. */
import type { Foot } from '../parts/types';
import { care } from './answer';
import type { Checked, Figures, Finding, Loadout, Side } from './types';
import { cm, list } from './words';

/** Kept free between the tool and the robot's side: half a gripper (m). */
const CLEAR = 0.05;
const TABLE = 0.75;
/** Heights this close to a measured one count as it (m). */
const NEAR = 1e-3;

type Around = Record<Side, number | null>;
/** In the order of a deck's `span`. */
const SIDES: Side[] = ['ahead', 'behind', 'left', 'right'];

/** How far out the flange gets at a height above the foot, pointing down; null at a height out of reach. */
export function outAt(down: Foot['down'], height: number): number | null {
  const i = down.findIndex(([h]) => h >= height - NEAR);
  if (i < 0) return null;
  if (down[i][0] <= height + NEAR) return down[i][1];
  if (i === 0) return null;
  const [[h0, o0], [h1, o1]] = [down[i - 1], down[i]];
  return o0 + ((o1 - o0) * (height - h0)) / (h1 - h0);
}

/** The lowest the flange gets above the foot while it is this far out, pointing down; null if it never gets out there. */
export function lowestAt(down: Foot['down'], out: number): number | null {
  const i = down.findIndex(([, o]) => o >= out);
  if (i < 0) return null;
  if (i === 0) return down[0][0];
  const [[h0, o0], [h1, o1]] = [down[i - 1], down[i]];
  return h0 + ((h1 - h0) * (out - o0)) / (o1 - o0);
}

/** From the arm's upright axis to the robot's own edge on each side. */
function edgesOf({ base, at }: Loadout): Record<Side, number> {
  const [ahead, behind, left, right] = base.deck.span;
  return { ahead: ahead - at.x, behind: behind + at.x, left: left - at.y, right: right + at.y };
}

/** The flange above the foot, with the tool's end this high above the floor. */
const flangeAt = ({ base, tool }: Loadout, height: number): number => height + tool.length - base.deck.height;

function past(l: Loadout, height: number): Around {
  const out = outAt(l.arm.foot.down, flangeAt(l, height)), edges = edgesOf(l);
  const beyond = (s: Side) => (out !== null && out - edges[s] >= CLEAR ? out - edges[s] : null);
  return { ahead: beyond('ahead'), behind: beyond('behind'), left: beyond('left'), right: beyond('right') };
}

/** "in front of", "beside and behind" */
function where(sides: Side[]): string {
  if (sides.length === SIDES.length) return 'around';
  const [ahead, behind, left, right] = SIDES.map((s) => sides.includes(s));
  const across = left && right ? 'beside' : left ? 'to the left of' : right ? 'to the right of' : '';
  return list([ahead ? 'in front of' : '', across, behind ? 'behind' : ''].filter(Boolean));
}

function findingOf(l: Loadout, floor: Around): Finding | null {
  if (floor.ahead !== null) return null;
  const { arm, base } = l.names, say = (text: string) => care('arm', 'Floor out of reach', text);
  const within = SIDES.filter((s) => floor[s] !== null);
  if (within.length) return say(`The ${arm} reaches the floor ${where(within)} the ${base}, but not in front of it.`);
  const edges = edgesOf(l), short = (s: Side) => (lowestAt(l.arm.foot.down, edges[s] + CLEAR) ?? Infinity) - flangeAt(l, 0);
  const least = Math.min(...SIDES.map(short));
  if (least <= 0 || least === Infinity) return say(`The ${arm} can't reach the floor from above anywhere around the ${base}.`);
  const nearest = SIDES.filter((s) => short(s) < least + 0.01);
  return say(`The ${arm} can't reach the floor from above: ${where(nearest)} the ${base} it stops ${cm(least)} short.`);
}

export function reaching(l: Loadout): Checked<Pick<Figures, 'floor' | 'table' | 'top'>> {
  const floor = past(l, 0), { deck } = l.base;
  return { figure: { floor, table: past(l, TABLE), top: deck.height + l.arm.foot.top + l.tool.length }, finding: findingOf(l, floor) };
}
