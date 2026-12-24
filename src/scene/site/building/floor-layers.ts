/** What lies flat on the floor, and in which order it is painted: nothing there has a height to fight over from far away. */
import type * as THREE from 'three';

/**
 * Between the studio's own floor, whose grid is painted at -2, and what catches the shadows on it, which comes at -1 and
 * so darkens these like the floor around them. They catch none themselves.
 */
export const LAYER = { slab: -1.6, area: -1.4, lane: -1.3 } as const;

/** Painted over what is below and behind all that stands on the floor. */
export const onFloor = <M extends THREE.Material>(m: M): M =>
  Object.assign(m, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
