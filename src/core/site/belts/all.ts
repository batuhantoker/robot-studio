/** The conveyors, in the order they are offered. */
import type { Kind } from '../kind';
import { hangers } from '../line/hangers/conveyor';
import { lineStart, lineEnd } from '../line/places/ends';
import { place } from '../line/places/place';
import { belt } from './belt';
import { curve } from './curve';
import { infeed, outfeed } from './feeds';
import { merge } from './merge';
import { rollers } from './rollers';
import { slope } from './slope';
import { sorter } from './sorter/loop';
import { split } from './split';

export const BELTS: readonly Kind[] = [belt, rollers, curve, slope, merge, split, sorter, infeed, outfeed, place, lineStart, lineEnd, hangers];
