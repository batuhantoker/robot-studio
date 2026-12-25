/** What metal goods look like before and after they have been cut. */
import { paint } from '../paints';

/** Sawn metal with its skin, and metal that has just been cut. */
export const RAW = () => paint('#a3a9af', 0.6, 0.55);
export const CUT = () => paint('#d6dade', 0.26, 0.85);
