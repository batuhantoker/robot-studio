/**
 * What is drawn on each body of a robot, so that other robots stop before it. Noted while it is built, in one
 * piece: no exploded, cut or isolated view gets into it. Only a gripper's jaws are read where they are.
 */
import * as THREE from 'three';
import { chainFrames, zeroPose } from '../../core/chain/kinematics/frames';
import type { Chain } from '../../core/chain/model/types';
import { cover } from '../../core/collision/pieces/cover';
import { type MeshData, type PlacedMesh, type Surface, join } from '../../core/collision/pieces/surface';
import type { BodyShape } from '../../core/collision/shape';
import { Digest } from '../../core/math/random/digest';
import { matrixOf, transformOf } from '../common/orient';
import { partOf } from '../common/part';
import { swept } from '../parts/wheels/swept';
import type { Slot } from './spec/slots';
import { moduleOf } from './types';

export interface DrawnPart extends Pick<BodyShape, 'body' | 'on'>, Pick<PlacedMesh, 'places'> {
  module: string;
  /** Round already, so it stays out of the shapes of what carries it. */
  wheel?: boolean;
  /** Read only once a second robot shares the stage. */
  mesh: () => MeshData;
}

/** A group that rides a body, by MuJoCo's number; `place` takes the group's frame to the body's. */
export interface Carrier {
  group: THREE.Object3D;
  body: number;
  place?: THREE.Matrix4;
}

/** The model that checks a slotted robot for contact has a body per chain joint, after the world. */
export function slotCarriers(slots: Slot[], chain: Chain): Carrier[] {
  const f = chainFrames(chain, zeroPose(chain));
  return slots.map(({ group, frame, body }) => {
    const carrier = body < 0 ? new THREE.Matrix4() : matrixOf(f.frames[body]);
    return { group, body: body + 1, place: carrier.invert().multiply(matrixOf(frame(f))) };
  });
}

const meshOf = ({ index, attributes: { position } }: THREE.BufferGeometry): MeshData => ({ vertices: position.array, faces: index?.array });

/** Bolts are one mesh drawn many times. */
function copies(mesh: THREE.Mesh, at: THREE.Matrix4): number[][] {
  const { isInstancedMesh, count } = mesh as THREE.InstancedMesh, m = new THREE.Matrix4();
  if (!isInstancedMesh) return [at.elements];
  return Array.from({ length: count }, (_, i) => {
    (mesh as THREE.InstancedMesh).getMatrixAt(i, m);
    return m.premultiply(at).toArray();
  });
}

const meshesOf = (parts: DrawnPart[]): PlacedMesh[] => parts.map(({ mesh, places }) => ({ mesh: mesh(), places }));
const surfaceOf = (parts: DrawnPart[]): Surface => join(meshesOf(parts));

const UNSTRETCHED = new THREE.Vector3(1, 1, 1);

/** All solids in these groups; what `gives` way counts as it is when it isn't stretched. `sources` holds leaner copies of some geometries, to be read in their stead. */
export function drawnParts(carriers: Carrier[], sources = new Map<THREE.BufferGeometry, () => MeshData>()): DrawnPart[] {
  return carriers.flatMap(({ group, body, place = new THREE.Matrix4() }) => {
    const parts: DrawnPart[] = [];
    const visit = (o: THREE.Object3D, from: THREE.Matrix4, on?: BodyShape['on']): void => {
      if (!o.visible) return;
      o.updateMatrix();
      const { moves, spin, gives } = o.userData, at = moves ? new THREE.Matrix4() : from.clone().multiply(gives ? new THREE.Matrix4().compose(o.position, o.quaternion, UNSTRETCHED) : o.matrix);
      if (moves) on = () => (o.updateMatrix(), transformOf(from.clone().multiply(o.matrix)));
      const add = (places: number[][], mesh: () => MeshData, wheel = false) => parts.push({ body, on, module: moduleOf(o) ?? '', wheel, places, mesh });
      if (spin) {
        const wheel = drawnParts([{ group: o, body }], sources);
        return void add([at.elements], () => meshOf(swept(surfaceOf(wheel).points)), true);
      }
      const mesh = o as THREE.Mesh, { geometry } = mesh, layer = partOf(o)?.layer;
      if (mesh.isMesh && layer && layer !== 'kinematic') add(copies(mesh, at), sources.get(geometry) ?? (() => meshOf(geometry)));
      o.children.forEach((c) => visit(c, at, on));
    };
    group.children.forEach((c) => visit(c, place));
    return parts;
  });
}

/** So many kinds of robots are kept in mind, those that came last. */
const KINDS = 24;
const known = new Map<string, Float32Array[][]>();

/** What covers each of these, worked out once for all robots that are drawn alike. */
function covered(all: PlacedMesh[][]): Float32Array[][] {
  const digest = new Digest();
  for (const some of all) for (const { mesh: { vertices, faces }, places } of some) {
    digest.add([some.length, places.length, faces ? 1 : 0]).keep(vertices);
    if (faces) digest.keep(faces);
    for (const at of places) digest.add(at);
  }
  const key = digest.text, pieces = known.get(key) ?? cover(all.map(join));
  known.delete(key);
  known.set(key, pieces);
  if (known.size > KINDS) known.delete([...known.keys()][0]);
  return pieces;
}

/** Convex shapes that cover the parts, each with the name `label` has for its module. */
export function bodyShapes(parts: DrawnPart[], label: (module: string) => string): BodyShape[] {
  const groups: DrawnPart[][] = [];
  for (const p of parts) {
    const own = p.wheel ? null : groups.find(([g]) => !g.wheel && g.body === p.body && g.on === p.on && g.module === p.module);
    if (own) own.push(p);
    else groups.push([p]);
  }
  const pieces = covered(groups.map(meshesOf));
  return groups.flatMap(([{ body, on, module }], i) => pieces[i].map((points) => ({ part: label(module), body, on, points })));
}
