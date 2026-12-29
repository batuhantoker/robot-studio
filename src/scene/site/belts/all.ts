/** How the conveyors are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawBelt } from './belt';
import { drawCurve } from './curve';
import { drawInfeed, drawOutfeed } from './feeds';
import { drawMerge } from './merge';
import { drawRollers } from './rollers';
import { drawSlope } from './slope';
import { drawSorter } from './sorter/loop';
import { drawSplit } from './split';

export const BELT_DRAWS: Readonly<Record<string, Draw>> = { belt: drawBelt, rollers: drawRollers, curve: drawCurve, slope: drawSlope, merge: drawMerge, split: drawSplit, sorter: drawSorter, infeed: drawInfeed, outfeed: drawOutfeed };
