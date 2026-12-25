/** Furniture and storage, in the order they are offered. */
import type { Kind } from '../kind';
import { bench } from './bench';
import { cabinet } from './cabinet';
import { pallet } from './pallet';
import { rack } from './rack';
import { shelf } from './shelf';
import { trolley } from './trolley';

export const STORAGE: readonly Kind[] = [bench, rack, shelf, pallet, trolley, cabinet];
