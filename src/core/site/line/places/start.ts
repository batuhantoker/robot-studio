/** How far a unit has come that is on the line when the stage starts. */
import type { ColourId } from '../../products/colours';
import type { Product } from '../../products/product';
import { upTo } from '../../products/steps';
import type { Spot } from '../../types';
import { LINE } from './size';

export const NONE = 'none';
/** One colour after the other. */
export const BY_TURNS = 'turns';

/** The colours by turns. */
export const colourAt = ({ colours }: Product, i: number): ColourId => colours[((i % colours.length) + colours.length) % colours.length];

type Where = Pick<Spot, 'x' | 'y'>;
/** The colour of a unit at an item, `more` of them further on: those behind each other differ. */
export const colourOn = (product: Product, { x, y }: Where, more = 0): ColourId => colourAt(product, Math.round((x + y) / LINE.pitch) + more);
/** All that has been done to such a unit. */
export const startsAs = (product: Product, state: string, at: Where = { x: 0, y: 0 }): string[] => upTo(product, state, colourOn(product, at));
