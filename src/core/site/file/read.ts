/** Reads a stage that somebody wrote down. Unlike a saved one nothing in it is passed over: what can't be is told, in words. */
import { EFFECTOR_LIST, isEffectorKind } from '../../robot/effectors/kinds';
import type { Field, Kind } from '../kind';
import { fitting, kindOf } from '../kinds';
import { PLACE, WEARS } from '../robots/fields';
import { LIMITS, readSite } from '../saved';
import type { Site, Spot } from '../types';
import { CAD, type SiteFile, type Written, isBuilt } from './write';

const HEAD = ['name', 'stage', 'minutes', 'things', 'robots'];
const ID = /^([a-z]+)-[1-9]\d{0,5}$/, KEY = /^[a-z]{1,8}\d{0,3}$/;

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isPair = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Math.abs(n) <= LIMITS.far);
const quoted = (v: unknown): string => (typeof v === 'string' ? `“${v}”` : JSON.stringify(v));

/** "a, b and c". */
export const listed = (all: readonly string[], last = 'and'): string => (all.length > 1 ? `${all.slice(0, -1).join(', ')} ${last} ${all.at(-1)}` : all.join());

/** What a number, a choice or a switch can be: "goes from 0.5 to 12 m". */
export function allowed(f: Exclude<Field, { type: 'item' }>): string {
  if (f.type === 'switch') return 'is true or false';
  if (f.type === 'choice') return `is ${listed(f.options.map(([o]) => o), 'or')}`;
  return `goes from ${f.min} to ${f.max}${f.unit && ` ${f.unit}`}${Number.isInteger(f.step) && Number.isInteger(f.min) && f.step > 1 ? ` in steps of ${f.step}` : ''}`;
}

/** What is wrong with a file as a whole, whatever it starts from. */
export function misshapen(raw: unknown): string[] {
  if (!isObject(raw)) return ['A stage is written down as { "things": { … }, "robots": { … } }.'];
  return Object.entries(raw).flatMap(([k, v]) => {
    if (!HEAD.includes(k)) return [`A stage has no ${quoted(k)}. It has ${listed(HEAD)}.`];
    if ((k === 'things' || k === 'robots') && !isObject(v)) return [`“${k}” is a list of them by name: { "${k === 'things' ? 'belt-1' : 'main'}": { "place": [0, 0] } }.`];
    return (k === 'name' || k === 'stage') && typeof v !== 'string' ? [`${quoted(k)} is a text, not ${JSON.stringify(v)}.`] : [];
  });
}

/** What a file says goes over what it starts from, setting by setting; null takes a thing or a robot away. */
export function over(base: SiteFile, own: SiteFile): SiteFile {
  const both = (was: SiteFile['things'] = {}, now: SiteFile['things'] = {}) => Object.fromEntries(Object.entries({ ...was, ...now }).flatMap(([id, its]) => {
    if (its === null && was[id]) return [];
    if (!isObject(its) || !isObject(was[id])) return [[id, its]];
    const { tool, ...before } = was[id];
    // Another arm takes over the tool; a robot built from parts has its own.
    return [[id, { ...before, ...(tool && !isBuilt(String(its.robot)) && { tool }), ...its }]];
  }));
  const { stage: _, ...rest } = own;
  return { ...base, ...rest, things: both(base.things, own.things), robots: both(base.robots, own.robots) };
}

/** Everything in it that is as it should be, and a sentence for each thing that isn't. */
export function siteFrom(raw: unknown): { site: Site; wrong: string[] } {
  const wrong = misshapen(raw), file = isObject(raw) ? raw : {};
  const named = (part: 'things' | 'robots') => Object.entries(isObject(file[part]) ? file[part] : {}).flatMap(([id, its]): [string, Written][] => {
    if (its !== null) return [[id, isObject(its) ? its : {}]];
    wrong.push(`${id} can’t be taken away, as it isn’t there.`);
    return [];
  });
  const things = named('things'), team = named('robots'), kinds = new Map(things.map(([id]) => [id, kindOf(ID.exec(id)?.[1] ?? '')]));

  const spotOf = (id: string, { place }: Written): Spot => {
    const [x, y, turn = 0, ...more]: readonly unknown[] = Array.isArray(place) ? place : [], xy = [x, y];
    if (isPair(xy) && typeof turn === 'number' && Number.isFinite(turn) && !more.length) return { x: xy[0], y: xy[1], yaw: (turn * Math.PI) / 180 };
    wrong.push(`${id} needs a place, as in "place": [x, y] or [x, y, turn], in metres and degrees${place ? `, not ${JSON.stringify(place)}` : ''}.`);
    return { x: 0, y: 0, yaw: 0 };
  };

  /** Its settings as its kind has them. A choice may be written as a number: 90 for "90". */
  const settings = (id: string, kind: Pick<Kind, 'fields'>, its: Written, own: readonly string[]) => Object.fromEntries(Object.entries(its).flatMap(([k, given]) => {
    const f = Object.hasOwn(kind.fields, k) ? kind.fields[k] : null, v = f?.type === 'choice' && typeof given === 'number' ? String(given) : given;
    if (own.includes(k) || v === undefined) return [];
    if (!f) wrong.push(`${id} has no setting ${quoted(k)}. It has ${listed([...own, ...Object.keys(kind.fields)])}.`);
    else if (f.type !== 'item') {
      if (fitting(kind, k, v) !== v) wrong.push(`${id}: ${k} ${allowed(f)}, not ${quoted(v)}.`);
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
    return [{ id, kind: kind.id, at: spotOf(id, its), name: its.name, path, set: settings(id, kind, its, own) }];
  });

  const robots = team.flatMap(([key, its]) => {
    const { robot, tool } = its, built = isBuilt(String(robot));
    if (!KEY.test(key)) wrong.push(`${quoted(key)} can’t be the name of a robot’s place. It is a few small letters and a number, as in r2.`);
    if (typeof robot !== 'string') {
      wrong.push(`${key} needs a robot, as in "robot": "armor-ur5e".`);
      return [];
    }
    if (tool !== undefined && built) wrong.push(`${key}: a robot built from parts has its tool in "robot", so it takes no "tool".`);
    else if (tool !== undefined && !isEffectorKind(tool)) wrong.push(`${key}: there is no tool called ${quoted(tool)}. There are ${listed(EFFECTOR_LIST.map((e) => e.kind))}.`);
    const entry = `${built || robot.includes(':') ? '' : CAD}${robot}${tool && !built ? `${WEARS}${tool}` : ''}`;
    return [{ key, entry, at: spotOf(key, its), set: settings(key, PLACE, its, ['robot', 'tool', 'place']) }];
  });
  if (robots.length > LIMITS.robots) wrong.push(`A stage holds up to ${LIMITS.robots} robots, not ${robots.length}.`);

  const site = readSite({ id: 'file', name: file.name, items, robots })!;
  if (!wrong.length && site.items.length < things.length) wrong.push(`A stage holds up to ${LIMITS.items} things, and ${LIMITS.long} m of paths.`);
  return { site, wrong };
}
