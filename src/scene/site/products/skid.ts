/** Draws a product on its skid: two runners joined by cross bars, and four posts that it stands on. */
import * as THREE from 'three';
import { productIn } from '../../../core/site/products/all';
import type { Product } from '../../../core/site/products/product';
import { BODY, SKID, skidOf } from '../../../core/site/products/ride';
import { paint } from '../paints';
import { block, merged } from '../shapes';
import { drawWhole } from './draw';

/** Cross bars: how wide and how high, how far off the rollers, and how far from its ends the outer ones are (m). */
const BAR = { wide: 0.06, high: 0.06, low: 0.02, in: 0.15 };
/** What a post ends in, under the body; under a narrow one the posts stand further in, on the cross bars, so far from its sides (m). */
const PAD = { wide: 0.12, high: 0.025, in: 0.08 };

const STEEL = () => paint('#5b6168', 0.55, 0.6);
const RUBBER = () => paint('#23262a', 0.85);

const kept = new WeakMap<Product, THREE.Group>();

function skid(product: Product): THREE.Group {
  const was = kept.get(product);
  if (was) return was.clone();
  const g = new THREE.Group(), { feet, box: [lo, hi] } = product, { long } = skidOf(product), { apart, runner, posts } = SKID, end = long / 2 - BAR.in;
  const aside = Math.min(apart / 2, Math.min(hi[1], -lo[1]) - PAD.in), up = aside < apart / 2 ? BAR.low + BAR.high : runner.high, top = runner.high + posts.high;
  for (const s of [1, -1]) {
    block(g, [long, runner.wide, runner.high], STEEL(), 0, (s * apart) / 2, 0);
    for (const x of feet) {
      block(g, [posts.wide, posts.wide, top - PAD.high - up], STEEL(), x, s * aside, up);
      block(g, [PAD.wide, PAD.wide, PAD.high], RUBBER(), x, s * aside, top - PAD.high);
    }
  }
  for (const x of [end, feet[0], ...(feet[0] - feet[1] > 4 * PAD.wide ? [0] : []), feet[1], -end]) block(g, [BAR.wide, apart - runner.wide, BAR.high], STEEL(), x, 0, BAR.low);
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
