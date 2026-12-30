/** Reads a stage that somebody wrote down. Unlike a saved one nothing in it is passed over: what can't be is told, in words. */
import { builds } from '../edit/lines/built';
import type { ChoiceField, Field, Kind } from '../kind';
import { choicesOf, fitting, kindOf } from '../kinds';
import { layout } from '../layout';
import { looseOf } from '../loose/all';
import { PLACE } from '../robots/fields';
import { LIMITS, readSite } from '../saved';
import type { Site, Spot } from '../types';
import { builtIn, goodsIn, isAny } from './owns';
import { isObject, listed, quoted } from './words';
import { CAD, type SiteFile, type Written, fileOf, isBuilt } from './write';

const HEAD = ['name', 'stage', 'minutes', 'products', 'builds', 'goods', 'things', 'robots'];
const ID = /^([a-z]+)-[1-9]\d{0,5}$/, KEY = /^[a-z]{1,8}\d{0,3}$/;

const isPair = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Math.abs(n) <= LIMITS.far);

/** What a number, a choice or a switch can be on a thing that is set like this: "goes from 0.5 to 12 m". */
export function allowed(f: Exclude<Field, { type: 'item' }>, set: Written = {}, more: readonly string[] = []): string {
  if (f.type === 'switch') return 'is true or false';
  if (f.type === 'choice') return `is ${listed([...choicesOf(f, set).options.map(([o]) => o), ...more], 'or')}`;
  return `goes from ${f.min} to ${f.max}${f.unit && ` ${f.unit}`}${Number.isInteger(f.step) && Number.isInteger(f.min) && f.step > 1 ? ` in steps of ${f.step}` : ''}`;
}

/** What is wrong with a file as a whole, whatever it starts from. */
export function misshapen(raw: unknown): string[] {
  if (!isObject(raw)) return ['A stage is written down as { "things": { … }, "robots": { … } }.'];
  return Object.entries(raw).flatMap(([k, v]) => {
    if (!HEAD.includes(k)) return [`A stage has no ${quoted(k)}. It has ${listed(HEAD)}.`];
    if ((k === 'things' || k === 'robots') && !isObject(v)) return [`“${k}” is a list of them by name: { "${k === 'things' ? 'belt-1' : 'main'}": { "place": [0, 0] } }.`];
    if (k === 'products' && !isObject(v)) return ['“products” is a list of them by name: { "suv": { "like": "car", "size": [4.4, 1.9, 1.6] } }.'];
    if (k === 'goods' && !isObject(v)) return ['“goods” is a list of them by name: { "crate": { "like": "tote", "size": [0.5, 0.4, 0.3] } }.'];
    return (k === 'name' || k === 'stage' || k === 'builds') && typeof v !== 'string' ? [`${quoted(k)} is a text, not ${JSON.stringify(v)}.`] : [];
  });
}

/** The same stage with something else built on all of its lines, which leaves what is on them as far on as it was. */
function building(base: SiteFile, what: string): SiteFile {
  const { site } = siteFrom(base), to = builtIn(base.products, []).idFor(what);
  if (!to) return base;
  const lines = site.items.filter((i) => kindOf(i.kind)?.fields.product);
  return { ...base, ...fileOf(lines.reduce((now, { id }) => { const all = layout(now); return all.items.get(id)!.it.set.product === to ? now : builds(all, id, to); }, site)) };
}

/** What a file says goes over what it starts from, setting by setting; null takes a thing or a robot away. */
export function over(from: SiteFile, own: SiteFile): SiteFile {
  const products = { ...from.products, ...own.products }, all = { ...from, ...(Object.keys(products).length && { products }) }, base = typeof own.builds === 'string' ? building(all, own.builds) : all;
  const both = (was: SiteFile['things'] = {}, now: SiteFile['things'] = {}) => Object.fromEntries(Object.entries({ ...was, ...now }).flatMap(([id, its]) => {
    if (its === null && was[id]) return [];
    if (!isObject(its) || !isObject(was[id])) return [[id, its]];
    const { tool, ...before } = was[id];
    // Another arm takes over the tool; a robot built from parts has its own.
    return [[id, { ...before, ...(tool && !isBuilt(String(its.robot)) && { tool }), ...its }]];
  }));
  const { stage: _, ...rest } = own;
  return { ...base, ...rest, ...(base.products && { products: { ...base.products, ...products } }), ...((base.goods || own.goods) && { goods: { ...base.goods, ...own.goods } }), things: both(base.things, own.things), robots: both(base.robots, own.robots) };
}

