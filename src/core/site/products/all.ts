/** All that lines can build, and what goods of it are called: "car" is a whole one on its skid, and "car/roof" a part of it. */
import { CAR } from './car/car';
import { made } from './made/make';
import type { Part, Product } from './product';
import { CABINET } from './ready/cabinet';

const ALL = new Map<string, Product>([CAR, made('cabinet', CABINET)].map((p) => [p.id, p]));

export const products = (): readonly Product[] => [...ALL.values()];

/** The first of them where there is none of that name. */
export const productOf = (id: unknown): Product => ALL.get(String(id)) ?? CAR;

export const whatOf = ({ id }: Product, part: string): string => `${id}/${part}`;

export const isWhole = (what: string): boolean => ALL.has(what);
export const isPart = (what: string): boolean => what.includes('/');

/** What a good is, or is a part of. */
export const productIn = (what: string): Product => productOf(what.split('/', 1)[0]);
/** The name of a part in its product, which is also the word for having it on. */
export const nameIn = (what: string): string => what.slice(what.indexOf('/') + 1);
export const partOf = (what: string): Part => productIn(what).parts[nameIn(what)];
