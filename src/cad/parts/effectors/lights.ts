/** The lamps on a tool. Green on its housing: the studio's overlays are red, and a red mark on a tool reads as one of them. */
import type * as THREE from 'three';
import { part } from '../../common/part';
import type { MaterialSet } from '../../materials/library';
import { block, torusAbout } from '../shapes/blocks';

const GREEN = '#3fae6a', BLUE = '#6fb2ff';

function lamp(geometry: THREE.BufferGeometry, mats: MaterialSet, label: string, explode: THREE.Vector3, color = GREEN): THREE.Mesh {
  const mesh = part(geometry, mats, 'accent', { label, layer: 'sensor', explode }), lit = mats.get('accent').clone();
  lit.color.set(color);
  lit.emissive.set(color);
  mesh.material = lit;
  return mesh;
}

/** `at` and `wide` in tool sizes, on a face looking along +z. */
export const statusLight = (mats: MaterialSet, s: number, at: THREE.Vector3, wide: number, explode: THREE.Vector3) =>
  lamp(block(wide * s, 0.06 * s, 0.04 * s).translate(at.x * s, at.y * s, at.z * s), mats, 'Status LED', explode);

/** All round a housing of `radius`, in tool sizes. */
export const statusRing = (mats: MaterialSet, s: number, radius: number, y: number, explode: THREE.Vector3) =>
  lamp(torusAbout('y', radius * s, 0.035 * s).translate(0, y * s, 0), mats, 'Status ring', explode);

/** Round a lens, in the light that it sees by. */
export const lensLight = (mats: MaterialSet, ring: THREE.BufferGeometry, explode: THREE.Vector3) => lamp(ring, mats, 'Ring light', explode, BLUE);

/** Bright while the tool holds or works. */
export const lightUp = (mesh: THREE.Mesh, on: boolean) => void ((mesh.material as THREE.MeshPhysicalMaterial).emissiveIntensity = on ? 1.4 : 0.1);
