/** Shapes that all goods share that look alike. Those of a stage's own products go again once it has them no more: every size that somebody tries out is another product. */
import type * as THREE from 'three';
import { isOwn } from '../../../core/site/products/own/id';

interface Kept {
  /** The product, by its id. */
  of: string;
  shape: unknown;
  drops(): void;
}

const kept = new Map<string, Kept>();

/** Made once for each look of a product; `drops` frees what it takes up. */
export function keep<T>(of: string, look: string, make: () => T, drops: (shape: T) => void = () => {}): T {
  const was = kept.get(look);
  if (was) return was.shape as T;
  const shape = make();
  kept.set(look, { of, shape, drops: () => drops(shape) });
  return shape;
}

/** Whether nobody has any use left for something of that product. */
export const isGone = (product: string, stay: ReadonlySet<string>): boolean => isOwn(product) && !stay.has(product);

/** Of all products of stages' own only these stay. */
export function forget(stay: ReadonlySet<string>): void {
  for (const [look, { of, drops }] of kept) if (isGone(of, stay)) {
    drops();
    kept.delete(look);
  }
}

/** Frees all shapes in there. */
export const freed = (root: THREE.Object3D): void => root.traverse((o) => (o as Partial<THREE.Mesh>).geometry?.dispose());
