/** Which tools work on parts that stand still: how much of a surface they do at a time, and which join sheets. */
import type { EffectorRig } from '../../../cad/assembly/types';
import { type Covers, OFF } from '../../../core/site/surface/finishes';

/** Null for a tool that does nothing to a part all over. */
export function coversOf({ run }: Pick<EffectorRig, 'run'>): Covers | null {
  if (run?.foot) return { does: 'sand', wide: run.foot };
  if (run?.sees) return { does: 'scan', wide: (run.sees.wide * OFF.scan) / run.sees.off / 2 };
  return run?.lays?.look === 'paint' ? { does: 'paint', wide: (run.lays.wide + (run.lays.spread ?? 0) * OFF.paint) / 2 } : null;
}

/** How far a gun opens that takes two sheets from both sides (m). */
export const weldsOf = ({ run }: Pick<EffectorRig, 'run'>): number | undefined => (run?.behind === undefined ? undefined : run.lays?.within);
