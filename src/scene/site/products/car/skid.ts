/** Draws a car on its skid: two runners joined by cross bars, and four posts that the body stands on. */
import * as THREE from 'three';
import { BODY, SKID } from '../../../../core/site/products/car/skid';
import { paint } from '../../paints';
import { block, merged } from '../../shapes';
import { drawCar } from './draw';

/** Cross bars: how wide and how high, and where they are (m). */
const BAR = { wide: 0.06, high: 0.06, at: [2.05, 0.95, 0, -0.95, -2.05] };
/** What a post ends in, under the body. */
const PAD = { wide: 0.12, high: 0.025 };

const STEEL = () => paint('#5b6168', 0.55, 0.6);
const RUBBER = () => paint('#23262a', 0.85);

let kept: THREE.Group | null = null;

function skid(): THREE.Group {
  if (kept) return kept.clone();
  const g = new THREE.Group(), { long, apart, runner, posts } = SKID, up = runner.high;
  for (const s of [1, -1]) {
    block(g, [long, runner.wide, runner.high], STEEL(), 0, (s * apart) / 2, 0);
    for (const x of posts.at) {
      block(g, [posts.wide, posts.wide, posts.high - PAD.high], STEEL(), x, (s * apart) / 2, up);
      block(g, [PAD.wide, PAD.wide, PAD.high], RUBBER(), x, (s * apart) / 2, up + posts.high - PAD.high);
    }
  }
  for (const x of BAR.at) block(g, [BAR.wide, apart - runner.wide, BAR.high], STEEL(), x, 0, 0.02);
  kept = merged(g);
  kept.traverse((o) => (o.userData.shared = true));
  return kept.clone();
}

/** With its underside at 0. */
export function drawRiding(done: readonly string[]): THREE.Group {
  const g = new THREE.Group(), car = drawCar(done);
  car.position.z = BODY;
  g.add(skid(), car);
  return g;
}
