/** What a product is written down as once it has another size or another name. */
import type { Vec3 } from '../../../math/linear/vec';
import type { Product } from '../product';
import { type OwnData, isLike } from './data';
import { makes, sizeOf, sizesFor } from './make';

type Ready = (id: string) => Product;

/** Nearer than that it is the same size (m). */
const SAME = 0.0005;

/** As it is before anybody draws it out. */
const plain = ({ size: _, ...data }: OwnData, ready: Ready): Product => (isLike(data) ? ready(data.like) : makes('plain', data, ready));

/** Between which sizes it can be. */
export const rangeOf = (data: OwnData, ready: Ready): [least: Vec3, most: Vec3] => sizesFor(plain(data, ready));

/** As near to that size as it can be. */
export function resized(data: OwnData, size: Vec3, ready: Ready): OwnData {
  const { size: _, ...rest } = data, was = sizeOf(plain(data, ready)), [least, most] = rangeOf(data, ready);
  const next = size.map((v, k) => (Math.abs(v - was[k]) < SAME ? +was[k].toFixed(3) : +Math.min(Math.max(v, least[k]), most[k]).toFixed(3))) as Vec3;
  return next.every((v, k) => Math.abs(v - was[k]) < SAME) ? rest : { ...rest, size: next };
}

/** One of them and several are called after its name again. One that is like a ready-made one takes the name of that where it has none. */
export function renamed(data: OwnData, name: string, ready: Ready): OwnData {
  const { one: _, many: __, ...rest } = data;
  if (!isLike(rest)) return name ? { ...rest, name } : data;
  const { name: ___, ...like } = rest;
  return !name || name === ready(like.like).label ? like : { ...like, name };
}
