/** Parts of machines as one mesh each, in the light of the lamps in there, and surfaces that change while they are looked at. */
import * as THREE from 'three';
import { FULL, type Look, lookOf, mixed, mixedShape } from '../../mixed';
import { once, paint } from '../../paints';

/** The same paint in the light of the lamps inside a machine, which no light of the scene stands for. */
export const lit = (m: THREE.MeshStandardMaterial, glow = 0.2): THREE.MeshStandardMaterial => once(`${m.uuid} lit ${glow}`, () => {
  const c = m.clone();
  c.emissive.copy(m.color);
  c.emissiveIntensity = glow;
  return c;
});

/** Castings inside a machine. */
export const CAST = (): THREE.MeshStandardMaterial => lit(paint('#6d7781', 0.5, 0.2), 0.2);

/** The lamps in there. */
export const LAMP = (): THREE.MeshStandardMaterial => once('machine lamp', () => new THREE.MeshStandardMaterial({ color: '#f4f8ff', emissive: '#f4f8ff', emissiveIntensity: 1.6 }));

const shapes = new Map<string, THREE.BufferGeometry>();

/** What `build` puts into a group, as one mesh. Machines that name the same `key` share its shape. */
export function fused(key: string, build: (into: THREE.Group) => void): THREE.Mesh {
  if (!shapes.has(key)) {
    const root = new THREE.Group(), parts: THREE.Mesh[] = [];
    build(root);
    root.updateMatrixWorld(true);
    root.traverse((o) => void ((o as THREE.Mesh).isMesh && parts.push(o as THREE.Mesh)));
    shapes.set(key, mixedShape(parts));
    for (const { geometry } of parts) geometry.dispose();
  }
  const mesh = new THREE.Mesh(shapes.get(key), mixed());
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.shared = true;
  return mesh;
}

/** A surface whose corners are moved and painted while it is looked at. */
export interface Skin {
  mesh: THREE.Mesh;
  place: THREE.BufferAttribute;
  normal: THREE.BufferAttribute;
  paint(corner: number, m: THREE.MeshStandardMaterial): void;
  /** The same by numbers from 0 to 1: red, green and blue as light adds up, how rough and how metallic. */
  tint(corner: number, look: readonly number[]): void;
  /** Its corners have changed: their paint, and unless it is said that they haven't `moved` where they are. */
  changed(moved?: boolean): void;
}

export function skin(corners: number, index: number[], normals: number[], round = false): Skin {
  const g = new THREE.BufferGeometry(), place = new THREE.BufferAttribute(new Float32Array(corners * 3), 3), normal = new THREE.Float32BufferAttribute(normals, 3);
  const [color, finish] = [0, 1].map(() => new THREE.BufferAttribute(new Uint16Array(corners * 4).fill(FULL), 4, true)), all = [place, color, finish, ...(round ? [normal] : [])];
  g.setIndex(index).setAttribute('position', place).setAttribute('normal', normal).setAttribute('color', color).setAttribute('finish', finish);
  for (const a of all) a.setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.Mesh(g, mixed(round ? 'round' : 'sloped')), paints = new Map<THREE.Material, Look>();
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {
    mesh,
    place,
    normal,
    paint(corner, m) {
      if (!paints.has(m)) paints.set(m, lookOf(m));
      const p = paints.get(m)!;
      color.array.set(p.color, corner * 4);
      finish.array.set(p.finish, corner * 4);
    },
    tint(corner, [r, g, b, rough, metal]) {
      color.setXYZ(corner, r, g, b);
      finish.setXYZ(corner, rough, metal, 0);
    },
    changed: (moved = true) => (moved ? all : [color, finish]).forEach((a) => (a.needsUpdate = true)),
  };
}
