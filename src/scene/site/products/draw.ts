/** Draws products at any step, from bare sheets to the finished one, and their parts one by one. */
import * as THREE from 'three';
import { nameIn, partOf, productIn } from '../../../core/site/products/all';
import type { Product } from '../../../core/site/products/product';
import { inOrder, partsOn } from '../../../core/site/products/steps';
import { merged } from '../shapes';
import { drawBodies } from './bodies';
import { drawPanel } from './car/draw';
import { bead, spots } from './joints';
import { BURNT, GLUEY, skinOf } from './looks';

/** A part where it goes, in the frame of the whole, with all that has been done to that. */
export type DrawPart = (part: string, done: readonly string[]) => THREE.Object3D[];

const PARTS: Readonly<Record<string, DrawPart>> = { car: drawPanel };
const drawerOf = (product: Product): DrawPart => PARTS[product.id] ?? drawBodies(product);

const kept = new Map<string, THREE.Group>();

/** One shape for all that look alike; so nobody may throw it away with a single one. */
function once(look: string, draw: () => THREE.Group): THREE.Group {
  if (!kept.has(look)) {
    const g = merged(draw());
    g.traverse((o) => (o.userData.shared = true));
    kept.set(look, g);
  }
  return kept.get(look)!.clone();
}

/** One with all that has been done to it, in its own frame. */
export function drawWhole(product: Product, done: readonly string[]): THREE.Group {
  const words = inOrder(product, done);
  return once([product.id, ...words].join(' '), () => {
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
  return once([what, 'alone', ...done].join(' '), () => {
    const g = new THREE.Group(), own = new THREE.Group(), [x, y, z] = partOf(what).at, product = productIn(what), name = nameIn(what), dabs = done.includes('glued') ? product.bead(name) : [];
    own.position.set(-x, -y, -z);
    own.add(...drawerOf(product)(name, done));
    if (dabs.length) own.add(...bead(dabs, GLUEY()));
    g.add(own);
    return g;
  });
}
