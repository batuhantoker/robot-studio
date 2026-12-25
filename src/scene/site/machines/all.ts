/** How the machines are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawLathe } from './lathe';
import { drawMill } from './mill';

export const MACHINE_DRAWS: Readonly<Record<string, Draw>> = { mill: drawMill, lathe: drawLathe };
