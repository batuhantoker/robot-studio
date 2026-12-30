/** Reads a product that somebody has written down. What can't be is told in words, and then there is none. */
import { isObject, listed, quoted } from '../../file/words';
import { COLOURS } from '../colours';
import { bodiesIn, boxed } from '../made/body';
import type { PartData, ProductData, ShapeData, WeldData } from '../made/data';
import { around } from '../made/faces';
import { isWork, orderOf, shutBy } from '../made/order';
import type { Product } from '../product';
import type { LikeData, OwnData } from './data';
import { LARGEST, sizesFor } from './make';
import { wholeOf } from './scaled';

/** Says what a value has to be, where it isn't that. */
type Check = (v: unknown) => string | false;
type Checks = Readonly<Record<string, Check>>;

/** The most of each that one product can have. */
export const MOST = { parts: 40, shapes: 400, welds: 60, sets: 20 } as const;
/** No measure is larger than that, whatever comes of all of them (m). */
const FAR = 100;
/** So far a shape can stick out of its part (m). */
const OUT = 0.005;
const SIDES = ['front', 'back', 'left', 'right', 'top', 'bottom'], LOOKS = ['painted', 'plastic', 'metal', 'rubber', 'glass'];
/** Names of what is done to the whole, and of all parts on one side of it. */
const TAKEN = /^(?:welded|primed|painted|checked|left|right)(?:-|$)/;

const isNumber = (v: unknown, min: number, max: number): boolean => typeof v === 'number' && v >= min && v <= max;
const number = (min: number, max: number, unit: string): Check => (v) => !isNumber(v, min, max) && `goes from ${min} to ${max} ${unit}`;
const text = (most: number): Check => (v) => !(typeof v === 'string' && v.trim() && v.length <= most) && `is a text of up to ${most} letters`;
const three = (min: number, max: number): Check => (v) => !(Array.isArray(v) && v.length === 3 && v.every((n) => isNumber(n, min, max))) && `is three numbers in metres${min > 0 ? ' above 0' : ''}, as in [0.6, 0.05, 1.7]`;
const oneOf = (all: readonly string[]): Check => (v) => !all.includes(v as string) && `is ${listed(all, 'or')}`;
const several = (one: Check, most: number, are: string): Check => (v) => !(Array.isArray(v) && v.length > 0 && v.length <= most && v.every((o) => !one(o))) && `is a list of ${are}`;
const color: Check = (v) => !(typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) && 'is a color as in “#c9cdd1”';

const NAMES: Checks = { name: text(40), one: text(30), many: text(30) }, SIZE = three(0.05, FAR);
const COLORS = several(oneOf(Object.keys(COLOURS)), 20, `${listed(Object.keys(COLOURS), 'or')}`), LARGE = three(0.0005, FAR), AT = three(-FAR, FAR);
const SHAPE: Checks = {
  box: LARGE, frame: LARGE, tray: LARGE, drum: (v) => !(Array.isArray(v) && v.length === 2 && v.every((n) => isNumber(n, 0.0005, FAR))) && 'is how far across and how long it is in metres, as in [0.1, 0.4]',
  axis: oneOf(['x', 'y', 'z']), thick: number(0.0005, 0.5, 'm'), at: AT, twice: oneOf(['x', 'y', 'xy']), color, look: oneOf(LOOKS),
};
const PART: Checks = {
  label: text(30), size: LARGE, at: AT, mass: number(0.001, 2000, 'kg'), side: oneOf(SIDES), hold: AT, by: oneOf(['glue']), after: several(text(30), MOST.parts, 'steps by their names'),
  shapes: (v) => !(Array.isArray(v) && v.length > 0 && v.every(isObject)) && 'is a list of shapes, as in [{ "box": [0.6, 0.05, 1.7] }]', color, look: oneOf(LOOKS),
};
const WELD: Checks = { part: text(30), to: text(30), edges: several(oneOf(SIDES), 6, listed(SIDES, 'or')), every: number(0.04, 1, 'm') };

/** Its fields in our own order, so that the same product is written the same way every time. */
function read<T>(raw: Record<string, unknown>, checks: Checks, needs: readonly string[], who: string, wrong: string[]): T {
  for (const k of Object.keys(raw)) if (!Object.hasOwn(checks, k)) wrong.push(`${who} has no ${quoted(k)}. It has ${listed(Object.keys(checks))}.`);
  return Object.fromEntries(Object.entries(checks).flatMap(([k, check]) => {
    const v = raw[k], is = v === undefined ? needs.includes(k) && 'is missing' : check(v);
    if (is) wrong.push(v === undefined ? `${who} needs ${k}, which ${check(v)}.` : `${who}: ${k} ${is}, not ${quoted(v)}.`);
    return v === undefined ? [] : [[k, v]];
  })) as T;
}

