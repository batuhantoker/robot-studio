/** A block as the mill leaves it: sawn below, above it a machined outline with a pocket, a bore and four holes. */
import * as THREE from 'three';
import type { Good } from '../../../core/site/goods';
import { PART } from '../../../core/site/machines/mill/milling';
import { rounded, sheet } from '../machines/cnc/plates';
import { block } from '../shapes';
import { CUT, RAW } from './metal';

/** So thin that only its top is seen. */
const SKIN = 0.00005;

export function milled([l, w]: Good['size']): THREE.Group {
  const g = new THREE.Group(), { ledge, top, outline: o, pocket: p, bore, hole } = PART;
  block(g, [l, w, ledge - SKIN], RAW());
  block(g, [l, w, SKIN], CUT(), 0, 0, ledge - SKIN);
  const body = (inner: THREE.Path, from: number, to: number, edge: number) => {
    const shape = rounded(new THREE.Shape(), [-o.l, o.l], [-o.w, o.w], o.r);
    shape.holes.push(inner);
    for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) shape.holes.push(new THREE.Path().absarc(i * hole.l, j * hole.w, hole.r, 0, 2 * Math.PI, true));
    const m = sheet(g, 'z', shape, [from, to], CUT(), edge, 10);
    m.castShadow = m.receiveShadow = true;
  };
  body(new THREE.Path().absarc(0, 0, bore, 0, 2 * Math.PI, true), ledge, p.floor, 0);
  body(rounded(new THREE.Path(), [-p.l, p.l], [-p.w, p.w], p.r), p.floor - 0.0006, top, 0.0006);
  return g;
}
