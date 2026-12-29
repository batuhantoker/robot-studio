/** What flies off a spot while the current goes through it: a flash between the electrodes, and streaks that shoot out all round, slow down and fall. */
import * as THREE from 'three';
import { rng } from '../../../core/math/random/rng';
import { SPOT } from '../../../core/robot/effectors/spot';
import { softDisc } from './glow';

/** So long the current flows, and until the last streak is gone (s). */
export const HOT = SPOT.flows, GONE = 1.1;
const MANY = 80, FLASH = 0.1;

const STREAKS = {
  vertexShader: `
    attribute vec3 way; attribute vec4 when;
    uniform float t; varying float left;
    vec3 at(float age) {
      vec3 from = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, goes = mat3(modelMatrix) * way;
      return (viewMatrix * vec4(from + goes * (1.0 - exp(-3.0 * age)) / 3.0 - vec3(0.0, 0.0, 4.9 * age * age), 1.0)).xyz;
    }
    void main() {
      float age = t - when.x;
      left = step(0.0, age) * max(0.0, 1.0 - age / when.y);
      age = max(age, 0.0);
      vec3 head = at(age), tail = at(max(age - 0.03, 0.0)), here = mix(head, tail, when.z);
      vec3 across = normalize(cross(head - tail + vec3(1e-6), here));
      // As thick as a spark, and from afar still thick enough to be seen.
      here += across * when.w * max(0.0018, 0.0009 * length(here)) * (1.0 - 0.8 * when.z) * step(0.001, left);
      gl_Position = projectionMatrix * vec4(here, 1.0);
    }`,
  fragmentShader: `
    varying float left;
    void main() {
      float a = smoothstep(0.0, 0.35, left);
      gl_FragColor = vec4(mix(vec3(2.6, 0.55, 0.05), vec3(5.0, 3.1, 1.1), left) * a, a);
    }`,
};

/** Each goes from its head to its tail, which is a moment behind; most stay near the plane of the sheet. */
function streaks(): THREE.BufferGeometry {
  const chance = rng(5), way: number[] = [], when: number[] = [], sides: number[] = [];
  for (let i = 0; i < MANY; i++) {
    const a = 2 * Math.PI * chance(), fast = 1.2 + 4.2 * chance() ** 2, to = [Math.cos(a) * fast, 1.1 * (chance() - 0.5), Math.sin(a) * fast], born = HOT * chance(), lives = 0.25 + (GONE - HOT - 0.3) * chance(), n = 4 * i;
    for (const [end, side] of [[0, -1], [0, 1], [1, -1], [1, 1]]) {
      way.push(...to);
      when.push(born, lives, end, side);
    }
    sides.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  return new THREE.BufferGeometry().setIndex(sides).setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12 * MANY), 3))
    .setAttribute('way', new THREE.Float32BufferAttribute(way, 3)).setAttribute('when', new THREE.Float32BufferAttribute(when, 4));
}

export interface Sparks {
  /** Its origin at the spot, and +y out of the sheet. */
  glow: THREE.Group;
  /** So long the current has been on, or has been since it came on (s). */
  set(t: number): void;
}

export function sparks(): Sparks {
  const glow = new THREE.Group(), uniforms = { t: { value: 0 } };
  const lines = new THREE.Mesh(streaks(), new THREE.ShaderMaterial({ ...STREAKS, uniforms, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide }));
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(4, 3, 1.9), map: softDisc(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  // Where they fly to isn't where the shape is.
  lines.frustumCulled = false;
  glow.add(lines, flash);
  return {
    glow,
    set(t) {
      uniforms.t.value = t;
      lines.visible = t > 0 && t < GONE;
      flash.visible = t > 0 && t < HOT;
      flash.scale.setScalar(FLASH * (0.85 + 0.15 * Math.sin(61 * t)));
    },
  };
}
