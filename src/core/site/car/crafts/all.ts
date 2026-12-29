/** All that robots do to cars that stop before them. */
import type { Mate } from '../../run/behaviour';
import type { Craft } from './craft';
import { WELD } from './weld';

export const CRAFTS: Readonly<Partial<Record<Mate['does'], Craft>>> = { weld: WELD };
