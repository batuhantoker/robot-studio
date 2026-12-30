/** What robots have begun on products and their parts and not finished yet, drawn on them as far as it has come. */
import * as THREE from 'three';
import type { Good } from '../../../core/site/goods';
import { productIn } from '../../../core/site/products/all';
import type { Product } from '../../../core/site/products/product';
import { BODY } from '../../../core/site/products/ride';
import { Alike } from '../goods/alike';
import { Gluing } from './gluing';
import { spots } from './joints';
import { BURNT } from './looks';

/** Where each spot is on one that rides, with its z out of the sheet. */
const marks = new WeakMap<Product, readonly THREE.Matrix4[]>();
const placed = (product: Product) => product.spots().map(({ p: [x, y, z], n, free }) => {
  const out = new THREE.Vector3(...n), along = new THREE.Vector3(...free);
  return new THREE.Matrix4().makeBasis(along, out.clone().cross(along), out).setPosition(x, y, z + BODY);
});

export class Begun {
  readonly group = new THREE.Group();
  private marks: Alike | null = null;
  private readonly glue = new Gluing();
  private readonly at = new THREE.Matrix4();

  constructor() {
    this.group.add(this.glue.group);
  }

  /** From here on they are told anew. */
  clear(): void {
    this.glue.clear();
    this.marks?.clear();
  }

  add(at: THREE.Matrix4, { what, begun, done }: Pick<Good, 'what' | 'begun' | 'done'>): void {
    if (begun?.glue) this.glue.add(at, what, begun.glue);
    // Paint hides them.
    if (!begun?.spots?.length || done.includes('primed')) return;
    const product = productIn(what), all = marks.get(product) ?? placed(product);
    marks.set(product, all);
    this.marks ??= this.mark();
    for (const i of begun.spots) this.marks.add(this.at.multiplyMatrices(at, all[i]));
  }

  /** All of them have been told. */
  done(): void {
    this.glue.done();
    this.marks?.done();
  }

  /** Only these products are left. */
  forget(stay: ReadonlySet<string>): void {
    this.glue.forget(stay);
  }

  private mark(): Alike {
    const one = new THREE.Group().add(...spots(BURNT(), [{ p: [0, 0, 0], n: [0, 0, 1], free: [1, 0, 0] }])), all = new Alike(one);
    this.group.add(all.group);
    return all;
  }
}
