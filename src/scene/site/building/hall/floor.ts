/** The floor of a hall: concrete or paint, its joints, and the gleam of windows and lamps in it. */
import * as THREE from 'three';
import { type HallSet, THICK, framesOf } from '../../../../core/site/building/parts/shell';
import { once } from '../../paints';
import { LAYER, onFloor } from '../parts/floor-layers';
import { Faces } from './faces';
import { concrete } from './made-of/grain';
import { roomLight } from './made-of/light';
import { roofLight } from './roof/daylight';
import { rowsOf } from './roof/lamps';
import { LOWER, windowsOf } from './wall/windows';

/**
 * Lines of joints stay as fine as they are at any distance: what is thinner than a pixel is painted so much fainter.
 * The gleam follows the eye's look to where it meets the wall or the roof, and asks whether light comes from there.
 */
const gleam = (gloss: number, bare: boolean) => ({
  key: `floor ${gloss} ${bare}`,
  head: 'attribute vec4 bays, panes, strips;\nvarying vec4 vBays, vPanes, vStrips;\nvarying vec3 vEye;',
  vertex: 'vBays = bays; vPanes = panes; vStrips = strips; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;',
  functions: `
    float joint(float at, float pitch, float wide) {
      float d = abs(fract(at / pitch + 0.5) - 0.5) * pitch, px = max(fwidth(at), 1e-5);
      return clamp((wide - d) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * wide / px);
    }
    float within(float lo, float hi, float v, float soft) { return smoothstep(lo - soft, lo + soft, v) * (1.0 - smoothstep(hi - soft, hi + soft, v)); }`,
  color: `diffuseColor.rgb *= 0.68 + 0.32 * texture2D(map, vMapUv * 0.19 + 0.31).rgb / 0.366;
    ${bare ? '' : 'diffuseColor.rgb = mix(diffuse, diffuseColor.rgb / 0.366, 0.45);'}
    float joints = max(joint(vSpot.x - vBays.z, vBays.x, 0.006), joint(vSpot.y, vBays.y, 0.006));
    diffuseColor.rgb *= 1.0 - ${bare ? '0.6' : '0.35'} * joints * step(abs(vSpot.x), vRoom.x - 0.5);`,
  light: `
    vec3 look = normalize(vSpot - vEye), back = vec3(look.xy, max(-look.z, 0.001));
    vec2 far = (sign(back.xy) * vRoom.xy - vSpot.xy) / (back.xy + vec2(1e-5));
    float t = min(far.x, far.y), up = back.z * t, blur = 0.06 + 0.06 * t;
    float seen = mix(0.16, 0.5, smoothstep(vPanes.z - blur, vPanes.z + blur, up));
    float along = vSpot.x + back.x * far.y, near = 0.1 + 0.08 * far.y, post = (fract((along - vBays.z) / vBays.x + 0.5) - 0.5) * vBays.x;
    seen += 1.45 * within(vPanes.x, vPanes.y, back.z * far.y, 0.06 + 0.06 * far.y) * within(0.6 - vRoom.x, vRoom.x - 0.6, along, near)
      * (1.0 - 0.18 / (0.1 + near) * exp(-pow(post / (0.1 + near), 2.0)));
    float high = abs(vRoom.z) / back.z, wide = 0.05 + 0.035 * high;
    vec2 over = vSpot.xy + back.xy * high;
    float row = (fract(over.y / vBays.w + 0.5 * vPanes.w) - 0.5) * vBays.w;
    float roof = 0.4 + 2.2 * within(vStrips.x, vStrips.y, abs(over.y), wide) * within(-vStrips.z, vStrips.z, (fract((over.x - vBays.z) / vBays.x) - 0.5) * vBays.x, wide)
      + 2.4 * exp(-pow(row / (0.06 + wide), 2.0)) * 0.12 / (0.06 + wide);
    seen = mix(seen, roof, smoothstep(-0.6, 0.6, up - abs(vRoom.z)) * vStrips.w * (1.0 - smoothstep(abs(vRoom.z) - 1.0, abs(vRoom.z), vEye.z)));
    float part = (0.035 + 0.5 * pow(1.0 - back.z, 5.0)) * ${gloss.toFixed(2)} * (1.0 - 0.8 * joints) * corner.x * corner.y;
    reflectedLight.indirectSpecular = vec3(seen * part);`,
});

const LOOKS: Record<string, readonly [color: string, gloss: number]> = { concrete: ['#ffffff', 0.62], grey: ['#9aa2a9', 0.95], green: ['#6b8b7d', 0.95] };

const skin = (floor: string): THREE.MeshStandardMaterial => once(`hall floor ${floor}`, () => {
  const [color, gloss] = LOOKS[floor] ?? LOOKS.concrete, bare = floor === 'concrete';
  const m = new THREE.MeshStandardMaterial({ color, map: concrete(), roughness: 0.75 });
  return roomLight(onFloor(m), 0.6, 0.27, true, gleam(gloss, bare));
});

export function drawFloor(set: HallSet): THREE.Mesh {
  const [x, y] = [set.length / 2 + THICK, set.width / 2 + THICK], all = set.walls === 'all', frames = framesOf(set), rows = rowsOf(set);
  const [front, right] = all ? [x, -y] : [set.length / 2, -set.width / 2];
  const mesh = new Faces(set)
    .piece([[-x, right, 0], [front, right, 0], [front, y, 0], [-x, y, 0]], [[-x, right], [front, right], [front, y], [-x, y]]).mesh(skin(set.floor));
  const [band] = windowsOf(set, 'left'), sky = roofLight(set);
  const say = (name: string, values: readonly number[]) => mesh.geometry.setAttribute(name, new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => values).flat(), 4));
  // Joints lie under the frames, and across the hall in fields that are about square.
  const long = frames[1] - frames[0];
  say('bays', [long, set.width / Math.max(1, Math.round(set.width / 6)), frames[0], set.width / rows]);
  say('panes', [band?.low ?? 1e3, band?.high ?? 1e3, LOWER[set.type], rows % 2 ? 1 : 0]);
  say('strips', [sky.from, sky.to, sky.long ? long : sky.half, all ? 1 : 0]);
  mesh.receiveShadow = false;
  mesh.renderOrder = LAYER.slab;
  return mesh;
}
