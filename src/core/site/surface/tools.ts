/** The tools that work on surfaces, for as long as nobody has one at hand to measure. */
import { toolProduct } from '../../robot/effectors/products';
import type { EffectorKind } from '../../robot/schema/types';
import type { Covers, Does } from './finishes';

/** How far from its middle each does so (m), which grows with the size it is drawn at. */
const by = (kind: EffectorKind, does: Does, wide: number, more: number): Covers => ({ does, wide: wide + more * toolProduct(kind)!.size });

const TOOLS: Partial<Record<EffectorKind, Covers>> = { sander: by('sander', 'sand', 0, 1.57), spray_gun: by('spray_gun', 'paint', 0.06, 0.09), scanner: by('scanner', 'scan', 0.155, 0) };

/** Null for a tool that does nothing to a part all over. */
export const coversBy = (kind: EffectorKind | null | undefined): Covers | null => (kind && TOOLS[kind]) || null;
