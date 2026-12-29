/** One material for all that is plainly painted: every corner keeps the colour, roughness, metalness and glow of its paint, so a thing of ten paints costs one draw. */
import * as THREE from 'three';
import { isPlain, once } from './paints';

/** The most a paint can glow: what 1 stands for in a corner's finish. */
const GLOW = 4;

/** A class of its own, so that a copy of one, pale or fading, is drawn the same way. */
export class Mixed extends THREE.MeshStandardMaterial {
  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms): void {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 finish;\nvarying vec3 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFinish;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = diffuseColor.rgb * vFinish.z * ${GLOW.toFixed(1)};`);
  }
}

/** `skin` for one that lies on another shape, drawn a hair nearer: `sloped` where it is shaded by its slopes, `round` where by its normals. */
export const mixed = (skin?: 'sloped' | 'round') => once(`mixed ${skin}`, () =>
  new Mixed({ vertexColors: true, flatShading: skin === 'sloped', polygonOffset: !!skin, polygonOffsetFactor: 0, polygonOffsetUnits: -8 }));

/** All a corner keeps of a paint, 65535 for 1: its colour as light adds up, and how rough, metallic and bright it is. Both are four numbers, as graphics cards want them. */
export interface Look {
  color: number[];
  finish: number[];
}

export const FULL = 65535;
const whole = (v: number[]) => v.map((x) => Math.round(Math.min(1, x) * FULL));

export const lookOf = ({ color: c, roughness, metalness, emissive, emissiveIntensity }: THREE.MeshStandardMaterial): Look =>
  ({ color: whole([c.r, c.g, c.b, 1]), finish: whole([roughness, metalness, emissive.getHex() ? emissiveIntensity / GLOW : 0, 0]) });

const [turn, by, v] = [new THREE.Matrix3(), new THREE.Matrix4(), new THREE.Vector3()];

/** Whether it can be a part of such a shape: in a plain paint, or in this material already. */
export const canMix = (m: THREE.Material): boolean => isPlain(m) || m === mixed();

/** Meshes that can as one shape in `mixed`, in the frame that `home` leads to from the world. */
export function mixedShape(meshes: readonly THREE.Mesh[], home = new THREE.Matrix4()): THREE.BufferGeometry {
  let corners = 0, sides = 0;
  for (const { geometry: { index, attributes } } of meshes) {
    corners += attributes.position.count;
    sides += index?.count ?? attributes.position.count;
  }
  const place = new Float32Array(3 * corners), normal = new Int16Array(4 * corners), color = new Uint16Array(4 * corners), finish = new Uint16Array(4 * corners);
  const index = corners > FULL ? new Uint32Array(sides) : new Uint16Array(sides);
  let c = 0, s = 0;
  for (const mesh of meshes) {
    const { index: its, attributes: { position, normal: n, color: tint, finish: own } } = mesh.geometry, look = lookOf(mesh.material as THREE.MeshStandardMaterial), first = c;
    turn.getNormalMatrix(by.multiplyMatrices(home, mesh.matrixWorld));
    for (let i = 0; i < position.count; i++, c++) {
      v.fromBufferAttribute(position, i).applyMatrix4(by).toArray(place, 3 * c);
      v.fromBufferAttribute(n, i).applyMatrix3(turn).normalize();
      normal.set([Math.round(v.x * 32767), Math.round(v.y * 32767), Math.round(v.z * 32767)], 4 * c);
      color.set(look.color, 4 * c);
      finish.set(look.finish, 4 * c);
      if (tint) for (let k = 0; k < 3; k++) color[4 * c + k] *= tint.getComponent(i, k);
      if (own) for (let k = 0; k < 3; k++) finish[4 * c + k] = own.getComponent(i, k) * FULL;
    }
    // Seen in a mirror, a side goes round the other way.
    const count = its?.count ?? position.count, swap = by.determinant() < 0 ? 1 : 0;
    for (let i = 0; i < count; i += 3) for (let k = 0; k < 3; k++) {
      const from = i + (swap && k ? 3 - k : k);
      index[s++] = first + (its ? its.getX(from) : from);
    }
  }
  return new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1)).setAttribute('position', new THREE.BufferAttribute(place, 3))
    .setAttribute('normal', new THREE.BufferAttribute(normal, 4, true)).setAttribute('color', new THREE.BufferAttribute(color, 4, true)).setAttribute('finish', new THREE.BufferAttribute(finish, 4, true));
}
