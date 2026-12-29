/** Light and mist at a tool's working end, drawn without a lamp: nothing else in the scene has to change for them. */
import * as THREE from 'three';
import type { RunControl } from './types';

const discs = new Map<number, THREE.DataTexture>();

/** Fades from its middle to its rim, the faster the higher `fall` is. */
export function softDisc(fall: number): THREE.DataTexture {
  const made = discs.get(fall), size = 64;
  if (made) return made;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot(((i % size) + 0.5) / size - 0.5, (Math.floor(i / size) + 0.5) / size - 0.5) * 2;
    data.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** fall], 4 * i);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  discs.set(fall, map);
  return map;
}

/** For what lies flat on a surface: the floor's shadow plane is drawn nearer than it is, and this nearer still. */
export const ON_TOP = { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 } as const;

const light = (color: string) =>
  ({ color, map: softDisc(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) as const;

/** A welding arc: a white core, a halo, and its light on the surface ahead. */
export function arc(s: number): Required<Pick<RunControl, 'glow' | 'set'>> {
  const glow = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.045 * s, 0.08 * s, 4, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.4, 6) }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial(light('#8fc4ff')));
  const lit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ ...light('#a9d2ff'), ...ON_TOP, side: THREE.DoubleSide }));
  lit.scale.setScalar(4.5 * s);
  glow.add(core, halo, lit);
  return {
    glow,
    set(power, t, room) {
      const near = Math.max(0, 1 - room / (3 * s));
      // Alive, but never a flicker.
      const live = power * (1 + 0.04 * Math.sin(17 * t) + 0.03 * Math.sin(29.3 * t));
      core.scale.setScalar(Math.max(power, 0.01));
      halo.scale.setScalar(1.7 * s * (0.6 + 0.4 * live));
      halo.material.opacity = 0.95 * live;
      lit.visible = near > 0;
      if (lit.visible) lit.position.y = room - 0.02 * s;
      lit.material.opacity = 0.7 * near * live;
    },
  };
}

/** Paint as a mist: denser near the nozzle, soft where the eye looks along its edge, and gone just short of the surface it `meets`. */
const MIST = {
  vertexShader: `
    varying float along; varying vec3 n; varying vec3 toEye; varying float round;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      along = uv.y; round = uv.x; n = normalMatrix * normal; toEye = -p.xyz;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform vec3 color; uniform float dense; uniform float t; uniform float meets;
    varying float along; varying vec3 n; varying vec3 toEye; varying float round;
    void main() {
      float edge = pow(abs(dot(normalize(n), normalize(toEye))), 1.6);
      float drift = 0.92 + 0.08 * sin(38.0 * along - 26.0 * t + 12.566 * round);
      float end = mix(1.0 - along, 1.0 - smoothstep(0.55, 1.0, along), meets);
      gl_FragColor = vec4(color, dense * edge * drift * smoothstep(0.0, 0.05, along) * end);
    }`,
};

/** Paint in the air is so much paler than on a part. */
const BLUE = '#5f9fd8', PALE = 0.35;

/** A cone of paint from `y`, the nozzle's place behind the working end, that widens by `spread` to each side and ends at the surface or `far` off (tool sizes). */
export function mist(s: number, y: number, spread: number, far: number): Required<Pick<RunControl, 'glow' | 'set' | 'tint'>> {
  const glow = new THREE.Group(), color = { value: new THREE.Color(BLUE) }, start = 0.06 * s;
  const cones = [1, 0.7, 0.4].map((share) => {
    const uniforms = { color, dense: { value: 0 }, t: { value: 0 }, meets: { value: 0 } };
    const cone = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ ...MIST, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    glow.add(cone);
    return { cone, uniforms, share };
  });
  let drawn = -1;
  return {
    glow,
    tint: (of) => void (of ? color.value.set(of).lerp(new THREE.Color('white'), PALE) : color.value.set(BLUE)),
    set(power, t, room) {
      const long = Math.min(room, far * s) - y * s;
      for (const { cone, uniforms, share } of cones) {
        uniforms.dense.value = 0.3 * power;
        uniforms.t.value = t;
        uniforms.meets.value = THREE.MathUtils.clamp(5 * (1 - room / (far * s)), 0, 1);
        if (Math.abs(long - drawn) < 1e-4) continue;
        cone.geometry.dispose();
        cone.geometry = new THREE.CylinderGeometry(share * (start + spread * long), share * start, long, 48, 1, true).translate(0, y * s + long / 2, 0);
      }
      drawn = long;
    },
  };
}
