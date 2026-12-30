/** Makes a product of what a stage has written down for it. */
import type { Vec3 } from '../../../math/linear/vec';
import { made } from '../made/make';
import type { Product } from '../product';
import { nounOf, pluralOf } from '../words';
import { type OwnData, isLike } from './data';
import { alike, rangeOf } from './like';
import { scaled } from './scaled';

/** How long, wide and high it is, with all on it that belongs there (m). */
export const sizeOf = ({ box: [lo, hi] }: Pick<Product, 'box'>): Vec3 => [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];

/** How long, wide and high anything can be that lines build (m). */
export const LARGEST: Vec3 = [6, 2.4, 2.4];
/** Parts that are written down can be drawn out so many times, and pushed together to so much. */
const TIMES = { least: 0.4, most: 2.5 }, LEAST = 0.1;

/** Between which sizes one like that can be. */
export function sizesFor(like: Product): [least: Vec3, most: Vec3] {
  const own = rangeOf(like), size = sizeOf(like), [least, most] = own ?? [size.map((v) => v * TIMES.least), size.map((v) => v * TIMES.most)];
  // Whole centimetres, as they are pulled.
  return [least.map((v) => Math.max(LEAST, Math.ceil(v * 20) / 20)) as Vec3, most.map((v, k) => Math.min(LARGEST[k], Math.floor(v * 20) / 20)) as Vec3];
}

export function makes(id: string, data: OwnData, ready: (id: string) => Product): Product {
  if (!isLike(data)) return made(id, scaled(data, data.size));
  const like = ready(data.like), { name = like.label, one = data.name ? nounOf(name) : like.one, many = data.one || data.name ? pluralOf(one) : like.many, colors = like.colours, size } = data;
  if (like.data) return made(id, scaled({ ...like.data, name, one, many, colors }, size, true));
  return { ...like, ...(size ? alike(like, size) : { like }), id, label: name, one, many, colours: colors };
}
