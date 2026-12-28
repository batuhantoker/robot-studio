/** The tools that work on surfaces, for as long as nobody has one at hand to measure: how far from its middle each does so grows with the scale it is drawn at (m). */
import type { EffectorKind } from '../../robot/schema/types';
import type { Covers, Does } from './finishes';

const TOOLS: Partial<Record<EffectorKind, { does: Does; wide: number; by: number }>> = {
  sander: { does: 'sand', wide: 0, by: 1.57 },
  spray_gun: { does: 'paint', wide: 0.06, by: 0.09 },
};
/** The scale of a tool on an arm for 10 kg. */
const USUAL = 0.0425;

/** Null for a tool that does nothing to a part all over. */
export function coversBy(kind: EffectorKind | null | undefined, size = USUAL): Covers | null {
  const tool = kind && TOOLS[kind];
  return tool ? { does: tool.does, wide: tool.wide + tool.by * size } : null;
}
