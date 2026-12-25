/** Ink outlines on creased edges so pale parts read against the light studio. */
import * as THREE from 'three';
import { partOf } from '../../cad/common/part';
import { creasedEdges } from './creases';

/** Procedural parts are clean; scanned/decimated CAD needs a sharper crease and a smaller budget. */
const POLICY = {
  procedural: { angle: 35, maxTriangles: 90_000 },
  cad: { angle: 55, maxTriangles: 30_000 },
};

/** A robot is inked again each time it changes hands. */
const found = new WeakMap<THREE.BufferGeometry, { angle: number; edges: THREE.BufferGeometry }>();

function creases(geometry: THREE.BufferGeometry, angle: number): THREE.BufferGeometry {
  const was = found.get(geometry), is = was?.angle === angle ? was : { angle, edges: creasedEdges(geometry, angle) };
  found.set(geometry, is);
  return is.edges;
}

export function addInk(root: THREE.Object3D, kind: keyof typeof POLICY = 'procedural'): THREE.LineSegments[] {
  const { angle, maxTriangles } = POLICY[kind];
  // Each robot's own: a section clips it.
  const ink = new THREE.LineBasicMaterial({ color: '#16181b', transparent: true, opacity: 0.28 });
  const lines: THREE.LineSegments[] = [];
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    const layer = partOf(m)?.layer;
    if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && layer && layer !== 'kinematic' && layer !== 'cable') meshes.push(m);
  });
  for (const mesh of meshes) {
    const tris = (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
    if (tris > maxTriangles) continue;
    const line = new THREE.LineSegments(creases(mesh.geometry, angle), ink);
    line.raycast = () => {};
    mesh.add(line);
    lines.push(line);
  }
  return lines;
}
