/** How the conveyors are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawBelt } from './belt';
import { drawInfeed, drawOutfeed } from './feeds';
import { drawRollers } from './rollers';
import { drawSlope } from './slope';

export const BELT_DRAWS: Readonly<Record<string, Draw>> = { belt: drawBelt, rollers: drawRollers, slope: drawSlope, infeed: drawInfeed, outfeed: drawOutfeed };
