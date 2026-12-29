/** How the line for cars and what belongs to it are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawBooth } from './booth';
import { drawCarsIn, drawCarsOut } from './ends';
import { drawHangers } from './hangers';
import { drawPlace } from './place';
import { drawTunnel } from './tunnel';

export const CAR_DRAWS: Readonly<Record<string, Draw>> = { carline: drawPlace, carsin: drawCarsIn, carsout: drawCarsOut, cartunnel: drawTunnel, booth: drawBooth, hangers: drawHangers };
