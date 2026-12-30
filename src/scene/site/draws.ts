/** How every kind of item is drawn. */
import { BELT_DRAWS } from './belts/all';
import { BUILDING_DRAWS } from './building/all';
import type { Draw } from './drawing';
import { LINE_DRAWS } from './line/all';
import { MACHINE_DRAWS } from './machines/all';
import { PEOPLE_DRAWS } from './people/all';
import { STORAGE_DRAWS } from './storage/all';

export const DRAWS: Readonly<Record<string, Draw>> = { ...BELT_DRAWS, ...MACHINE_DRAWS, ...PEOPLE_DRAWS, ...STORAGE_DRAWS, ...BUILDING_DRAWS, ...LINE_DRAWS };
