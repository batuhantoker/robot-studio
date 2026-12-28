/** A scanner's light: a net of blue lines, hardly seen in the air and bright on what it falls on. */
import * as THREE from 'three';
import type { RunControl } from './types';

/** So many lines slant each way, less one; and as many scanners can shine on a thing at a time, one for each robot of a stage. */
const LINES = 13, MOST = 4;
/** Those that shine now, with how far to the side and how far along they do so at 1 m, how far they go (m), and how brightly. */
const shining = new Map<THREE.Object3D, THREE.Vector4>();

const NET = {
  vertexShader: `
    varying vec3 at; varying vec3 n;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      at = p.xyz; n = normalMatrix * normal;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform mat4 into[${MOST}]; uniform vec4 light[${MOST}];
    varying vec3 at; varying vec3 n;
    void main() {
      float core = 0.0, glow = 0.0;
      for (int i = 0; i < ${MOST}; i++) {
        vec3 p = (into[i] * vec4(at, 1.0)).xyz;
        vec2 to = p.xz / max(p.y, 0.001), line = vec2(to.x + to.y, to.x - to.y) * ${(LINES / 2).toFixed(1)} / (light[i].x + light[i].y);
        vec2 dot1 = fwidth(line), off = abs(fract(line) - 0.5), wide = max(vec2(0.03), 0.6 * dot1);
        vec2 thin = (1.0 - smoothstep(wide - 0.5 * dot1, wide + 0.5 * dot1, off)) * min(vec2(1.0), 0.06 / wide), soft = exp(-off * off * 60.0);
        vec2 rim = 1.0 - smoothstep(0.96, 1.0, abs(to) / light[i].xy);
        float on = light[i].w * rim.x * rim.y * step(0.0, p.y) * step(p.y, light[i].z) * step(dot(mat3(into[i]) * n, p), 0.0);
        core = max(core, on * max(thin.x, thin.y));
        glow = max(glow, on * (0.1 + 0.3 * max(soft.x, soft.y)));
      }
      gl_FragColor = vec4(mix(vec3(0.03, 0.14, 1.0), vec3(0.35, 0.65, 1.6), core), max(core, glow));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const AIR = {
  vertexShader: `
    varying float along; varying vec3 at;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      along = position.y; at = p.xyz;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform float power; uniform float ends;
    varying float along; varying vec3 at;
    void main() {
      float edge = 1.0 - abs(dot(normalize(cross(dFdx(at), dFdy(at))), normalize(at)));
      gl_FragColor = vec4(0.05, 0.2, 1.0, power * (0.014 + 0.16 * pow(edge, 5.0)) * smoothstep(-0.03, 0.2, along) * (1.0 - ends * smoothstep(0.6, 1.0, along)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export const isShining = (): boolean => shining.size > 0;

/** The lines of all that shine on a shape, to be shown over it while there are any. */
export function linesOn(shape: THREE.BufferGeometry): THREE.Mesh {
  const into = Array.from({ length: MOST }, () => new THREE.Matrix4()), light = into.map(() => new THREE.Vector4(1, 1, 0, 0));
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ ...NET, uniforms: { into: { value: into }, light: { value: light } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16 }));
  mesh.name = 'scan lines';
  mesh.visible = mesh.frustumCulled = false;
  mesh.onBeforeRender = (_, __, camera) => {
    const all = [...shining];
    light.forEach((l, i) => {
      if (!all[i]) return void (l.w = 0);
      l.copy(all[i][1]);
      into[i].copy(all[i][0].matrixWorld).invert().multiply(camera.matrixWorld);
    });
  };
  return mesh;
}

/** Over all that it sees. Where it is told how far it is to a surface, that is a flat one which shows no lines itself. */
export function rays({ wide, long, off, far }: NonNullable<RunControl['sees']>): Required<Pick<RunControl, 'glow' | 'set'>> {
  const glow = new THREE.Group(), [a, b] = [wide / off / 2, long / off / 2], light = new THREE.Vector4(a, b, far), at: number[] = [];
  for (let k = 1; k < LINES; k++) {
    const c = ((2 * k) / LINES - 1) * (a + b), from = Math.max(-a, c - b), to = Math.min(a, c + b);
    for (const way of [1, -1]) at.push(0, 0, 0, from, 1, way * (c - from), to, 1, way * (c - to));
  }
  const uniforms = { power: { value: 0 }, ends: { value: 1 } }, air = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), new THREE.ShaderMaterial({ ...AIR, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const flat = linesOn(new THREE.PlaneGeometry(2 * a, 2 * b).rotateX(Math.PI / 2).translate(0, 1, 0));
  glow.add(air, flat);
  return {
    glow,
    set(power, _, room) {
      light.w = uniforms.power.value = power;
      if (power) shining.set(glow, light);
      else shining.delete(glow);
      uniforms.ends.value = Number(room > far);
      air.scale.setScalar(Math.min(room, far));
      flat.visible = room < far;
      if (flat.visible) flat.scale.setScalar(Math.max(room, 1e-3));
    },
  };
}
