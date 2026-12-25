/** The conveyors, in the order they are offered. */
import type { Kind } from '../kind';
import { belt } from './belt';
import { infeed, outfeed } from './feeds';
import { rollers } from './rollers';
import { slope } from './slope';

export const BELTS: readonly Kind[] = [belt, rollers, slope, infeed, outfeed];
