/** How the parts of a building are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawArea } from './area';
import { drawColumn } from './column';
import { drawGate } from './gate';
import { drawHall } from './hall';
import { drawLane } from './lane';

export const BUILDING_DRAWS: Readonly<Record<string, Draw>> = { hall: drawHall, gate: drawGate, column: drawColumn, lane: drawLane, area: drawArea };
