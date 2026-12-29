/** How the parts of a building are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawArea } from './area';
import { drawBollard } from './bollard';
import { drawColumn } from './column';
import { drawCurtain } from './curtain';
import { drawDock } from './dock';
import { drawFence } from './fence';
import { drawGate } from './gate';
import { drawHall } from './hall';
import { drawLane } from './lane';
import { drawRail } from './rail';
import { drawSign } from './sign';

export const BUILDING_DRAWS: Readonly<Record<string, Draw>> = {
  hall: drawHall, gate: drawGate, dock: drawDock, column: drawColumn, lane: drawLane, area: drawArea,
  fence: drawFence, curtain: drawCurtain, bollard: drawBollard, rail: drawRail, sign: drawSign,
};
