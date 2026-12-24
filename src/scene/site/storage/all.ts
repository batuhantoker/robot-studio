/** How furniture and storage are drawn, by kind. */
import type { Draw } from '../drawing';
import { drawBench } from './bench';

export const STORAGE_DRAWS: Readonly<Record<string, Draw>> = { bench: drawBench };
