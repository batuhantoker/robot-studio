/** Draws where cars come from and where they go: a closed box with a door to the line, a lamp or a counter over it. */
import * as THREE from 'three';
import { COUNTER } from '../../../core/site/belts/feeds';
import { BOX, WAY } from '../../../core/site/line/places/box';
import type { Cars } from '../../../core/site/line/places/cars';
import { LINE } from '../../../core/site/line/places/size';
import { counter } from '../belts/parts/counter';
import type { Draw } from '../drawing';
import { merged, moving } from '../shapes';
import { bed } from './bed';
import { shell } from './shell';

type Memory = Cars & { up: number; count: number };

const box = (words: string, end: 1 | -1): Draw<{ speed: number }, Memory> => () => {
  const group = new THREE.Group(), seeThrough = new THREE.Group(), ran = bed(group, LINE.pitch), lift = shell(group, seeThrough, { words, color: '#2f62a6', ends: [end], panes: false }).get(end)!;
  const count = end < 0 ? moving(new THREE.Group()) : null, number = count && counter();
  if (count && number) {
    // Seen from the line, where the finished cars come from.
    count.add(number.group);
    count.scale.setScalar(2.2);
    count.rotation.z = Math.PI / 2;
    count.position.set(end * (BOX.long / 2 - (2.2 * COUNTER.wide) / 2 - 0.05), 0, BOX.high);
    group.add(count);
  }
  return {
    group: merged(group), seeThrough,
    pose({ ran: m, up, count: n }) {
      ran(m);
      lift(Math.min(up, WAY.high));
      number?.show(n);
    },
  };
};

export const drawCarsIn = box('Cars in', 1);
export const drawCarsOut = box('Cars out', -1);
