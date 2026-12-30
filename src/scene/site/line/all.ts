/** How a line that something is built on is drawn, and what belongs to it, by kind. */
import type { Draw } from '../drawing';
import { drawBooth } from './booth';
import { drawLineEnd, drawLineStart } from './ends';
import { drawHangers } from './hangers';
import { drawPlace } from './place';
import { drawTunnel } from './tunnel';

export const LINE_DRAWS: Readonly<Record<string, Draw>> = { station: drawPlace, linestart: drawLineStart, lineend: drawLineEnd, tunnel: drawTunnel, booth: drawBooth, hangers: drawHangers };
