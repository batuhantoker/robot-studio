/** The shapes that robots are drawn from as a whole. Two of a kind have the same ones: they are made once, and go with the last robot that has them. */
import * as THREE from 'three';
import { Digest } from '../../../core/math/random/digest';
import { together, weld } from './weld';

/** One of the meshes that are drawn as one: which part of the robot it is, and what is left of its size and side once that is where it belongs. */
export interface Piece {
  part: number;
  shape: THREE.BufferGeometry;
  by: THREE.Matrix4;
}

export interface Shape {
  all: THREE.BufferGeometry;
  /** Round each piece, in the frame of its part. */
  boxes: readonly THREE.Box3[];
}

const known = new Map<string, Shape & { users: number }>();

function digestOf(pieces: readonly Piece[]): string {
  const digest = new Digest();
  for (const { part, shape: { index, attributes: { position, normal } }, by } of pieces) {
    digest.add([part, ...by.elements]).keep(position.array).keep(normal.array);
    if (index) digest.keep(index.array);
  }
  return digest.text;
}

function made(pieces: readonly Piece[]): Shape {
  const all = pieces.map(({ part, shape, by }) => ({ part, of: weld(shape, by) }));
  return { all: together(all), boxes: all.map(({ of }) => new THREE.Box3().setFromArray(of.place as unknown as number[])) };
}

export function borrowed(pieces: readonly Piece[]): Shape {
  const key = digestOf(pieces), shape = known.get(key) ?? { ...made(pieces), users: 0 };
  shape.users++;
  known.set(key, shape);
  return shape;
}

export function returned(shape: Shape): void {
  for (const [key, one] of known) {
    if (one.all !== shape.all || --one.users) continue;
    known.delete(key);
    one.all.dispose();
  }
}