const misnamed = (name: string, who: string, what: string, like: string): string[] =>
  /^[a-z][a-z0-9-]{0,29}$/.test(name) && !TAKEN.test(name) ? [] : [`${who}: ${quoted(name)} can’t be the name of ${what}. It is small letters, numbers and dashes, as in ${like}${TAKEN.test(name) ? ', and this one has a meaning of its own' : ''}.`];

function partsFrom(raw: unknown, who: string, wrong: string[]): Record<string, PartData> {
  const all = Object.entries(isObject(raw) ? raw : {}), parts: Record<string, PartData> = {};
  if (!all.length || all.length > MOST.parts) wrong.push(`${who}: parts is 1 to ${MOST.parts} of them by name, as in { "door": { "size": [0.6, 0.05, 1.7], "at": [0, 0.3, 0], "mass": 12 } }.`);
  for (const [name, its] of all.slice(0, MOST.parts)) {
    const part = `${who}: ${name}`;
    wrong.push(...misnamed(name, who, 'a part', 'side-wall'));
    if (!isObject(its)) wrong.push(`${part} is written down as { "size": [0.6, 0.05, 1.7], "at": [0, 0.3, 0], "mass": 12 }.`);
    if (!isObject(its)) continue;
    const { shapes, ...rest } = read<PartData>(its, PART, ['size', 'at', 'mass'], part, wrong);
    parts[name] = { ...rest, ...(shapes && { shapes: Array.isArray(shapes) ? shapes.map((s, i) => shapeFrom(isObject(s) ? s : {}, `${part}: shape ${i + 1}`, wrong)) : [] }) };
  }
  if (Object.values(parts).reduce((sum, { shapes = [] }) => sum + shapes.length, 0) > MOST.shapes) wrong.push(`${who} has more than ${MOST.shapes} shapes.`);
  return parts;
}

function shapeFrom(raw: Record<string, unknown>, who: string, wrong: string[]): ShapeData {
  if (['box', 'frame', 'tray', 'drum'].filter((k) => k in raw).length !== 1) wrong.push(`${who} is one of these: box, frame, tray or drum.`);
  return read(raw, SHAPE, [], who, wrong);
}

/** Every part once, and each before what waits for it. */
function outOfOrder({ parts, welds = [], ...data }: ProductData, who: string): string[] {
  const steps = orderOf({ parts, welds, steps: data.steps }), at = (step: string) => steps.indexOf(step), names = Object.keys(parts), last = Math.max(-1, ...welds.flatMap(({ part, to }) => [at(part), at(to)]));
  const shut = shutBy(parts), works = steps.filter(isWork), right = ['welded', 'primed', 'painted', 'checked'].filter((w) => works.includes(w));
  return [
    ...steps.filter((s) => !isWork(s) && !names.includes(s)).map((s) => `${who}: steps names ${quoted(s)}, which isn’t one of its parts, welded, primed, painted or checked.`),
    ...steps.filter((s, i) => at(s) !== i).map((s) => `${who}: steps has ${s} more than once.`),
    ...names.filter((n) => at(n) < 0).map((n) => `${who}: steps leaves out ${n}.`),
    ...(works.join() === right.join() ? [] : [`${who}: steps has ${listed(works)} in this order. It goes ${listed(right)}.`]),
    ...welds.flatMap(({ part, to }) => [part, to].filter((n) => !names.includes(n)).map((n) => `${who}: welds names ${quoted(n)}, which isn’t one of its parts.`)),
    ...(welds.length && at('welded') < last ? [`${who}: steps has welded ${at('welded') < 0 ? 'nowhere, though there are welds' : `before ${steps[last]}, which is to be welded`}.`] : []),
    ...(!welds.length && at('welded') >= 0 ? [`${who}: steps has welded, though it has no welds.`] : []),
    ...names.filter((by) => at(by) > last).flatMap((by) => shut(by).filter((n) => at(n) > at(by)).map((n) => `${who}: steps has ${by} before ${n}, which it shuts in.`)),
    ...names.flatMap((n) => (parts[n].after ?? []).filter((s) => at(s) < 0 || at(s) >= at(n)).map((s) => `${who}: ${n} goes on after ${s}, which ${at(s) < 0 ? 'isn’t one of its steps' : 'comes later'}.`)),
  ];
}

