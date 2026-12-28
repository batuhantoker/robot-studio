/** One mesh out of many: every corner keeps the colour, roughness, metalness and glow of its paint, so a machine of ten paints costs one draw. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { once, paint } from '../../paints';

/** The most a paint can glow: what 1 stands for in a corner's finish. */
const GLOW = 4;

/** `skin` for one that lies on another shape, drawn a hair nearer: `sloped` where it is shaded by its slopes, `round` where by its normals. */
const mixed = (skin?: 'sloped' | 'round') => once(`mixed ${skin}`, () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: skin === 'sloped', polygonOffset: !!skin, polygonOffsetFactor: 0, polygonOffsetUnits: -8 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 finish;\nvarying vec3 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFinish;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = diffuseColor.rgb * vFinish.z * ${GLOW.toFixed(1)};`);
  };
  return m;
});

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

/** What a corner keeps of a paint: its colour, and how rough, metallic and bright it is. */
function kept({ color: c, roughness, metalness, emissive, emissiveIntensity }: THREE.MeshStandardMaterial): { color: number[]; finish: number[] } {
  const all = (v: number[]) => v.map((x) => Math.round(Math.min(1, x) * 65535));
  return { color: all([c.r, c.g, c.b]), finish: all([roughness, metalness, emissive.getHex() ? emissiveIntensity / GLOW : 0]) };
}

function painted(mesh: THREE.Mesh): THREE.BufferGeometry {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone(), n = g.attributes.position.count;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  for (const [name, v] of Object.entries(kept(mesh.material as THREE.MeshStandardMaterial))) g.setAttribute(name, new THREE.BufferAttribute(new Uint16Array(n * 3).map((_, i) => v[i % 3]), 3, true));
  return g.applyMatrix4(mesh.matrixWorld);
}

const shapes = new Map<string, THREE.BufferGeometry>();

/** What `build` puts into a group, as one mesh. Machines that name the same `key` share its shape. */
export function fused(key: string, build: (into: THREE.Group) => void): THREE.Mesh {
  if (!shapes.has(key)) {
    const root = new THREE.Group(), parts: THREE.BufferGeometry[] = [];
    build(root);
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      parts.push(painted(o as THREE.Mesh));
      (o as THREE.Mesh).geometry.dispose();
    });
    shapes.set(key, mergeGeometries(parts));
    parts.forEach((g) => g.dispose());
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
  const [color, finish] = [0, 1].map(() => new THREE.BufferAttribute(new Uint16Array(corners * 3), 3, true)), all = [place, color, finish, ...(round ? [normal] : [])];
  g.setIndex(index).setAttribute('position', place).setAttribute('normal', normal).setAttribute('color', color).setAttribute('finish', finish);
  for (const a of all) a.setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.Mesh(g, mixed(round ? 'round' : 'sloped')), paints = new Map<THREE.Material, ReturnType<typeof kept>>();
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {
    mesh,
    place,
    normal,
    paint(corner, m) {
      if (!paints.has(m)) paints.set(m, kept(m));
      const p = paints.get(m)!;
      color.array.set(p.color, corner * 3);
      finish.array.set(p.finish, corner * 3);
    },
    tint(corner, [r, g, b, rough, metal]) {
      color.setXYZ(corner, r, g, b);
      finish.setXYZ(corner, rough, metal, 0);
    },
    changed: (moved = true) => (moved ? all : [color, finish]).forEach((a) => (a.needsUpdate = true)),
  };
}
