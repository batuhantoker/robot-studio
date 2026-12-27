/** A stage written down for people to read and change: metres and degrees, things and robots by their ids, and only what differs from how they come. */
import { WEARS } from '../robots/fields';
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

/** Places that are only kept for a robot are left out. */
export function fileOf({ name, items, robots = [] }: Site): SiteFile {
  const things = items.map(({ id, at, set, name: own, path }) => [id, { place: placeOf(at), ...(own && { name: own }), ...(path && { path: path.map(([x, y]) => [tidy(x), tidy(y)]) }), ...set }]);
  const team = robots.flatMap(({ key, entry, at, set }) => {
    if (!entry) return [];
    const [robot, tool] = isBuilt(entry) ? [entry] : entry.split(WEARS);
    return [[key, { robot: robot.startsWith(CAD) ? robot.slice(CAD.length) : robot, ...(tool && { tool }), place: placeOf(at), ...set }]];
  });
  return { name, things: Object.fromEntries(things), ...(team.length && { robots: Object.fromEntries(team) }) };
}

const plain = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(plain).join(', ')}]`;
  return v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, its]) => `${JSON.stringify(k)}: ${plain(its)}`).join(', ')} }` : JSON.stringify(v);
};

/** As JSON with a line for each thing and robot. */
export function textOf(file: SiteFile): string {
  const lines = (all: object) => `{\n${Object.entries(all).map(([id, its]) => `    ${JSON.stringify(id)}: ${plain(its)}`).join(',\n')}\n  }`;
  return `{\n${Object.entries(file).map(([k, v]) => `  ${JSON.stringify(k)}: ${k === 'things' || k === 'robots' ? lines(v) : plain(v)}`).join(',\n')}\n}\n`;
}
