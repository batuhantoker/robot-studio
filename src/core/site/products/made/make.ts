/** A product that somebody has written down, with all that robots and the line have to know of it. */
import { type Vec3, add, scale } from '../../../math/linear/vec';
import { COLOURS, type ColourId } from '../colours';
import type { Dab, Part, Product, Spot, Stroke } from '../product';
import { nounOf, pluralOf } from '../words';
import { beadOf } from './bead';
import { type Body, bodiesIn, boxed, offFrom } from './body';
import type { PartData, ProductData, Side } from './data';
import { around, comesOut, holdOf, sideOf } from './faces';
import { afterOf, isCoated, labelOf, orderOf, setsOf, shutBy, statesOf } from './order';
import { spotsOf } from './spots';
import { strokesOf } from './strokes';

/** The posts of its skid are so far in from its ends, and never further apart than this (m). */
const FEET = { in: 0.15, most: 0.95 };
/** So far beyond everything is where a line goes that meets nothing (m). */
const AWAY = 1000;

/** What it takes up as robots see it: its box, or the drum that it is. */
function hullOf({ size, at }: PartData, bodies: readonly Body[]): Body {
  const [one] = bodies;
  return bodies.length === 1 && one.round !== undefined ? one : boxed(at, size);
}

export function made(id: string, data: ProductData): Product {
  const { name, one = nounOf(name), many = pluralOf(one), parts: own, colors = Object.keys(COLOURS) as ColourId[] } = data, pieces = Object.keys(own), steps = orderOf(data), whole = around(pieces.map((part) => boxed(own[part].at, own[part].size)));
  const bodies: Record<string, Body[]> = {}, sides: Record<string, Side> = {}, parts: Record<string, Part> = {}, shut = shutBy(own);
  for (const part of pieces) {
    const { size, at, mass, by, after = afterOf(part, steps, shut(part)), color, look } = own[part], label = labelOf(part, own[part]);
    [bodies[part], sides[part]] = [bodiesIn(own[part]), sideOf(own[part], whole)];
    parts[part] = { label, size, mass, at, hold: holdOf(own[part], bodies[part], sides[part]), after, ...(by && { by }), ...(isCoated(part, steps) && !color && !look && { steel: true }) };
  }
  const hulls = pieces.map((part) => hullOf(own[part], bodies[part])), foot = Math.min(FEET.most, Math.max(0, (whole.hi[0] - whole.lo[0]) / 2 - FEET.in)), mid = (whole.hi[0] + whole.lo[0]) / 2;
  let spots: readonly Spot[] | null = null, strokes: readonly Stroke[] | null = null;
  const beads: Record<string, readonly Dab[]> = {}, off = (p: Vec3) => Math.min(...hulls.map((hull) => offFrom(hull, p)));
  return {
    id, data, label: name, one, many, parts, pieces, steps, colours: colors, states: statesOf(data, steps), sets: setsOf(data, steps, (part) => parts[part].hold.p[1]),
    feet: [mid + foot, mid - foot], box: [whole.lo, whole.hi], bodies: (part) => bodies[part],
    outside: off, off,
    through: (part, from, way) => comesOut(bodies[part], from, way) ?? add(from, scale(way, AWAY)),
    fills: (part, p, far) => bodies[part].some((b) => offFrom(b, add(p, own[part].at) as Vec3) <= far),
    spots: () => (spots ??= spotsOf(data, whole)),
    strokes: () => (strokes ??= strokesOf(pieces.flatMap((part, i) => (isCoated(part, steps) ? [hulls[i]] : [])))),
    bead: (part) => (beads[part] ??= own[part].by === 'glue' ? beadOf(own[part], sides[part]) : []),
  };
}
