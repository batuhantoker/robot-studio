/** All that robots do to cars that stop before them. */
import type { Mate } from '../../run/behaviour';
import type { Craft } from './craft';
import { FIT } from './fit';
import { PAINT } from './paint';
import { WELD } from './weld';

export const CRAFTS: Readonly<Partial<Record<Mate['does'], Craft>>> = { weld: WELD, paint: PAINT, fit: FIT };
