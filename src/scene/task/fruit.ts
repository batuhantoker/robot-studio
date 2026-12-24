/** A tomato, or a pumpkin for hands that size: a lobed body with a dent where the stalk sits. */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../core/math/linear/vec';
import { matte } from './paint';

interface Skin {
  lobes: number;
  /** How deep the creases between them are, and how sharp. */
  crease: number;
  sharp: number;
  color: string;
  gloss: number;
}

const TOMATO: Skin = { lobes: 6, crease: 0.045, sharp: 0.8, color: '#c5301d', gloss: 0.8 };
const PUMPKIN: Skin = { lobes: 11, crease: 0.12, sharp: 0.45, color: '#d8741a', gloss: 0.15 };

/** Height of the skin over the middle, `u` of the way from the axis to the widest part, for a body of half height 1. */
const crown = (u: number) => Math.sqrt(Math.max(1 - u * u, 0)) - 0.3 * Math.exp(-((u / 0.3) ** 2));

function body([x, y, z]: Vec3, { lobes, crease, sharp }: Skin): THREE.BufferGeometry {
  const ball = new THREE.SphereGeometry(1, 96, 48).rotateX(Math.PI / 2).deleteAttribute('uv').deleteAttribute('normal');
  const g = mergeVertices(ball, 1e-5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = Math.hypot(p.getX(i), p.getY(i)), up = p.getZ(i) >= 0, turn = Math.atan2(p.getY(i), p.getX(i));
    const k = 1 - crease * (1 - Math.abs(Math.sin((lobes * turn) / 2)) ** sharp) * Math.min(1, 2.5 * u);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, up ? crown(u) : 0.93 * p.getZ(i));
  }
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!, size = max.clone().sub(min);
  g.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2).scale(x / size.x, y / size.y, z / size.z);
  g.computeVertexNormals();
  return g;
}

/** Five leaves that lie on the tomato around its stalk, their ends lifted. */
function leaves([x, , z]: Vec3): THREE.BufferGeometry {
  const one = new THREE.PlaneGeometry(1, 1, 4, 10), p = one.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5, u = 0.68 * t, wide = 0.2 * Math.sin(Math.PI * Math.min(0.12 + 0.9 * t, 1));
    p.setXYZ(i, (x / 2) * u, (x / 2) * wide * p.getX(i), (z / 2) * (1.05 * crown(u) + 0.05 + 0.16 * t ** 3 + 0.05 * Math.abs(p.getX(i))));
  }
  return mergeGeometries([0, 1, 2, 3, 4].map((i) => one.clone().rotateZ((i * 2 * Math.PI) / 5 + 0.3 * (i % 2))));
}

/** A stalk that leans a little, `wide` at its foot. */
function stalk(wide: number, tall: number, foot: number, sides: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.62 * wide, wide, tall, sides, 4).translate(0, tall / 2, 0).rotateX(Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.35 * wide * (p.getZ(i) / tall) ** 2);
  return g.translate(0, 0, foot);
}

function painted(size: Vec3, skin: Skin, green: THREE.BufferGeometry[], leaf: string): THREE.Mesh[] {
  const flesh = matte(skin.color, 0.42), stem = matte(leaf, 0.75);
  flesh.clearcoat = skin.gloss;
  flesh.clearcoatRoughness = 0.3;
  stem.side = THREE.DoubleSide;
  green.forEach((g) => g.computeVertexNormals());
  return [new THREE.Mesh(body(size, skin), flesh), new THREE.Mesh(mergeGeometries(green), stem)];
}

export const tomato = (size: Vec3) => painted(size, TOMATO, [leaves(size), stalk(0.05 * size[0], 0.22 * size[2], 0.36 * size[2], 10)], '#4f7d36');
export const pumpkin = (size: Vec3) => painted(size, PUMPKIN, [stalk(0.075 * size[0], 0.34 * size[2], 0.33 * size[2], 7)], '#75713f');
