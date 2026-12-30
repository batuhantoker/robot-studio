/** Draws goods by what they are and what has been done to them; goods that look alike share their shape. */
import * as THREE from 'three';
import type { Good } from '../../../core/site/goods';
import { likeOf, looseOf } from '../../../core/site/loose/all';
import { COLORS, type LooseId } from '../../../core/site/loose/ready';
import { BEGUN } from '../../../core/site/machines/cnc/tended';
import { isWhole, productIn } from '../../../core/site/products/all';
import { inOrder } from '../../../core/site/products/steps';
import { drawParcel } from '../parcels/draw';
import { drawPart } from '../products/draw';
import { freed, keep } from '../products/kept';
import { drawRiding } from '../products/skid';
import { block, drum, merged } from '../shapes';
import { drawCarton } from './carton';
import { RAW } from './metal';
import { milled } from './milled';
import { Pieces } from './pieces';
import { pressed } from './pressed';
import { drawTote } from './tote';
import { turned } from './turned';

type DrawGood = (size: Good['size'], done: readonly string[], to: string, color?: string) => THREE.Group;
/** What there is to see of a good. */
type Seen = Pick<Good, 'what' | 'done'> & Partial<Pick<Good, 'size' | 'to'>>;

const blank: DrawGood = (size, done, _, color) => {
  if (done.includes('milled') || done.includes(BEGUN)) return milled(size);
  if (done.includes('pressed')) return pressed(size);
  if (color) return new THREE.Group().add(new Pieces().box(size, color).mesh(0.6));
  const g = new THREE.Group();
  block(g, size, RAW());
  return g;
};

/** In a color of its own it is painted around, like a can, and its ends stay bare. */
const roundBar: DrawGood = ([d, , h], done, _, color) => {
  if (done.includes('turned') || done.includes(BEGUN)) return turned();
  const g = new THREE.Group(), end = Math.min(0.012, 0.06 * h), upright = (r: number, high: number) => new THREE.CylinderGeometry(r, r, high, 64).rotateX(Math.PI / 2).translate(0, 0, h / 2);
  if (color) return g.add(new Pieces().add(upright(d / 2 - end / 3, h), COLORS.bar).add(upright(d / 2, h - 2 * end), color).mesh(0.6));
  drum(g, d / 2, h, RAW(), 0, 0, 0, d / 2, 64);
  return g;
};

const DRAWN: Record<LooseId, DrawGood> = { carton: drawCarton, box: drawCarton, tote: (size, _, __, color) => drawTote(size, color), blank, bar: roundBar, parcel: (size, _, to, color) => drawParcel(size, to, color) };

/** What it looks like now, as a key: goods with the same one look the same. */
export const lookOf = ({ what, done, to, size }: Seen): string => [what, ...(likeOf(what) === 'parcel' ? [to, size?.[2]] : []), ...(isWhole(what) ? inOrder(productIn(what), done) : done)].join(' ');

export function drawGood({ what, done, to = '', size }: Seen): THREE.Group {
  const loose = looseOf(what);
  if (!loose) return isWhole(what) ? drawRiding(what, done) : drawPart(what, done);
  return keep(what, lookOf({ what, done, to, size }), () => {
    const g = merged(DRAWN[loose.like]([...(size ?? loose.size)], done, to, loose.color));
    g.traverse((o) => (o.userData.shared = true));
    return g;
  }, freed).clone();
}
