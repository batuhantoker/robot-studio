/** Draws a product on its skid: two runners joined by cross bars, and four posts that it stands on. */
import * as THREE from 'three';
import { productIn } from '../../../core/site/products/all';
import type { Product } from '../../../core/site/products/product';
import { BODY, SKID, skidOf } from '../../../core/site/products/ride';
import { paint } from '../paints';
import { block, merged } from '../shapes';
import { drawWhole } from './draw';

/** Cross bars: how wide and how high, and how far from its ends the outer ones are (m). */
const BAR = { wide: 0.06, high: 0.06, in: 0.15 };
/** What a post ends in, under the body. */
const PAD = { wide: 0.12, high: 0.025 };

const STEEL = () => paint('#5b6168', 0.55, 0.6);
const RUBBER = () => paint('#23262a', 0.85);

const kept = new WeakMap<Product, THREE.Group>();

function skid(product: Product): THREE.Group {
  const was = kept.get(product);
  if (was) return was.clone();
  const g = new THREE.Group(), { feet } = product, { long } = skidOf(product), { apart, runner, posts } = SKID, up = runner.high, end = long / 2 - BAR.in;
  for (const s of [1, -1]) {
    block(g, [long, runner.wide, runner.high], STEEL(), 0, (s * apart) / 2, 0);
    for (const x of feet) {
      block(g, [posts.wide, posts.wide, posts.high - PAD.high], STEEL(), x, (s * apart) / 2, up);
      block(g, [PAD.wide, PAD.wide, PAD.high], RUBBER(), x, (s * apart) / 2, up + posts.high - PAD.high);
    }
  }
  for (const x of [end, feet[0], 0, feet[1], -end]) block(g, [BAR.wide, apart - runner.wide, BAR.high], STEEL(), x, 0, 0.02);
  const is = merged(g);
  is.traverse((o) => (o.userData.shared = true));
  kept.set(product, is);
  return is.clone();
}

/** With its underside at 0. */
export function drawRiding(what: string, done: readonly string[]): THREE.Group {
  const g = new THREE.Group(), product = productIn(what), body = drawWhole(product, done);
  body.position.z = BODY;
  g.add(skid(product), body);
  return g;
}