/** Each has only parts that can be brought: the first one is there from the start. */
function wrongSets({ parts, sets = {}, ...data }: ProductData, who: string): string[] {
  const names = Object.keys(parts), [first] = orderOf({ parts, ...data });
  return Object.entries(sets).flatMap(([name, its]) => [
    ...misnamed(name, who, 'a set', 'front-modules'),
    ...(names.includes(name) ? [`${who}: a set can’t be called ${name}, as one of its parts is.`] : []),
    ...its.flatMap((part, i) => [
      ...(names.includes(part) ? [] : [`${who}: ${name} names ${quoted(part)}, which isn’t one of its parts.`]), ...(its.indexOf(part) < i ? [`${who}: ${name} has ${part} more than once.`] : []),
      ...(part === first ? [`${who}: ${name} has ${part}, which is there from the start.`] : []),
    ]),
  ]);
}

/** Robots go by how large a part is said to be, so all of it has to be in there. */
const stickingOut = ({ parts }: ProductData, who: string): string[] => Object.entries(parts).flatMap(([name, part]) => {
  const box = boxed(part.at, part.size), all = around(bodiesIn(part)), out = Math.max(...[0, 1, 2].flatMap((k) => [box.lo[k] - all.lo[k], all.hi[k] - box.hi[k]]));
  return out > OUT ? [`${who}: ${name} has shapes that stick out of its size by ${+out.toFixed(3)} m.`] : [];
});

function madeFrom(raw: Record<string, unknown>, who: string, wrong: string[]): ProductData {
  const LIST: Check = (v) => !(Array.isArray(v) && v.length <= MOST.welds && v.every(isObject)) && 'is a list of rows, as in [{ "part": "door", "to": "frame", "edges": ["left"] }]';
  const some = several(text(30), MOST.parts, 'parts'), SETS: Check = (v) => !(isObject(v) && Object.keys(v).length <= MOST.sets && Object.values(v).every((o) => !some(o))) && `is up to ${MOST.sets} lists of parts by a name, as in { "front-modules": ["module-1", "module-2"] }`;
  const checks: Checks = { ...NAMES, size: SIZE, parts: () => false, welds: LIST, steps: several(text(30), MOST.parts + 4, 'steps by their names'), sets: SETS, colors: COLORS };
  const { parts, welds, ...rest } = read<ProductData & { size?: never }>(raw, checks, ['name'], who, wrong);
  const data = { ...rest, parts: partsFrom(parts, who, wrong), ...(Array.isArray(welds) && welds.length && { welds: welds.filter(isObject).map((w, i) => read<WeldData>(w as unknown as Record<string, unknown>, WELD, ['part', 'to', 'edges'], `${who}: weld ${i + 1}`, wrong)) }) };
  if (!wrong.length) wrong.push(...outOfOrder(data, who), ...wrongSets(data, who));
  if (!wrong.length) wrong.push(...stickingOut(data, who));
  const { size } = wrong.length ? {} : wholeOf(data.parts);
  if (size?.some((v, k) => v > LARGEST[k])) wrong.push(`${who} is ${across(size)}. It can be up to ${across(LARGEST)}.`);
  return data;
}

/** "4.4 × 1.9 × 1.6 m". */
export const across = (size: readonly number[]): string => `${size.map((v) => +v.toFixed(2)).join(' × ')} m`;

/** `ready` are those that one can be like, and `who` is what it is called in the file. */
export function ownFrom(raw: unknown, ready: readonly Product[], who: string): { data: OwnData | null; wrong: string[] } {
  if (!isObject(raw) || (!('like' in raw) && !('parts' in raw))) return { data: null, wrong: [`${who} is written down as { "like": "${ready[0].id}", "size": [4.4, 1.9, 1.6] }, or as { "name": …, "parts": { … } }.`] };
  const wrong: string[] = [], data: OwnData = 'like' in raw ? read<LikeData>(raw, { like: oneOf(ready.map((p) => p.id)), ...NAMES, size: SIZE, colors: COLORS }, ['like'], who, wrong) : madeFrom(raw, who, wrong), { size } = data;
  const like = 'like' in data && ready.find((p) => p.id === data.like), [least, most] = like ? sizesFor(like) : [[], LARGEST];
  if (!wrong.length && size?.some((v, k) => v < (least[k] ?? 0) || v > most[k])) wrong.push(`${who} can’t be ${across(size)}. ${like ? `One like ${like.id} goes from ${across(least)} to` : 'It can be up to'} ${across(most)}.`);
  return { data: wrong.length ? null : data, wrong };
}
