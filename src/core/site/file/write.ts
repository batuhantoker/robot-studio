/** A stage written down for people to read and change: metres and degrees, things and robots by their ids, and only what differs from how they come. */
import { kindOf } from '../kinds';
import { looseIds } from '../loose/all';
import type { LooseData } from '../loose/data';
import { products as ready } from '../products/all';
import type { OwnData } from '../products/own/data';
import { slugOf } from '../products/own/id';
import type { Path, Site, Spot } from '../types';

/** x and y, and how far it is turned to the left (m, °). */
export type Place = readonly [x: number, y: number, turn?: number];

/** A thing or a robot. Beside these it has its own settings, by the names its kind gives them. */
export interface Written {
  place?: Place;
  name?: string;
  path?: Path;
  /** What it is in the library, and the tool it wears. */
  robot?: string;
  tool?: string;
  [setting: string]: unknown;
}

export interface SiteFile {
  name?: string;
  /** What it starts from: a ready-made stage, another file or a link. All else goes over that. */
  stage?: string;
  /** How long it is to run (min). */
  minutes?: number;
  /** What lines can build here beside the ready-made products, by names that `builds` and the things of a line have for them. */
  products?: Readonly<Record<string, OwnData>>;
  /** What all of them build that don't say it themselves. */
  builds?: string;
  /** What lies loose here beside the goods that come with the studio, by names that things have for them. */
  goods?: Readonly<Record<string, LooseData>>;
  things?: Readonly<Record<string, Written | null>>;
  robots?: Readonly<Record<string, Written | null>>;
}

/** Robots of the library go by their plain id; one that is built from parts by `build=…`, or by the whole address that ends in it. */
export const CAD = 'cad:';
export const isBuilt = (robot: string): boolean => /(^|\?)build=/.test(robot);

/** Without what only comes from reckoning with fractions: 0.1 and not 0.10000000000000003. */
function tidy(v: number): number {
  const near = Math.round(v * 1e6) / 1e6 + 0;
  return Math.abs(v - near) < 1e-9 ? near : v;
}

function placeOf({ x, y, yaw }: Spot): Place {
  const turn = tidy((yaw * 180) / Math.PI);
  return turn ? [tidy(x), tidy(y), turn] : [tidy(x), tidy(y)];
}

/** What is built on every line here, unless that is what they come with. */
function builtBy(items: Site['items']): string | undefined {
  const all = new Set(items.flatMap(({ kind, set }) => { const f = kindOf(kind)?.fields.product; return f ? [String(set.product ?? f.start)] : []; })), [one] = all;
  return all.size === 1 && one !== ready()[0].id ? one : undefined;
}

/** A stage's own by names of their own, with a number where that is taken. */
function namesOf<T extends OwnData | LooseData>(owns: Readonly<Record<string, T>>, ready: readonly string[]): { of(id: unknown): unknown; all: Record<string, T> } {
  const names = new Map<unknown, string>(), taken = [...ready];
  for (const [id, data] of Object.entries(owns)) {
    const slug = slugOf(data), free = (n: number): string => { const name = n > 1 ? `${slug}-${n}` : slug; return taken.includes(name) ? free(n + 1) : name; }, name = free(1);
    taken.push(name);
    names.set(id, name);
  }
  return { of: (id) => names.get(id) ?? id, all: Object.fromEntries(Object.entries(owns).map(([id, data]) => [names.get(id)!, data])) };
}

const some = (all: object): boolean => Object.keys(all).length > 0;

/** Places that are only kept for a robot are left out. */
export function fileOf({ name, items, robots = [], products = {}, goods = {} }: Site): SiteFile {
  const built = namesOf(products, ready().map((p) => p.id)), loose = namesOf(goods, looseIds()), builds = builtBy(items);
  const things = items.map(({ id, kind, at, set: { product, ...set }, name: own, path }) => {
    const its = Object.entries(set).map(([k, v]) => { const f = kindOf(kind)?.fields[k]; return [k, f?.type === 'choice' && f.goods ? loose.of(v) : v]; });
    return [id, { place: placeOf(at), ...(own && { name: own }), ...(path && { path: path.map(([x, y]) => [tidy(x), tidy(y)]) }), ...(product && !builds && { product: built.of(product) }), ...Object.fromEntries(its) }];
  });
  const team = robots.flatMap(({ key, entry, at, set }) => {
    if (!entry) return [];
    const { tool, ...job } = set ?? {};
    return [[key, { robot: entry.startsWith(CAD) ? entry.slice(CAD.length) : entry, ...(tool && { tool }), place: placeOf(at), ...job }]];
  });
  return {
    name, ...(some(products) && { products: built.all }), ...(builds && { builds: String(built.of(builds)) }), ...(some(goods) && { goods: loose.all }),
    things: Object.fromEntries(things), ...(team.length && { robots: Object.fromEntries(team) }),
  };
}

const plain = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(plain).join(', ')}]`;
  return v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, its]) => `${JSON.stringify(k)}: ${plain(its)}`).join(', ')} }` : JSON.stringify(v);
};

/** A line for each that is in it, so many spaces in. */
const lines = (all: object, deep: number, text: (its: unknown) => string = plain): string =>
  `{\n${Object.entries(all).map(([k, its]) => `${' '.repeat(deep)}${JSON.stringify(k)}: ${text(its)}`).join(',\n')}\n${' '.repeat(deep - 2)}}`;

/** A product with a line for each of its parts; one that is like another one fits into one. */
export const productText = (data: unknown, deep = 6): string =>
  data && typeof data === 'object' && 'parts' in data ? lines(data, deep, (v) => (v === data.parts ? lines(data.parts as object, deep + 2) : plain(v))) : plain(data);

/** As JSON with a line for each thing and robot. */
export function textOf(file: SiteFile): string {
  const all = Object.entries(file).map(([k, v]) => `  ${JSON.stringify(k)}: ${k === 'things' || k === 'robots' ? lines(v, 4) : k === 'products' ? lines(v, 4, productText) : k === 'goods' ? lines(v, 4) : plain(v)}`);
  return `{\n${all.join(',\n')}\n}\n`;
}
