/** Draws goods by what they are and what has been done to them; goods that look alike share their shape. */
import * as THREE from 'three';
import { GOODS, type Good, type LooseId, isLoose } from '../../../core/site/goods';
import { BEGUN } from '../../../core/site/machines/cnc/tended';
import { isWhole, productIn } from '../../../core/site/products/all';
import { inOrder } from '../../../core/site/products/steps';
import { drawParcel } from '../parcels/draw';
import { drawPart } from '../products/draw';
import { drawRiding } from '../products/skid';
import { block, drum, merged } from '../shapes';
import { drawCarton } from './carton';
import { RAW } from './metal';
import { milled } from './milled';
import { pressed } from './pressed';
import { drawTote } from './tote';
import { turned } from './turned';

type DrawGood = (size: Good['size'], done: readonly string[], to: string) => THREE.Group;
/** What there is to see of a good. */
type Seen = Pick<Good, 'what' | 'done'> & Partial<Pick<Good, 'size' | 'to'>>;

const blank: DrawGood = (size, done) => {
  if (done.includes('milled') || done.includes(BEGUN)) return milled(size);
  if (done.includes('pressed')) return pressed(size);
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

const DRAWN: Record<LooseId, DrawGood> = { carton: drawCarton, box: drawCarton, tote: (size) => drawTote(size), blank, bar: roundBar, parcel: (size, _, to) => drawParcel(size, to) };

const kept = new Map<string, THREE.Group>();

/** What it looks like now, as a key: goods with the same one look the same. */
export const lookOf = ({ what, done, to, size }: Seen): string => [what, ...(what === 'parcel' ? [to, size?.[2]] : []), ...(isWhole(what) ? inOrder(productIn(what), done) : done)].join(' ');

export function drawGood({ what, done, to = '', size }: Seen): THREE.Group {
  if (!isLoose(what)) return isWhole(what) ? drawRiding(what, done) : drawPart(what, done);
  const look = lookOf({ what, done, to, size });
  if (!kept.has(look)) {
    const g = merged(DRAWN[what]([...(size ?? GOODS[what].size)], done, to));
    g.traverse((o) => (o.userData.shared = true));
    kept.set(look, g);
  }
  return kept.get(look)!.clone();
}
