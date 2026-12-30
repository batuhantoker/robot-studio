/** Draws products at any step, from bare sheets to the finished one, and their parts one by one. */
import * as THREE from 'three';
import { nameIn, partOf, productIn } from '../../../core/site/products/all';
import type { Product } from '../../../core/site/products/product';
import { inOrder, partsOn } from '../../../core/site/products/steps';
import { merged } from '../shapes';
import { drawAlike } from './alike';
import { drawBodies } from './bodies';
import { drawPanel } from './car/draw';
import { bead, spots } from './joints';
import { freed, keep } from './kept';
import { BURNT, GLUEY, skinOf } from './looks';

/** A part where it goes, in the frame of the whole, with all that has been done to that. */
export type DrawPart = (part: string, done: readonly string[]) => THREE.Object3D[];

const PARTS: Readonly<Record<string, DrawPart>> = { car: drawPanel };
const drawerOf = (product: Product): DrawPart =>
  keep(product.id, `${product.id} drawn`, () => PARTS[product.id] ?? (product.like ? drawAlike(product, drawerOf(product.like)) : drawBodies(product)));

/** One shape for all that look alike; so nobody may throw it away with a single one. */
const once = ({ id }: Product, look: string, draw: () => THREE.Group): THREE.Group => keep(id, look, () => {
  const g = merged(draw());
  g.traverse((o) => (o.userData.shared = true));
  return g;
}, freed).clone();

/** One with all that has been done to it, in its own frame. */
export function drawWhole(product: Product, done: readonly string[]): THREE.Group {
  const words = inOrder(product, done);
  return once(product, [product.id, ...words].join(' '), () => {
    const g = new THREE.Group();
    const draw = drawerOf(product);
    for (const part of partsOn(product, words)) g.add(...draw(part, words));
    // Paint hides them.
    if (words.includes('welded') && skinOf(words) === skinOf([])) g.add(...spots(BURNT(), product.spots()));
    return g;
  });
}

/** One part by itself, with its box standing on 0; `done` for one that is 'primed' or painted already, or 'glued'. */
export function drawPart(what: string, done: readonly string[] = []): THREE.Group {
  const product = productIn(what);
  return once(product, [what, 'alone', ...done].join(' '), () => {
    const g = new THREE.Group(), own = new THREE.Group(), [x, y, z] = partOf(what).at, name = nameIn(what), dabs = done.includes('glued') ? product.bead(name) : [];
    own.position.set(-x, -y, -z);
    own.add(...drawerOf(product)(name, done));
    if (dabs.length) own.add(...bead(dabs, GLUEY()));
    g.add(own);
    return g;
  });
}
