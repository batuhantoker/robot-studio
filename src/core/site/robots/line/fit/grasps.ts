/** Where the cups of a gripper lie on a panel, or how its jaws go round a wheel, and how it is turned for that. */
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../../../math/linear/vec';
import { BARS, isAtHook } from '../../../line/hangers/hooks';
import { nameIn, partOf, productIn } from '../../../products/all';
import type { Part } from '../../../products/product';
import type { Grip } from '../../arm/types';

/** A way to hold a panel, in the panel's own frame: the working end, the way out of the panel there, and which way the tool's side is. */
export interface Grasp {
  p: Vec3;
  n: Vec3;
  side: Vec3;
  /** How much further than the working end the panel is under each cup; below 0 nearer (m). */
  deep: readonly number[];
}

/** Cups that nobody says more of give way so far in all (m); a cup stands out by such a share of that until it is pushed in. */
const GIVES = 0.012, OUT = 0.22;
/** From so far inside its outside is looked for; the rim of a cup may be so far past the edge of a panel, and so far off a sheet that bends away from it (m). */
const INSIDE = 0.2, LEANS = 0.12, OVER = 0.01, BENDS = 0.022, RIM = Array.from({ length: 8 }, (_, i): [number, number] => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);
/** Cups that find no sheet stay off it as long as such a share holds. The tool is moved on by such steps where it finds too little, so far at the most (m). */
const LEAST = 2 / 3, STEP = 0.04, FAR = 0.28;
const steps = Array.from({ length: 2 * Math.round(FAR / STEP) + 1 }, (_, i) => +(i * STEP - FAR).toFixed(2)), far = (by: readonly [number, number]) => Math.hypot(...by);
const MOVED = steps.flatMap((u) => steps.map((v): [number, number] => [u, v])).filter((by) => far(by) < FAR + 1e-9).sort((a, b) => far(a) - far(b));
/** So many panels are kept at the most. */
const FULL = 200;

/** A wheel has so many nuts, and a tool for it so many jaws. The middle of a jaw is at least that far round from the hooks that the wheel hangs on (rad). */
const NUTS = 5, JAWS = 3, CLEAR = 0.32;

/** With a nut runner on each nut and no jaw where a hook is. */
function roundWheel({ deep = 0 }: Grip, { at, hold: { p, n } }: Part): Grasp[] {
  const turns = (k: number) => Array.from({ length: k }, (_, i) => (2 * Math.PI * i) / k), hooks = [1, -1].map((s) => s * Math.asin(BARS) - Math.PI / 2);
  const isClear = (a: number) => turns(JAWS).every((by) => hooks.every((h) => Math.cos(a + by - h) < Math.cos(CLEAR)));
  return turns(NUTS).filter(isClear).map((a) => ({ p: sub(sub(p, at), scale(n, deep)), n, side: [Math.cos(a), 0, Math.sin(a)], deep: [] }));
}

interface Laid {
  grasp: Grasp;
  /** So many cups hold it, and so far from where it is best held is the middle of them (m). */
  cups: number;
  off: number;
}

/** How the tool is turned at a place on a panel: the way out of it, and its side. */
interface Lie { mid: Vec3; n: Vec3; side: Vec3 }

/** Flat on the sheet that the cups find there; as it is where that hardly leans. */
function flat({ cups = [] }: Grip, what: string, lie: Lie): Lie {
  const product = productIn(what), name = nameIn(what), { mid, n, side } = lie, other = cross(n, side), found: Vec3[] = [];
  for (const [x, z] of cups) {
    const from = add(mid, add(scale(side, x), scale(other, z))), d = dot(sub(product.through(name, sub(from, scale(n, INSIDE)), n), from), n);
    if (Math.abs(d) < LEANS) found.push([x, z, d]);
  }
  const mean = [0, 1, 2].map((k) => found.reduce((sum, c) => sum + c[k], 0) / found.length), all = (i: number, k: number) => found.reduce((sum, c) => sum + (c[i] - mean[i]) * (c[k] - mean[k]), 0);
  const [xx, xz, zz, xd, zd] = [all(0, 0), all(0, 1), all(1, 1), all(0, 2), all(1, 2)], det = xx * zz - xz * xz;
  if (found.length < 3 || det < 1e-9) return lie;
  const a = (xd * zz - zd * xz) / det, b = (zd * xx - xd * xz) / det;
  if (Math.hypot(a, b) < 0.01) return lie;
  return { mid: add(mid, scale(n, mean[2] - a * mean[0] - b * mean[1])), n: normalize(sub(n, add(scale(side, a), scale(other, b)))), side: normalize(add(side, scale(n, a))) };
}

