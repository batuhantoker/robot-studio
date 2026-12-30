/** What a loose good is written down as once it has another size, weight, name or color. */
import type { Vec3 } from '../../math/linear/vec';
import type { LooseData } from './data';
import { LARGEST, LEAST, WEIGHS, isRound, massOf } from './make';
import { GOODS } from './ready';

const same = (one: Readonly<Vec3>, other: Readonly<Vec3>): boolean => one.every((v, k) => Math.abs(v - other[k]) < 5e-4);

/** As near to that size as it can be; one that is round is as wide as it is long. */
export function resized({ size: _, ...data }: LooseData, size: Readonly<Vec3>): LooseData {
  const [l, w, h] = size.map((v, k) => +Math.min(Math.max(v, LEAST[k]), LARGEST[k]).toFixed(3)), to: Vec3 = isRound(data.like) ? [Math.min(l, LARGEST[1]), Math.min(l, LARGEST[1]), h] : [l, w, h];
  return same(to, GOODS[data.like].size) ? data : { ...data, size: to };
}

/** So heavy (kg). What it would weigh anyway isn't kept, so it goes on with its size. */
export function weighed({ mass: _, ...data }: LooseData, mass: number): LooseData {
  const to = +Math.min(Math.max(mass, WEIGHS[0]), WEIGHS[1]).toPrecision(3), { size } = data;
  return to === (size ? massOf(data.like, size) : GOODS[data.like].mass) ? data : { ...data, mass: to };
}

/** One and several of them are called after its name again; without one it goes by that of what it is like. */
export function renamed({ name: _, one: __, many: ___, ...data }: LooseData, name: string): LooseData {
  return !name || name === GOODS[data.like].label ? data : { ...data, name };
}

/** '' for the color that it comes in. */
export const colored = ({ color: _, ...data }: LooseData, color: string): LooseData => (color ? { ...data, color } : data);
