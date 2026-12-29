/** One material for every part of every robot drawn as a whole: how each is painted stands in a table, beside where it is. */
import * as THREE from 'three';
import { once } from '../../site/paints';

/** Four numbers four times over, for where a part is as for how it is painted. */
export const ROW = 16;

type Shader = Pick<THREE.WebGLProgramParametersWithUniforms, 'vertexShader' | 'fragmentShader'>;
const read = (at: string) => [0, 1, 2, 3].map((k) => `texelFetch( boneTexture, ${at} + ivec2( ${k}, 0 ), 0 )`);

/** A corner goes with one part only, where three would look up four. */
function goesWithOne(shader: Shader): void {
  shader.vertexShader = shader.vertexShader.replace('#include <skinbase_vertex>', `ivec2 row = ivec2( 0, int( skinIndex.x ) );\nmat4 part = mat4( ${read('row').join(', ')} );`)
    .replace('#include <skinnormal_vertex>', 'objectNormal = mat3( part ) * objectNormal;')
    .replace('#include <skinning_vertex>', 'transformed = ( part * vec4( transformed, 1.0 ) ).xyz;');
}

const TOLD = ['vPaint', 'vCoat', 'vGlow', 'vSheen'], VARYING = `#include <common>\n${TOLD.map((name) => `varying vec4 ${name};`).join('\n')}`;
const LIGHT = THREE.ShaderChunk.lights_physical_fragment.replace('= clearcoat;', '= vCoat.y;').replace('= clearcoatRoughness;', '= vCoat.z;')
  .replace('= sheenColor;', '= vSheen.rgb;').replace('clamp( sheenRoughness,', 'clamp( vSheen.a,');

/** A class of its own, so that a copy is drawn the same way. */
class Painted extends THREE.MeshPhysicalMaterial {
  override onBeforeCompile(shader: Shader): void {
    goesWithOne(shader);
    const paint = read('row').map((what, k) => `${TOLD[k]} = ${what};`).join('\n');
    shader.vertexShader = shader.vertexShader.replace('#include <common>', VARYING).replace('#include <begin_vertex>', `#include <begin_vertex>\nrow.y += textureSize( boneTexture, 0 ).y / 2;\n${paint}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', VARYING)
      .replace('vec4( diffuse, opacity )', 'vec4( vPaint.rgb, vCoat.w )')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPaint.a;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vCoat.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vGlow.rgb;')
      .replace('#include <lights_physical_fragment>', LIGHT);
  }
}

class Inked extends THREE.LineBasicMaterial {
  override onBeforeCompile(shader: Shader): void {
    goesWithOne(shader);
  }
}

/** For parts seen from the same sides that let the same amount through: what differs otherwise is in the table. */
export const painted = ({ side, transparent, depthWrite }: THREE.Material): THREE.Material =>
  once(`robot ${side} ${transparent} ${depthWrite}`, () => new Painted({ side, transparent, depthWrite, clearcoat: 1, sheen: 1 }));

export const inked = ({ color, opacity }: THREE.LineBasicMaterial): THREE.Material =>
  once(`ink ${color.getHex()} ${opacity}`, () => new Inked({ color, opacity, transparent: true }));

/** Whether the table has room for all there is to a material. */
export function canTell(m: THREE.Material): m is THREE.MeshStandardMaterial {
  const s = m as THREE.MeshPhysicalMaterial;
  const plain = s.isMeshStandardMaterial && !s.vertexColors && !s.flatShading && !s.transmission && !s.iridescence && s.onBeforeCompile === THREE.Material.prototype.onBeforeCompile;
  return !!plain && !Object.values(s).some((v) => v instanceof THREE.Texture);
}

/** What the table says of a paint, `ROW` numbers. */
export function tell(m: THREE.MeshStandardMaterial, into: number[]): void {
  const { color: c, emissive: e, emissiveIntensity: glow } = m, { clearcoat = 0, clearcoatRoughness = 0, sheen = 0, sheenColor: s, sheenRoughness = 1 } = m as THREE.MeshPhysicalMaterial;
  const put = (at: number, a: number, b: number, c: number, d: number) => ([into[at], into[at + 1], into[at + 2], into[at + 3]] = [a, b, c, d]);
  put(0, c.r, c.g, c.b, m.roughness);
  put(4, m.metalness, clearcoat, clearcoatRoughness, m.opacity);
  put(8, e.r * glow, e.g * glow, e.b * glow, 0);
  put(12, sheen && s.r * sheen, sheen && s.g * sheen, sheen && s.b * sheen, sheenRoughness);
}
