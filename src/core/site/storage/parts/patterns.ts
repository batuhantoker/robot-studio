/** How goods of one kind are laid out in a layer on a pallet, and which layers follow each other. */
import type { Vec3 } from '../../../math/linear/vec';
import { typeOf } from '../../goods';
import { isAs, likeOf } from '../../loose/all';
import type { LooseId } from '../../loose/ready';
import { PALLET } from './deck';

/** A place in a layer: along the pallet, across it, and turned. */
export type Place = readonly [u: number, v: number, yaw: number];

/** So many along and across, that far apart. */
const block = (nu: number, nv: number, du: number, dv: number, yaw = 0, off = 0): Place[] =>
  Array.from({ length: nu * nv }, (_, i) => [((i % nu) - (nu - 1) / 2) * du, (Math.floor(i / nu) - (nv - 1) / 2) * dv + off, yaw] as const);

export interface Pattern {
  /** The layers from below, over and over; small parts lie in one only. */
  layers: readonly (readonly Place[])[];
  once?: true;
  /** How far off their place they lie, for some disorder (m, rad). */
  by: number;
  turn: number;
}

/** Each with a gap of a few millimetres to the next. Small boxes lie across those below, so that the stack holds together. */
const PATTERNS: Partial<Record<LooseId, Pattern>> = {
  carton: { layers: [block(2, 2, 0.52, 0.412)], by: 0.003, turn: 0.008 },
  tote: { layers: [block(2, 2, 0.603, 0.403)], by: 0.001, turn: 0 },
  box: { layers: [block(4, 4, 0.303, 0.203), [...block(6, 2, 0.203, 0.303, Math.PI / 2, -0.1015), ...block(4, 1, 0.303, 0, 0, 0.3045)]], by: 0.001, turn: 0 },
  blank: { layers: [block(7, 5, 0.165, 0.15)], once: true, by: 0.004, turn: 0.04 },
  bar: { layers: [block(10, 7, 0.115, 0.11)], once: true, by: 0.004, turn: 1 },
};

/** Between two of a full layer, and how far such a layer may stick out over both ends, so that eight of 15 cm still make a row (m). */
const GAP = 0.003, OUT = 0.022;
/** What is narrower lies in one layer only, with room for fingers in between (m). */
const SMALL = 0.15, FINGERS = 0.06;

/** As many rows as fit across `wide`, all as long as `long`: some of what lies along them, and the others of what lies across. */
function rows(long: number, wide: number, [l, w]: Readonly<Vec3>): Place[] {
  const [a, b] = [l + GAP, w + GAP], [along, turned] = [a, b].map((by) => Math.floor((long + OUT + GAP) / by)), room = wide + OUT + GAP;
  const all = Array.from({ length: Math.floor(room / a) + 1 }, (_, across) => ({ across, straight: Math.floor((room - across * a) / b) }));
  const best = all.reduce((most, one) => (one.across * turned + one.straight * along > most.across * turned + most.straight * along ? one : most)), { across, straight } = best, off = (across * a + straight * b) / 2;
  return [...block(along, straight, a, b, 0, (straight * b) / 2 - off), ...block(turned, across, b, a, Math.PI / 2, off - (across * a) / 2)];
}

/** For a size nobody has thought of before. */
function patternFor(size: Readonly<Vec3>): Pattern {
  const { long, wide } = PALLET, [l, w] = size;
  if (Math.min(l, w) < SMALL) {
    const [a, b] = [l + FINGERS, w + FINGERS];
    return { layers: [block(Math.floor((long + FINGERS) / a), Math.floor((wide + FINGERS) / b), a, b)], once: true, by: 0.004, turn: 0.02 };
  }
  const one = rows(long, wide, size), other = rows(wide, long, size).map(([u, v, yaw]): Place => [v, u, Math.PI / 2 - yaw]), best = other.length > one.length ? other : one;
  // Where some lie across, every other layer is turned round: so it holds together.
  const isMixed = best.some(([, , yaw]) => yaw !== best[0][2]);
  return { layers: isMixed ? [best, best.map(([u, v, yaw]): Place => [0 - u, 0 - v, yaw])] : [best], by: 0.001, turn: 0 };
}

const kept = new Map<string, Pattern>();

/** What is like one that comes with the studio, and as large, lies as that does. */
export function patternOf(what: string): Pattern {
  const like = likeOf(what), usual = like && isAs(what, like) ? PATTERNS[like] : undefined;
  if (usual) return usual;
  const { size } = typeOf(what), key = size.join(), pattern = kept.get(key) ?? patternFor(size);
  kept.set(key, pattern);
  return pattern;
}
