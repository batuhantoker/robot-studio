/** Draws where units come from and where they go: a closed box with a door to the line, a lamp or a counter over it. */
import * as THREE from 'three';
import { COUNTER } from '../../../core/site/belts/feeds';
import type { Rides } from '../../../core/site/line/places/rides';
import { type LineSet, lengthOf } from '../../../core/site/line/places/size';
import { productOf } from '../../../core/site/products/all';
import { capital } from '../../../core/site/products/words';
import { counter } from '../belts/parts/counter';
import type { Draw } from '../drawing';
import { merged, moving } from '../shapes';
import { bed } from './bed';
import { boxOf, shell } from './shell';

type Memory = Rides & { up: number; count: number };

const drawEnd = (goes: string, end: 1 | -1): Draw<LineSet, Memory> => ({ set }) => {
  const group = new THREE.Group(), seeThrough = new THREE.Group(), ran = bed(group, lengthOf(set)), box = boxOf(set), words = `${capital(productOf(set.product).many)} ${goes}`;
  const lift = shell(group, seeThrough, box, { words, color: '#2f62a6', ends: [end], panes: false }).get(end)!;
  const count = end < 0 ? moving(new THREE.Group()) : null, number = count && counter();
  if (count && number) {
    // Seen from the line, where the finished units come from.
    count.add(number.group);
    count.scale.setScalar(2.2);
    count.rotation.z = Math.PI / 2;
    count.position.set(end * (box.long / 2 - (2.2 * COUNTER.wide) / 2 - 0.05), 0, box.high);
    group.add(count);
  }
  return {
    group: merged(group), seeThrough,
    pose({ ran: m, up, count: n }) {
      ran(m);
      lift(Math.min(up, box.way.high));
      number?.show(n);
    },
  };
};

export const drawLineStart = drawEnd('in', 1);
export const drawLineEnd = drawEnd('out', -1);
