/** How the machines are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawGluer } from './gluer';
import { drawHolder } from './holder';
import { drawInspection } from './inspection';
import { drawLathe } from './lathe';
import { drawMill } from './mill';
import { drawPress } from './press';
import { drawSealer } from './sealer';

export const MACHINE_DRAWS: Readonly<Record<string, Draw>> = { mill: drawMill, lathe: drawLathe, press: drawPress, sealer: drawSealer, inspection: drawInspection, holder: drawHolder, gluer: drawGluer };
