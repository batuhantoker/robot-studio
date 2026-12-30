/** The spots the body is welded at, one after the other as a gun gets round each side: along the sill, the rear arch, the roof, the rail beside the bonnet and down the front pillar. */
import type { Vec3 } from '../../../../math/linear/vec';
import type { PanelId } from '../panels';
import { SEAMS, type Seam } from './seams';

export interface Spot {
  id: string;
  /** The two panels it joins, the one whose sheet is outside first. */
  joins: readonly [PanelId, PanelId];
  /** In the car's frame: its middle on the outer sheet, the way out of it, and the way along the sheet to its free edge, where the arms of a gun come in. */
  p: Vec3;
  n: Vec3;
  free: Vec3;
}

/** Those a gun follows from the far end back. */
const BACKWARDS = ['roof', 'pillar'], ORDER = ['sill', 'arch', 'roof', 'rail', 'pillar'];
const flip = ([x, y, z]: Vec3): Vec3 => [x, -y, z];

function along({ id, spots, line, out, free, outer, with: other }: Seam, side: 'left' | 'right'): Spot[] {
  const own: PanelId = `side-${side}`, turn = side === 'left' ? (v: Vec3) => v : flip;
  return Array.from({ length: spots }, (_, i) => {
    const t = (BACKWARDS.includes(id) ? spots - 1 - i : i) / (spots - 1);
    return { id: `${id}-${side}-${i + 1}`, joins: outer === 'side' ? [own, other] : [other, own], p: turn(line(t)), n: turn(out(t)), free: turn(free(t)) };
  });
}

let all: readonly Spot[] | null = null;

/** Worked out when they are first asked for, as that takes a moment. */
export const weldSpots = (): readonly Spot[] => (all ??= (['left', 'right'] as const).flatMap((side) => ORDER.flatMap((id) => along(SEAMS.find((s) => s.id === id)!, side))));
