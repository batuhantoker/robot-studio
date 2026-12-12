/**
 * The ground of the airfield: a mown field around the runway at z = 0, meadows that roll a few metres beyond it,
 * a lake, and hills that rise into the haze. One mesh, densest under the field and coarse toward the horizon.
 */
import * as THREE from 'three';
import { NOISE_GLSL, fbm, smoothstep } from './noise';

export const RUNWAY = { length: 380, width: 24 };
/** Half extents of the level airfield, and how far the ground takes to roll away from it. */
export const FIELD = { x: 320, y: 150, blend: 240 };
export const LAKE = { x: 300, y: -560, rx: 200, ry: 120, level: -1.2 };
/** Half width of the ground mesh: well past the fog, so its edge is never seen. */
export const EXTENT = 4200;

const fieldDistance = (x: number, y: number) => Math.hypot(Math.max(Math.abs(x) - FIELD.x, 0), Math.max(Math.abs(y) - FIELD.y, 0));

const lakeReach = (x: number, y: number) => Math.hypot((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry);

/** How open the country is at a point: 0 on the airfield, 1 out in the meadows. */
export const openness = (x: number, y: number) => smoothstep(10, FIELD.blend, fieldDistance(x, y));

export function heightAt(x: number, y: number): number {
  const open = openness(x, y);
  if (open <= 0) return 0;
  const r = Math.hypot(x, y);
  let h = 6 * (fbm(x / 260, y / 260, 3) - 0.45) + 2.5 * (fbm(x / 70 + 5, y / 70 - 3, 2) - 0.5);
  // Hills that ring the field, with ridges, climbing toward the horizon.
  const ring = smoothstep(650, 2200, r);
  if (ring > 0) {
    const n = fbm(x / 900 + 3.1, y / 900 - 1.7, 5);
    const ridge = 1 - Math.abs(2 * fbm(x / 520 - 7.3, y / 520 + 2.2, 4) - 1);
    h += ring * (30 + 260 * n * n + 90 * ridge * ridge);
  }
  const lake = 1 - smoothstep(0.72, 1.18, lakeReach(x, y));
  h = h * (1 - lake) + (LAKE.level - 3.5) * lake;
  return open * h;
}

/** Ground colours by place: mown field, meadow, dry grass, forest floor, sand, rock. */
const C = {
  field: new THREE.Color('#6a8c45'),
  meadow: new THREE.Color('#5f8442'),
  dry: new THREE.Color('#8f9758'),
  lush: new THREE.Color('#4a7036'),
  sand: new THREE.Color('#c8b98c'),
  rock: new THREE.Color('#8b8678'),
  high: new THREE.Color('#6f7a5e'),
};

function groundColour(x: number, y: number, h: number, slope: number, out: THREE.Color): THREE.Color {
  const open = openness(x, y);
  out.copy(C.meadow).lerp(C.dry, smoothstep(0.45, 0.75, fbm(x / 340 + 11, y / 340 - 4, 3)));
  out.lerp(C.lush, 0.7 * smoothstep(0.5, 0.72, fbm(x / 180 - 2, y / 180 + 8, 3)));
  out.lerp(C.field, 1 - open);
  out.lerp(C.high, smoothstep(60, 220, h) * 0.8);
  out.lerp(C.rock, smoothstep(0.45, 0.85, slope));
  const shore = 1 - smoothstep(0.3, 1.6, Math.abs(h - (LAKE.level + 0.2)));
  return out.lerp(C.sand, shore * (1 - smoothstep(0.95, 1.3, lakeReach(x, y))) * 0.9);
}

/** A patchwork of crops in skewed plots with darker hedgerows between them, in linear colour. */
const FARM_GLSL = /* glsl */ `
vec3 farmland(vec3 base, vec2 p, float amount) {
  if (amount <= 0.001) return base;
  mat2 turn = mat2(0.94, 0.34, -0.34, 0.94);
  vec2 q = turn * p / vec2(150.0, 105.0);
  q.x += 0.35 * floor(q.y);
  vec2 cell = floor(q), f = fract(q);
  float r = flightHash(cell + 7.0);
  vec3 crop = r < 0.22 ? vec3(0.36, 0.30, 0.12) : r < 0.4 ? vec3(0.13, 0.21, 0.06) : r < 0.52 ? vec3(0.22, 0.16, 0.09) : r < 0.78 ? vec3(0.17, 0.26, 0.08) : vec3(0.27, 0.31, 0.12);
  // Rows run along each plot.
  float rows = 0.94 + 0.06 * sin((r > 0.5 ? q.x : q.y) * 420.0);
  vec2 e = min(f, 1.0 - f) * vec2(150.0, 105.0);
  float hedge = 1.0 - smoothstep(1.5, 4.0, min(e.x, e.y));
  vec3 c = mix(crop * rows, vec3(0.06, 0.1, 0.035), hedge * 0.85);
  return mix(base, c, amount * 0.75);
}`;

/** Grid coordinate u in -1..1 to metres: about 4 m cells under the field, 70 m out at the edge. */
const warp = (u: number) => EXTENT * (0.1 * u + 0.9 * Math.sign(u) * Math.abs(u) ** 2.4);

export function createTerrain(): THREE.Mesh {
  const n = 240;
  const count = (n + 1) * (n + 1);
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), field = new Float32Array(count), farm = new Float32Array(count);
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const k = j * (n + 1) + i, x = warp((i / n) * 2 - 1), y = warp((j / n) * 2 - 1);
      const h = heightAt(x, y);
      pos.set([x, y, h], k * 3);
      field[k] = 1 - openness(x, y);
      // Fields and hedgerows on the flat land beyond the airfield, giving way to meadow on the hills and at the lake.
      farm[k] = smoothstep(40, 160, Math.hypot(Math.max(Math.abs(x) - FIELD.x, 0), Math.max(Math.abs(y) - FIELD.y, 0)))
        * (1 - smoothstep(18, 45, h)) * smoothstep(1.25, 1.6, lakeReach(x, y)) * smoothstep(0.3, 0.45, fbm(x / 600 + 21, y / 600 - 6, 2));
    }
  }
  const geometry = new THREE.BufferGeometry();
  const index: number[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      index.push(a, b, d, a, d, c);
    }
  }
  geometry.setIndex(index);
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal as THREE.BufferAttribute;
  const c = new THREE.Color();
  for (let k = 0; k < count; k++) {
    groundColour(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], 1 - normals.getZ(k), c);
    col.set([c.r, c.g, c.b], k * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setAttribute('field', new THREE.BufferAttribute(field, 1));
  geometry.setAttribute('farm', new THREE.BufferAttribute(farm, 1));
  geometry.computeBoundingSphere();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float field;\nattribute float farm;\nvarying float vField;\nvarying float vFarm;\nvarying vec2 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvField = field;\nvFarm = farm;\nvGround = (modelMatrix * vec4(transformed, 1.0)).xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vField;\nvarying float vFarm;\nvarying vec2 vGround;\n${NOISE_GLSL}\n${FARM_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb = farmland(diffuseColor.rgb, vGround, vFarm);
  float grain = flightNoise(vGround * 0.9) * 0.45 + flightNoise(vGround * 0.11) * 0.35 + flightNoise(vGround * 4.3) * 0.2;
  diffuseColor.rgb *= 0.86 + 0.28 * grain;
  // Mowing stripes across the field.
  float stripe = smoothstep(0.42, 0.5, abs(fract(vGround.x / 26.0) - 0.5));
  diffuseColor.rgb *= 1.0 + vField * (0.075 * stripe - 0.035);`);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'flight-terrain';
  return mesh;
}

/** A lake that takes the sky's colour at a glancing look and its own deep tone looking down. */
export function createLake(skyColour: THREE.Color, sun: THREE.Vector3): THREE.Mesh {
  const geometry = new THREE.CircleGeometry(1, 96);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    deep: { value: new THREE.Color('#2d5a6e') },
    sky: { value: skyColour.clone() },
    sunDir: { value: sun.clone() },
    time: { value: 0 },
  }]);
  const material = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <fog_pars_fragment>
${NOISE_GLSL}
uniform vec3 deep;
uniform vec3 sky;
uniform vec3 sunDir;
uniform float time;
varying vec3 vWorld;
void main() {
  vec2 p = vWorld.xy * 0.35;
  float a = flightNoise(p + vec2(time * 0.3, time * 0.2)), b = flightNoise(p * 2.3 - vec2(time * 0.25, -time * 0.4));
  vec3 n = normalize(vec3((a - 0.5) * 0.18 + (b - 0.5) * 0.1, (b - 0.5) * 0.18 - (a - 0.5) * 0.08, 1.0));
  vec3 view = normalize(cameraPosition - vWorld);
  float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(n, view), 0.0), 5.0);
  vec3 colour = mix(deep, sky, clamp(fresnel * 1.4, 0.0, 1.0));
  vec3 h = normalize(view + sunDir);
  colour += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, h), 0.0), 380.0) * 2.5;
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(LAKE.rx * 1.05, LAKE.ry * 1.05, 1);
  mesh.position.set(LAKE.x, LAKE.y, LAKE.level);
  mesh.name = 'flight-lake';
  mesh.onBeforeRender = () => (uniforms.time.value = performance.now() / 1000);
  return mesh;
}
