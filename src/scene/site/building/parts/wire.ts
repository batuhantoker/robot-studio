/** Welded wire mesh: real wires at their real spacing that never break up into patterns, however far away they are. */
import * as THREE from 'three';
import { once } from '../../paints';

/** Across and up (m): how far apart the wires are, and how thick. */
const PITCH = [0.03, 0.05], THICK = [0.003, 0.0025];

const VERTEX = /* glsl */ `#include <uv_vertex>
vWire = uv;`;

/**
 * Wires are drawn at least a pixel wide and that much fainter; where they come closer than about two pixels, only the
 * shade is left that they add up to. Seen from the side they cover more, as round bars do.
 */
export const LINES = /* glsl */ `
float wires(float along, float thick, out float across) {
  float pixel = fwidth(along), wide = max(thick, pixel), off = fract(along) - 0.5;
  across = clamp(2.0 * off / wide, -1.0, 1.0) * smoothstep(0.0, 1.0, thick / pixel);
  float line = 1.0 - smoothstep(0.5 * wide - 0.7 * pixel, 0.5 * wide + 0.7 * pixel, abs(off));
  return mix(line * thick / wide, thick, smoothstep(0.35, 0.6, pixel));
}`;

const ALPHA = /* glsl */ `
vec3 seen = normalize(vViewPosition), out_ = normalize(vNormal), up = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz), side = cross(up, out_);
vec3 s = vec3(dot(seen, side), dot(seen, up), max(abs(dot(seen, out_)), 0.02));
float acrossV, acrossH;
float v = wires(vWire.x / PITCH_X, min(THICK_X / PITCH_X * length(s.xz) / s.z, 1.0), acrossV);
float h = wires(vWire.y / PITCH_Y, min(THICK_Y / PITCH_Y * length(s.yz) / s.z, 1.0), acrossH);
diffuseColor.a = 1.0 - (1.0 - v) * (1.0 - h);`;

/** Round, whichever way the wire runs: lit from all sides it shows. */
const NORMAL = /* glsl */ `
vec3 alongWire = h > v ? side : up, facing = normalize(seen - dot(seen, alongWire) * alongWire);
float bow = h > v ? acrossH : acrossV;
normal = normalize(facing * sqrt(max(1.0 - bow * bow, 0.0)) + cross(alongWire, facing) * bow);`;

const numbers = { PITCH_X: PITCH[0], PITCH_Y: PITCH[1], THICK_X: THICK[0], THICK_Y: THICK[1] };

export const wireMesh = (): THREE.MeshStandardMaterial => once('wire mesh', () => {
  const m = new THREE.MeshStandardMaterial({ color: '#1f2226', roughness: 0.55, metalness: 0.1, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  m.defines = { ...m.defines, ...Object.fromEntries(Object.entries(numbers).map(([k, v]) => [k, v.toFixed(5)])) };
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec2 vWire;\n${shader.vertexShader.replace('#include <uv_vertex>', VERTEX)}`;
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec2 vWire;\n${LINES}\nvoid main() {`)
      .replace('#include <alphamap_fragment>', ALPHA).replace('#include <normal_fragment_maps>', NORMAL);
  };
  return m;
});

/** A flat piece of it, upright over y = 0 with its lower edge at `z`. */
export function wire(parent: THREE.Object3D, width: number, height: number, z: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(width, height).rotateX(Math.PI / 2), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width, uv.getY(i) * height);
  const mesh = new THREE.Mesh(g, wireMesh());
  mesh.position.z = z + height / 2;
  parent.add(mesh);
  return mesh;
}
