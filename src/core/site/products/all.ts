/** All that lines can build, and what goods of it are called: "car" is a whole one on its skid, and "car/roof" a part of it. */
import { CAR } from './car/car';
import { made } from './made/make';
import type { Owns } from './own/data';
import { makes } from './own/make';
import type { Part, Product } from './product';
import { BATTERY } from './ready/battery';
import { CABINET } from './ready/cabinet';

const READY: readonly Product[] = [CAR, made('cabinet', CABINET), made('battery', BATTERY)], ALL = new Map(READY.map((p) => [p.id, p]));

/** Those that come with the studio. */
export const products = (): readonly Product[] => READY;

/** The first of them where there is none of that name. */
export const productOf = (id: unknown): Product => ALL.get(String(id)) ?? CAR;

/** From here on those of a stage are known as well. They stay so: one that was changed since can still be in somebody's hand, or come back with an undo. */
export function knows(owns: Owns = {}): void {
  for (const [id, data] of Object.entries(owns)) if (!ALL.has(id)) ALL.set(id, makes(id, data, productOf));
}

export const whatOf = ({ id }: Product, part: string): string => `${id}/${part}`;

export const isWhole = (what: string): boolean => ALL.has(what);
export const isPart = (what: string): boolean => what.includes('/');

/** What a good is, or is a part of, by its id. */
export const idIn = (what: string): string => what.split('/', 1)[0];
export const productIn = (what: string): Product => productOf(idIn(what));
/** The name of a part in its product, which is also the word for having it on. */
export const nameIn = (what: string): string => what.slice(what.indexOf('/') + 1);
export const partOf = (what: string): Part => productIn(what).parts[nameIn(what)];
