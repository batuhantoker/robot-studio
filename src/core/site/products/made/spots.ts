/** The spots a product is welded at: rows of them along the edges of its parts. */
import { type Vec3, add, scale } from '../../../math/linear/vec';
import type { Spot } from '../product';
import { type Body, boxed } from './body';
import type { ProductData, WeldData } from './data';
import { OUT, axisOf, faceOf, sideOf } from './faces';

/** How far the middle of a spot is from the edge, and the first and the last one from the corners; and from one to the next where nobody says (m). */
const IN = 0.0125, CORNER = 0.05, EVERY = 0.15;

/** One edge up or forward and the next one back, as a gun gets round a sheet. */
function row({ part, to, every = EVERY }: WeldData, { parts }: ProductData, whole: Pick<Body, 'lo' | 'hi'>, edge: WeldData['edges'][number], isBack: boolean): Spot[] {
  const { at, size } = parts[part], box = boxed(at, size), side = sideOf(parts[part], whole), [n, free] = [OUT[side], OUT[edge]], along = 3 - axisOf(side) - axisOf(edge);
  if (axisOf(side) === axisOf(edge)) return [];
  const from: Vec3 = [0, 0, 0], long = box.hi[along] - box.lo[along] - 2 * CORNER, many = Math.max(1, Math.ceil(long / every)), way: Vec3 = [0, 0, 0];
  [from[axisOf(side)], from[axisOf(edge)], from[along], way[along]] = [faceOf(box, side), faceOf(box, edge) - IN * free[axisOf(edge)], box.lo[along] + CORNER, long / many];
  return Array.from({ length: many + 1 }, (_, i) => ({ id: `${part}-${edge}-${i + 1}`, joins: [part, to] as const, p: add(from, scale(way, isBack ? many - i : i)), n, free }));
}

export const spotsOf = (data: ProductData, whole: Pick<Body, 'lo' | 'hi'>): Spot[] =>
  (data.welds ?? []).flatMap((weld) => weld.edges.flatMap((edge, i) => row(weld, data, whole, edge, i % 2 === 1)));
