/** How far past the robot's own edge the tool touches the floor or a table, pointing straight down, and how high it gets. */
import type { Foot } from '../parts/types';
import { turned } from '../place';
import { care } from './answer';
import type { Checked, Figures, Finding, Loadout, Measured, Side } from './types';
import { cm, list } from './words';

/** Kept free between the tool and the robot's side: half a gripper (m). */
export const CLEAR = 0.05;
export const TABLE = 0.75;
/** Heights this close to a measured one count as it (m). */
const NEAR = 1e-3;

type Around = Record<Side, number | null>;
/** In the order of a deck's `span`. */
const SIDES: Side[] = ['ahead', 'behind', 'left', 'right'];
const WAYS: Record<Side, number> = { ahead: 0, behind: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 };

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
export function edgesOf({ base, at }: Loadout): Record<Side, number> {
  const [ahead, behind, left, right] = base.deck.span;
  return { ahead: ahead - at.x, behind: behind + at.x, left: left - at.y, right: right + at.y };
}

/** How much of its reach the arm gets toward a side: less where its first joint stops before it points there. */
function shareTo(side: Side, { arm: { foot: { turns } }, at }: Loadout): number {
  if (!turns) return 1;
  const way = turned(WAYS[side] - at.yaw), short = [way - 2 * Math.PI, way, way + 2 * Math.PI].map((a) => Math.max(turns[0] - a, a - turns[1], 0));
  return Math.cos(Math.min(...short, Math.PI / 2));
}

/** The flange above the foot, with the tool's end this high above the floor. */
const flangeAt = ({ base, tool }: Loadout, height: number): number => height + tool.length - base.deck.height;

function past(l: Loadout, height: number): Around {
  const out = outAt(l.arm.foot.down, flangeAt(l, height)), edges = edgesOf(l);
  const beyond = (s: Side) => (out !== null && out * shareTo(s, l) - edges[s] >= CLEAR ? out * shareTo(s, l) - edges[s] : null);
  return { ahead: beyond('ahead'), behind: beyond('behind'), left: beyond('left'), right: beyond('right') };
}

/** "in front of", "beside and behind" */
function where(sides: Side[]): string {
  if (sides.length === SIDES.length) return 'around';
  const [ahead, behind, left, right] = SIDES.map((s) => sides.includes(s));
  const across = left && right ? 'beside' : left ? 'to the left of' : right ? 'to the right of' : '';
  return list([ahead ? 'in front of' : '', across, behind ? 'behind' : ''].filter(Boolean));
}

/** A robot with a purpose needs the floor only where that is where it works. */
export const onTable = ({ work }: Loadout): boolean => !!work && !work.low;

function findingOf(l: Loadout, there: Around, blocked: Side[]): Finding | null {
  if (there.ahead !== null) return null;
  const [height, place] = onTable(l) ? [TABLE, 'a table'] : [0, 'the floor'];
  const { arm, base } = l.names, say = (text: string) => care('arm', `${onTable(l) ? 'Table' : 'Floor'} out of reach`, text);
  const reason = (sides: Side[]) => (blocked.some((s) => sides.includes(s)) ? `: the ${base} itself is in the way` : '');
  const within = SIDES.filter((s) => there[s] !== null);
  if (within.length) return say(`The ${arm} reaches ${place} ${where(within)} the ${base}, but not in front of it${reason(['ahead'])}.`);
  const edges = edgesOf(l), short = (s: Side) => (lowestAt(l.arm.foot.down, (edges[s] + CLEAR) / shareTo(s, l)) ?? Infinity) - flangeAt(l, height);
  const least = Math.min(...SIDES.map(short));
  if (least <= 0 || least === Infinity) return say(`The ${arm} can't reach ${place} from above anywhere around the ${base}${reason(SIDES)}.`);
  const nearest = SIDES.filter((s) => short(s) < least + 0.01);
  return say(`The ${arm} can't reach ${place} from above: ${where(nearest)} the ${base} it stops ${cm(least)} short.`);
}

export function reaching(l: Loadout, measured: Measured | null = null): Checked<Pick<Figures, 'floor' | 'table' | 'top'>> {
  const { floor, table, blocked } = measured ?? { floor: past(l, 0), table: past(l, TABLE), blocked: [] }, { base: { deck }, arm: { foot }, tool } = l;
  return { figure: { floor, table, top: deck.height + foot.top + (foot.hangs ? -tool.length : tool.length) }, finding: onTable(l) ? findingOf(l, table, []) : findingOf(l, floor, blocked) };
}