/** Cups on a panel, with the tool's side that way and moved on along that and across; null where too few of them have sheet under all of their rim. */
function laid(grip: Grip, what: string, way: Vec3, [u, v]: readonly [number, number], least: number): Laid | null {
  const { cups = [[0, 0, 0]], gives = GIVES } = grip, { at, size, hold, whole = Infinity } = partOf(what), product = productIn(what), name = nameIn(what);
  const { mid, n, side } = flat(grip, what, { mid: add(hold.p, add(scale(way, u), scale(cross(hold.n, way), v))), n: hold.n, side: way }), other = cross(n, side), on = (x: number, z: number) => add(scale(side, x), scale(other, z));
  const isIn = (o: Vec3) => o.every((d, k) => Math.abs(k < 2 ? d : d - size[2] / 2) <= size[k] / 2 + BENDS) && o[2] + at[2] < whole;
  const isSheet = (q: Vec3) => { const o = sub(q, at); return isIn(o) && [0, BENDS - OVER].some((d) => product.fills(name, sub(o, scale(n, d)), OVER)); };
  // Their middles first: that rules out most places.
  let spare = cups.length - least;
  const under: (Vec3 | null)[] = [], deep: (number | null)[] = [];
  for (const [x, z, r] of cups) {
    const from = add(mid, on(x, z)), q = product.through(name, sub(from, scale(n, INSIDE)), n), is = isSheet(q);
    if (isAtHook(what, sub(is ? q : from, at), r)) return null;
    under.push(is ? q : null);
    deep.push(is ? -dot(sub(q, from), n) : null);
    if (!is && !spare--) return null;
  }
  for (const [i, q] of under.entries()) {
    if (!q || RIM.every(([a, b]) => isSheet(add(q, on(cups[i][2] * a, cups[i][2] * b))))) continue;
    deep[i] = null;
    if (!spare--) return null;
  }
  const used = cups.filter((_, i) => deep[i] !== null), held = deep.filter((d) => d !== null), most = Math.max(...held), middle = (k: 0 | 1) => used.reduce((sum, c) => sum + c[k], 0) / used.length;
  if (most - Math.min(...held) > gives) return null;
  // Pushed on until the last of them has got there; those that find nothing stand out as they do.
  const more = Math.max(0, most - OUT * gives);
  return { grasp: { p: sub(sub(mid, at), scale(n, more)), n, side, deep: deep.map((d) => (d === null ? OUT * gives : d - more)) }, cups: used.length, off: Math.hypot(u + middle(0), v + middle(1)) };
}

interface Known { best: readonly Laid[]; ways: readonly Grasp[]; elsewhere?: readonly Grasp[] }
const known = new WeakMap<Grip, Map<string, Known>>();

function knownOf(grip: Grip, what: string): Known {
  const all = known.get(grip) ?? new Map<string, Known>(), was = all.get(what);
  if (was) return was;
  if (all.size > FULL) all.clear();
  const part = partOf(what), isBolted = part.by === 'bolts', best = isBolted || grip.bolts ? [] : found(grip, what), now = { best, ways: isBolted && grip.bolts ? roundWheel(grip, part) : best.map(({ grasp }) => grasp) };
  known.set(grip, all.set(what, now));
  return now;
}

/** The best ways to hold it: with every cup on the sheet, by quarter turns, or else with as many as there is room for; or the jaws round a wheel. */
export const graspsOf = (grip: Grip, what: string): readonly Grasp[] => knownOf(grip, what).ways;

/** Others for a robot that can't get it to its place by those: with as many cups somewhere else on it, the nearest to there first. Where one of them doesn't do, it wouldn't with the tool turned by half. */
export function elsewhereOf(grip: Grip, what: string): readonly Grasp[] {
  const is = knownOf(grip, what), { best: [best] } = is;
  return (is.elsewhere ??= best ? MOVED.filter(([u, v], i) => i && [u, v].every((by) => Math.round(by / STEP) % 2 === 0)).flatMap((by) => sidesOf(what).flatMap((side) => laid(grip, what, side, by, best.cups)?.grasp ?? [])) : []);
}

/** Which way the tool's side can be: along the panel, or across it. */
function sidesOf(what: string): [Vec3, Vec3] {
  const { hold: { n } } = partOf(what), first: Vec3 = Math.abs(n[0]) < Math.SQRT1_2 ? [1, 0, 0] : [0, 1, 0], along = normalize(sub(first, scale(n, dot(first, n))));
  return [along, cross(n, along)];
}

function found(grip: Grip, what: string): Laid[] {
  const sides = sidesOf(what), every = grip.cups?.length ?? 1, both = (all: readonly Laid[]) => all.flatMap((one) => [one, turned(grip, one)]);
  const straight = both(sides.flatMap((side) => laid(grip, what, side, MOVED[0], every) ?? [])), all = straight.length ? straight : both(sides.flatMap((side) => nearest(grip, what, side, every) ?? []));
  return (all.length ? all : both(sides.flatMap((side) => fullest(grip, what, side) ?? []))).sort((a, b) => b.cups - a.cups || a.off - b.off);
}

/** The same with the tool turned by half: cups are alike on both sides of its middle. */
const turned = ({ cups = [[0, 0, 0]] }: Grip, { grasp, ...is }: Laid): Laid => ({ ...is, grasp: { ...grasp, side: scale(grasp.side, -1), deep: cups.map(([x, z]) => grasp.deep[cups.findIndex(([a, b]) => Math.hypot(a + x, b + z) < 1e-6)]) } });

/** Where all its cups hold, as near as can be to where the panel is best held. */
function nearest(grip: Grip, what: string, side: Vec3, every: number): Laid | null {
  for (const by of MOVED) {
    const all = laid(grip, what, side, by, every);
    if (all) return all;
  }
  return null;
}

/** Where most of them do. */
function fullest(grip: Grip, what: string, side: Vec3): Laid | null {
  let most: Laid | null = null;
  const least = Math.ceil(LEAST * (grip.cups?.length ?? 1) - 1e-9);
  for (const by of MOVED) {
    const next = laid(grip, what, side, by, most?.cups ?? least);
    if (next && (!most || next.cups > most.cups || next.off < most.off)) most = next;
  }
  return most;
}
