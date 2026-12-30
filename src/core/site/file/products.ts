/** What a stage that somebody wrote down can build: the ready-made products, and those it brings along under names of their own. */
import { knows, products } from '../products/all';
import type { Owns } from '../products/own/data';
import { idOf } from '../products/own/id';
import { ownFrom } from '../products/own/read';
import { LIMITS } from '../saved';
import { isObject, listed, quoted } from './words';

const NAME = /^[a-z][a-z0-9-]{0,29}$/;

export interface Built {
  owns: Owns;
  /** What a name in the file stands for; null where there is no such product, or something is wrong with it. */
  idFor(name: unknown): string | null;
  /** "is car, cabinet or suv". */
  names: string;
}

/** What is wrong with them is told as well. */
export function builtIn(raw: unknown, wrong: string[]): Built {
  const ready = products().map((p) => p.id), ids = new Map<string, string | null>(ready.map((id) => [id, id])), owns: [string, Owns[string]][] = [], all = Object.entries(isObject(raw) ? raw : {});
  for (const [name, its] of all) {
    if (ids.has(name)) wrong.push(`products: ${name} is there already. Give yours another name.`);
    else if (!NAME.test(name)) wrong.push(`products: ${quoted(name)} can’t be the name of one. It is small letters, numbers and dashes, as in big-fridge.`);
    if (ids.has(name)) continue;
    const { data, wrong: more } = ownFrom(its, products(), name), id = data && idOf(data);
    wrong.push(...more);
    ids.set(name, id);
    if (data && id) owns.push([id, data]);
  }
  if (all.length > LIMITS.products) wrong.push(`A stage holds up to ${LIMITS.products} products, not ${all.length}.`);
  const known = Object.fromEntries(owns);
  knows(known);
  return { owns: known, idFor: (name) => ids.get(String(name)) ?? null, names: `is ${listed([...ids.keys()], 'or')}` };
}
