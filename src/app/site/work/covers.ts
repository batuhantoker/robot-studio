/** Which tools work on surfaces, and how much of one they do at a time. */
import type { EffectorRig } from '../../../cad/assembly/types';
import { type Covers, OFF } from '../../../core/site/surface/finishes';

/** Null for a tool that does nothing to a part all over. */
export function coversOf({ run }: Pick<EffectorRig, 'run'>): Covers | null {
  if (run?.foot) return { does: 'sand', wide: run.foot };
  return run?.lays?.look === 'paint' ? { does: 'paint', wide: (run.lays.wide + (run.lays.spread ?? 0) * OFF.paint) / 2 } : null;
}
