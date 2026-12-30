/** What a stage that somebody wrote down has beside what comes with the studio, under names of its own: products that lines build, and goods that lie loose. */
import { knowsGoods, looseIds } from '../loose/all';
import type { LooseData } from '../loose/data';
import { looseFrom } from '../loose/read';
import { knows, products } from '../products/all';
import type { OwnData } from '../products/own/data';
import { idOf } from '../products/own/id';
import { ownFrom } from '../products/own/read';
import { LIMITS } from '../saved';
import { isObject, listed, quoted } from './words';

const NAME = /^[a-z][a-z0-9-]{0,29}$/;

export interface Named<T> {
  owns: Readonly<Record<string, T>>;
  /** What a name in the file stands for; null where there is no such one, or something is wrong with it. */
  idFor(name: unknown): string | null;
  /** All names that stand for something. */
  names: readonly string[];
}

interface Sort<T> {
  of: 'products' | 'goods';
  /** Those that come with the studio, and how one of the stage's own could be called. */
  ready: readonly string[];
  example: string;
  from(raw: unknown, name: string): { data: T | null; wrong: string[] };
}

/** What is wrong with them is told as well. */
function namedIn<T extends OwnData | LooseData>(raw: unknown, wrong: string[], { of, ready, example, from }: Sort<T>): Named<T> {
  const ids = new Map<string, string | null>(ready.map((id) => [id, id])), owns: [string, T][] = [], all = Object.entries(isObject(raw) ? raw : {});
  for (const [name, its] of all) {
    if (ids.has(name)) wrong.push(`${of}: ${name} is there already. Give yours another name.`);
    else if (!NAME.test(name)) wrong.push(`${of}: ${quoted(name)} can’t be the name of one. It is small letters, numbers and dashes, as in ${example}.`);
    if (ids.has(name)) continue;
    const { data, wrong: more } = from(its, name), id = data && idOf(data);
    wrong.push(...more);
    ids.set(name, id);
    if (data && id) owns.push([id, data]);
  }
  if (all.length > LIMITS[of]) wrong.push(`A stage holds up to ${LIMITS[of]} ${of}, not ${all.length}.`);
  return { owns: Object.fromEntries(owns), idFor: (name) => ids.get(String(name)) ?? null, names: [...ids.keys()] };
}

export function builtIn(raw: unknown, wrong: string[]): Named<OwnData> {
  const all = namedIn(raw, wrong, { of: 'products', ready: products().map((p) => p.id), example: 'big-fridge', from: (its, name) => ownFrom(its, products(), name) });
  knows(all.owns);
  return all;
}

export function goodsIn(raw: unknown, wrong: string[]): Named<LooseData> {
  const all = namedIn(raw, wrong, { of: 'goods', ready: looseIds(), example: 'fruit-crate', from: looseFrom });
  knowsGoods(all.owns);
  return all;
}

/** "is car, cabinet or suv". */
export const isAny = ({ names }: Pick<Named<unknown>, 'names'>): string => `is ${listed(names, 'or')}`;
