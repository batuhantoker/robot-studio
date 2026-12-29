/** The conveyors, in the order they are offered. */
import { hangers } from '../car/hangers/conveyor';
import { carsIn, carsOut } from '../car/places/ends';
import { place } from '../car/places/place';
import type { Kind } from '../kind';
import { belt } from './belt';
import { curve } from './curve';
import { infeed, outfeed } from './feeds';
import { merge } from './merge';
import { rollers } from './rollers';
import { slope } from './slope';
import { sorter } from './sorter/loop';
import { split } from './split';

export const BELTS: readonly Kind[] = [belt, rollers, curve, slope, merge, split, sorter, infeed, outfeed, place, carsIn, carsOut, hangers];
