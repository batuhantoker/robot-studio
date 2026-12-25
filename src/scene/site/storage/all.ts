/** How furniture and storage are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawBench } from './bench';
import { drawCabinet } from './cabinet';
import { drawPallet } from './pallet';
import { drawRack } from './rack';
import { drawShelf } from './shelf';
import { drawTrolley } from './trolley';

export const STORAGE_DRAWS: Readonly<Record<string, Draw>> = { bench: drawBench, rack: drawRack, shelf: drawShelf, pallet: drawPallet, trolley: drawTrolley, cabinet: drawCabinet };
