/** Where the panels are welded to each other: lines of spots on two flanges that lie on one another. The left side; the right one is its mirror. */
import type { Vec3 } from '../../../../math/linear/vec';
import { type Stretch, flank, off, piece, sides } from '../body/path';
import { WHEEL } from '../body/surface';
import { LINES, SILL, arch } from '../lines/side';
import { FLANGE } from './flanges';

export interface Seam {
  id: string;
  /** What the panel behind is, beside the car's side; and which of the two sheets the gun's outer tip is on. */
  with: 'floor' | 'roof';
  outer: 'side' | 'roof';
  spots: number;
  /** Along the middles of the spots, on the outer sheet; out of it; and along it to its free edge, where a gun's arms come in. */
  line: Stretch;
  out: Stretch;
  free: Stretch;
}

const { door, rail, ditch, sill } = FLANGE;
/** Along the sill's flange, from the front wheel's arch to the rear one. */
export const SILLS: Stretch = (t) => {
  const x = 0.8 - 1.73 * t, [, y] = flank(x, SILL);
  return [x, y - sill.in, 0.5 * sill.high];
};

/** Beside a line where panels meet: so far past it on the flange, whose free edge is on that side too. */
function past(of: Stretch, far: number, deep: number): Pick<Seam, 'line' | 'out' | 'free'> {
  return { line: off(of, -far, deep), out: (t) => sides(of, t).out, free: (t) => sides(of, t).left.map((v) => -v) as Vec3 };
}

export const SEAMS: readonly Seam[] = [
  { id: 'sill', with: 'floor', outer: 'side', spots: 12, line: piece(SILLS, 0.03, 0.97), out: () => [0, 1, 0], free: () => [0, 0, -1] },
  { id: 'arch', with: 'floor', outer: 'side', spots: 6, ...past((t) => arch(WHEEL.rear, 8 + 128 * t), 0.006, FLANGE.arch.deep) },
  { id: 'pillar', with: 'floor', outer: 'side', spots: 5, ...past(piece(LINES.front, 0.18, 0.8), (door.ledge + door.end) / 2, door.deep) },
  { id: 'rail', with: 'floor', outer: 'side', spots: 5, ...past(piece(LINES.bonnet, 0.05, 0.88), rail.end / 2, rail.deep) },
  // From above, with one arm in through the door.
  { id: 'roof', with: 'roof', outer: 'roof', spots: 12, ...past(piece(LINES.roof, 0.035, 0.965), 0, ditch.deep) },
];
