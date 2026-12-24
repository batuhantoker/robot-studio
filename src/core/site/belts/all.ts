/** The conveyors, in the order they are offered. */
import type { Kind } from '../kind';
import { belt } from './belt';
import { infeed, outfeed } from './feeds';

export const BELTS: readonly Kind[] = [belt, infeed, outfeed];