/** Everything in it that is as it should be, and a sentence for each thing that isn't. */
export function siteFrom(raw: unknown): { site: Site; wrong: string[] } {
  const wrong = misshapen(raw), file = isObject(raw) ? raw : {};
  const named = (part: 'things' | 'robots') => Object.entries(isObject(file[part]) ? file[part] : {}).flatMap(([id, its]): [string, Written][] => {
    if (its !== null) return [[id, isObject(its) ? its : {}]];
    wrong.push(`${id} can’t be taken away, as it isn’t there.`);
    return [];
  });
  const built = builtIn(file.products, wrong), goods = goodsIn(file.goods, wrong), things = named('things'), team = named('robots'), kinds = new Map(things.map(([id]) => [id, kindOf(ID.exec(id)?.[1] ?? '')]));

  const spotOf = (id: string, { place }: Written): Spot => {
    const [x, y, turn = 0, ...more]: readonly unknown[] = Array.isArray(place) ? place : [], xy = [x, y];
    if (isPair(xy) && typeof turn === 'number' && Number.isFinite(turn) && !more.length) return { x: xy[0], y: xy[1], yaw: (turn * Math.PI) / 180 };
    wrong.push(`${id} needs a place, as in "place": [x, y] or [x, y, turn], in metres and degrees${place ? `, not ${JSON.stringify(place)}` : ''}.`);
    return { x: 0, y: 0, yaw: 0 };
  };

  /** With what is built there by its id: it says so itself, or the file does for all of them. */
  const builtBy = (id: string, { fields }: Kind, its: Written): Written => {
    const { product = file.builds, ...set } = its;
    if (!fields.product || product === undefined) return its;
    const is = built.idFor(product);
    if (!is && its.product !== undefined && !isObject((file.products as Written | undefined)?.[String(product)])) wrong.push(`${id}: product ${isAny(built)}, not ${quoted(product)}.`);
    return is ? { ...set, product: is } : set;
  };

  /** The names of the stage's own goods that can be chosen there. */
  const suiting = (f: ChoiceField): string[] => goods.names.filter((name) => { const its = looseOf(goods.idFor(name)); return its && its.id !== its.like && f.goods?.(its); });

  /** Its settings as its kind has them. A choice may be written as a number: 90 for "90". */
  const settings = (id: string, kind: Pick<Kind, 'fields'>, its: Written, own: readonly string[]) => Object.fromEntries(Object.entries(its).flatMap(([k, given]) => {
    const f = Object.hasOwn(kind.fields, k) ? kind.fields[k] : null, plain = f?.type === 'choice' && typeof given === 'number' ? String(given) : given;
    const v = f?.type === 'choice' && f.goods && goods.names.includes(String(given)) ? goods.idFor(given) : plain, set = { ...its, [k]: v };
    // What is wrong with a good has been told already.
    if (own.includes(k) || v === undefined || (v === null && given !== null)) return [];
    if (!f) wrong.push(`${id} has no setting ${quoted(k)}. It has ${listed([...own, ...Object.keys(kind.fields)])}.`);
    else if (f.type !== 'item') {
      if (fitting(kind, k, set) !== v) wrong.push(`${id}: ${k} ${allowed(f, set, f.type === 'choice' ? suiting(f) : [])}, not ${quoted(given)}.`);
    } else if (v !== '') {
      const to = kinds.get(String(v));
      if (!to) wrong.push(`${id}: ${k} names ${quoted(v)}, which isn’t there.`);
      else if (!f.takes(to)) wrong.push(`${id}: ${k} can’t be ${v}.`);
    }
    return [[k, v]];
  }));

  const items = things.flatMap(([id, its]) => {
    const kind = kinds.get(id), { path } = its, own = ['place', 'name', ...(kind?.path ? ['path'] : [])];
    if (!ID.test(id)) wrong.push(`${quoted(id)} can’t be the name of a thing. It is its kind and a number, as in belt-1.`);
    else if (!kind) wrong.push(`${id}: there is no kind of thing called ${quoted(ID.exec(id)![1])}.`);
    if (!kind) return [];
    if (its.name !== undefined && typeof its.name !== 'string') wrong.push(`${id}: name is a text, not ${JSON.stringify(its.name)}.`);
    if (kind.single && things.some(([o]) => o !== id && kinds.get(o) === kind)) wrong.push(`${id}: a stage has one ${kind.id} at most.`);
    if (kind.path && path !== undefined && !(Array.isArray(path) && path.length > 1 && path.length <= LIMITS.corners && path.every(isPair))) wrong.push(`${id}: path is a list of corners, as in [[0, 0], [2, 0]].`);
    return [{ id, kind: kind.id, at: spotOf(id, its), name: its.name, path, set: settings(id, kind, builtBy(id, kind, its), own) }];
  });

  const robots = team.flatMap(([key, its]) => {
    const { robot, tool } = its, built = isBuilt(String(robot));
    if (!KEY.test(key)) wrong.push(`${quoted(key)} can’t be the name of a robot’s place. It is a few small letters and a number, as in r2.`);
    if (typeof robot !== 'string') {
      wrong.push(`${key} needs a robot, as in "robot": "armor-ur5e".`);
      return [];
    }
    if (tool !== undefined && built) wrong.push(`${key}: a robot built from parts has its tool in "robot", so it takes no "tool".`);
    return [{ key, entry: `${built || robot.includes(':') ? '' : CAD}${robot}`, at: spotOf(key, its), set: settings(key, PLACE, its, ['robot', 'place']) }];
  });
  if (robots.length > LIMITS.robots) wrong.push(`A stage holds up to ${LIMITS.robots} robots, not ${robots.length}.`);

  if (typeof file.builds === 'string' && !built.idFor(file.builds) && !isObject((file.products as Written | undefined)?.[file.builds])) wrong.push(`builds ${isAny(built)}, not ${quoted(file.builds)}.`);
  const site = readSite({ id: 'file', name: file.name, items, robots, products: built.owns, goods: goods.owns })!;
  if (!wrong.length && site.items.length < things.length) wrong.push(`A stage holds up to ${LIMITS.items} things, and ${LIMITS.long} m of paths.`);
  return { site, wrong };
}
