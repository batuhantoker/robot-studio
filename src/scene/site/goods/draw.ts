/** Draws goods by what they are and what has been done to them; goods that look alike share their shape. */
import * as THREE from 'three';
import { GOODS, type Good, type GoodId } from '../../../core/site/goods';
import { BEGUN } from '../../../core/site/machines/cnc/tended';
import { PAINT } from '../paints';
import { block, drum, merged } from '../shapes';
import { RAW } from './metal';
import { milled } from './milled';
import { turned } from './turned';

type DrawGood = (size: Good['size'], done: readonly string[]) => THREE.Group;

const carton: DrawGood = ([l, w, h]) => {
  const g = new THREE.Group();
  block(g, [l, w, h], PAINT.card());
  block(g, [l * 1.002, 0.05, 0.001], PAINT.tape(), 0, 0, h);
  for (const x of [-1, 1]) block(g, [0.001, 0.05, 0.06], PAINT.tape(), (x * l) / 2, 0, h - 0.06);
  block(g, [0.001, w * 0.4, h * 0.36], PAINT.panel(), l / 2, w * 0.18, h * 0.3);
  return g;
};

const tote: DrawGood = ([l, w, h]) => {
  const g = new THREE.Group(), wall = 0.012, m = PAINT.blue();
  block(g, [l - 0.03, w - 0.03, wall], m);
  for (const s of [-1, 1]) {
    block(g, [l - 0.02, wall, h], m, 0, s * (w / 2 - 0.016));
    block(g, [wall, w - 0.02, h], m, s * (l / 2 - 0.016), 0);
    block(g, [l, 0.022, 0.018], m, 0, s * (w / 2 - 0.011), h - 0.018);
    block(g, [0.022, w, 0.018], m, s * (l / 2 - 0.011), 0, h - 0.018);
  }
  return g;
};

const blank: DrawGood = (size, done) => {
  if (done.includes('milled') || done.includes(BEGUN)) return milled(size);
  const g = new THREE.Group();
  block(g, size, RAW());
  return g;
};

const roundBar: DrawGood = ([d, , h], done) => {
  if (done.includes('turned') || done.includes(BEGUN)) return turned();
  const g = new THREE.Group();
  drum(g, d / 2, h, RAW(), 0, 0, 0, d / 2, 64);
  return g;
};

const DRAWN: Record<GoodId, DrawGood> = { carton, box: carton, tote, blank, bar: roundBar };

const kept = new Map<string, THREE.Group>();

/** What it looks like now, as a key: goods with the same one look the same. */
export const lookOf = ({ what, done }: Pick<Good, 'what' | 'done'>): string => [what, ...done].join(' ');

export function drawGood(good: Pick<Good, 'what' | 'done'>): THREE.Group {
  const look = lookOf(good);
  if (!kept.has(look)) {
    const g = merged(DRAWN[good.what]([...GOODS[good.what].size], good.done));
    g.traverse((o) => (o.userData.shared = true));
    kept.set(look, g);
  }
  return kept.get(look)!.clone();
}
