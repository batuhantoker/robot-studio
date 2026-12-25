/** Draws a safety sign: a thin metal plate with its picture, held on a pole or by a wall. */
import * as THREE from 'three';
import { OFF, POLE, type SignSet, plateOf, poleOf } from '../../../core/site/building/sign';
import type { Draw } from '../drawing';
import { PAINT, once, picture } from '../paints';
import { block, drum, merged } from '../shapes';
import { EDGES, PICTOGRAMS } from './parts/pictograms';
import { plate } from './parts/post';

const THICK = 0.003, PIXELS = 512;

/** Its film throws light back, so that it can be read in the shade too. */
const face = (what: string, ratio: number): THREE.MeshStandardMaterial => once(`sign ${what}`, () => {
  const map = picture(`sign ${what}`, PIXELS, Math.round(PIXELS * ratio), (g) => {
    g.scale(PIXELS / 100, PIXELS / 100);
    PICTOGRAMS[what](g);
  });
  return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
});

/** From a drawing in x and y to one that stands upright and is seen from +x. */
const upright = <G extends THREE.BufferGeometry>(g: G): G => g.rotateX(Math.PI / 2).rotateZ(Math.PI / 2);

export const drawSign: Draw<SignSet> = ({ set }) => {
  const group = new THREE.Group(), [wide, high] = plateOf(set), pole = set.on !== 'wall', back = pole ? OFF.pole : OFF.wall;
  const shape = new THREE.Shape(EDGES[set.what].map(([x, y]) => new THREE.Vector2((x / 100 - 0.5) * wide, high / 2 - (y / 100) * wide)));
  const metal = new THREE.Mesh(upright(new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false })), PAINT.alu());
  const flat = new THREE.ShapeGeometry(shape), uv = flat.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / wide + 0.5, uv.getY(i) / high + 0.5);
  const shown = new THREE.Mesh(upright(flat), face(set.what, high / wide));
  metal.position.set(back, 0, set.height);
  shown.position.set(back + THICK + 0.0005, 0, set.height);
  metal.castShadow = metal.receiveShadow = shown.receiveShadow = true;
  group.add(metal, shown);
  if (!pole) {
    for (const y of [-1, 1]) for (const z of [-1, 1]) block(group, [OFF.wall, 0.02, 0.02], PAINT.steel(), OFF.wall / 2, y * wide * 0.2, set.height + z * high * 0.2 - 0.01);
    return { group: merged(group) };
  }
  const top = poleOf(set);
  drum(group, POLE / 2, top - 0.008, PAINT.alu(), 0, 0, 0, POLE / 2, 28);
  drum(group, POLE / 2 + 0.001, 0.01, PAINT.plastic(), 0, 0, top - 0.01, POLE / 2 - 0.002, 28);
  drum(group, POLE / 2 + 0.006, 0.02, PAINT.steel(), 0, 0, 0.01, POLE / 2 + 0.001, 28);
  for (const z of [set.height - 0.32 * high, set.height - 0.02 * high]) {
    drum(group, POLE / 2 + 0.003, 0.025, PAINT.steel(), 0, 0, z, POLE / 2 + 0.003, 28);
    block(group, [0.014, 0.05, 0.025], PAINT.steel(), POLE / 2 + 0.003, 0, z);
  }
  plate(group, [0.16, 0.16, 0.01], [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x * 0.057, y * 0.057]), PAINT.plastic());
  return { group: merged(group) };
};
