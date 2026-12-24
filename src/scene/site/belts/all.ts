/** How the conveyors are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawBelt } from './belt';
import { drawInfeed, drawOutfeed } from './feeds';

export const BELT_DRAWS: Readonly<Record<string, Draw>> = { belt: drawBelt, infeed: drawInfeed, outfeed: drawOutfeed };
