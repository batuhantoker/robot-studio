/** What metal goods look like before and after they have been cut. */
import { COLORS } from '../../../core/site/loose/ready';
import { paint } from '../paints';

/** Sawn metal with its skin, and metal that has just been cut. */
export const RAW = () => paint(COLORS.blank, 0.6, 0.55);
export const CUT = () => paint('#d6dade', 0.26, 0.85);
