/** Draws one place of a line where something is built: its rollers, and between them the pins that hold a skid where it stops. */
import * as THREE from 'three';
import { type PlaceMemory, type PlaceSet, longOf, stopsOf } from '../../../core/site/line/places/place';
import { LINE } from '../../../core/site/line/places/size';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { block, drum, merged, moving } from '../shapes';
import { bed } from './bed';

/** So far from the middle of a unit its pins are, and so far they go up (m). */
const PINS = 0.95, UP = 0.07;

export const drawPlace: Draw<PlaceSet, PlaceMemory> = ({ set }) => {
  const group = new THREE.Group(), ran = bed(group, longOf(set)), pins = moving(new THREE.Group());
  for (const x of stopsOf(set)) for (const e of [1, -1]) {
    block(group, [0.2, 0.24, 0.1], PAINT.yellow(), x + e * PINS, 0, LINE.high - 0.19);
    drum(pins, 0.022, 0.12, PAINT.steel(), x + e * PINS, 0, LINE.high - 0.19, 0.016, 16);
  }
  group.add(merged(pins));
  return {
    group: merged(group),
    pose({ ran: m, stands }) {
      ran(m);
      pins.position.z = stands ? UP : 0;
    },
  };
};
