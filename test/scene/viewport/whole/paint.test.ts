/** One material for all parts of a robot: what it reads from the table is all there is to their paints. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { physicalMaterial } from '@/cad/materials/classes/physical';
import { MATERIAL_INFO, type MaterialClass } from '@/cad/materials/classes/types';
import { MaterialSet } from '@/cad/materials/library';
import { LoadGlow } from '@/cad/parts/castings/drive';
import { LOOKS } from '@/scene/look/types';
import { LookVariants } from '@/scene/look/variants';
import { canTell, inked, painted, tell } from '@/scene/viewport/whole/paint';

const shaderOf = (m: THREE.Material, { vertexShader, fragmentShader }: THREE.ShaderLibShader) => {
  const shader = { vertexShader, fragmentShader };
  m.onBeforeCompile(shader as THREE.WebGLProgramParametersWithUniforms, null!);
  return shader;
};

/** Every place of three's own shaders that is written anew has to be there still when three gets a new version. */
describe('its shader', () => {
  const ITS = ['mat4 part = mat4(', 'transformed = ( part *'], GONE = /#include <skin(base|normal|ning)_vertex>/;

  it('moves each corner with its part, for sides as for lines', () => {
    for (const { vertexShader: its } of [shaderOf(painted(new THREE.MeshPhysicalMaterial()), THREE.ShaderLib.physical), shaderOf(inked(new THREE.LineBasicMaterial()), THREE.ShaderLib.basic)]) {
      for (const what of ITS) expect(its).toContain(what);
      expect(its).not.toMatch(GONE);
    }
  });

  it('takes everything of a paint from the table', () => {
    const { vertexShader, fragmentShader } = shaderOf(painted(new THREE.MeshPhysicalMaterial()), THREE.ShaderLib.physical);
    for (const what of ['objectNormal = mat3( part )', 'vPaint = texelFetch', 'vCoat = texelFetch', 'vGlow = texelFetch', 'vSheen = texelFetch']) expect(vertexShader).toContain(what);
    for (const what of ['vec4( vPaint.rgb, vCoat.w )', 'roughnessFactor = vPaint.a', 'metalnessFactor = vCoat.x', 'totalEmissiveRadiance = vGlow.rgb', '= vCoat.y;', '= vCoat.z;', '= vSheen.rgb;', 'clamp( vSheen.a,']) expect(fragmentShader).toContain(what);
    expect(fragmentShader).not.toMatch(/= clearcoat;|= clearcoatRoughness;|= sheenColor;|clamp\( sheenRoughness|vec4\( diffuse, opacity \)/);
  });
});

describe('what a paint is', () => {
  const classes = Object.keys(MATERIAL_INFO) as MaterialClass[], mats = new MaterialSet(), looks = new LookVariants();
  const all: [string, THREE.Material][] = [
    ...Object.entries(mats.byRole),
    ...classes.map((c): [string, THREE.Material] => [`${c} of a drawing`, physicalMaterial(c, new THREE.Color('#8a4b32'))]),
    ...LOOKS.flatMap(([look]) => classes.map((c): [string, THREE.Material] => [`${c} in ${look}`, looks.base(mats.get('steel'), look, c)])),
    ['a load that glows', new LoadGlow({ color: '#26282c', emissive: '#d6182b' })],
  ];
  /** In the table, or one material each, or nothing where the light comes from the scene. */
  const said = /^_?(uuid|name|type|version|defines|userData|level|color|roughness|metalness|clearcoat|clearcoatRoughness|sheen|sheenColor|sheenRoughness|emissive|emissiveIntensity|opacity|side|transparent|depthWrite|envMapIntensity)$/;

  it.each(all)('%s: the table says all of it', (_, m) => {
    expect(canTell(m)).toBe(true);
    for (const [k, v] of Object.entries(new THREE.MeshPhysicalMaterial())) if (k in m && !said.test(k)) expect((m as unknown as Record<string, unknown>)[k], k).toEqual(v);
  });

  it('is written down in sixteen numbers', () => {
    const into: number[] = [], white = '#ffffff';
    tell(new THREE.MeshPhysicalMaterial({
      color: white, roughness: 0.25, metalness: 0.5, clearcoat: 0.75, clearcoatRoughness: 0.125, opacity: 0.5, emissive: white, emissiveIntensity: 2, sheen: 0.5, sheenColor: white, sheenRoughness: 0.375,
    }), into);
    expect(into).toEqual([1, 1, 1, 0.25, 0.5, 0.75, 0.125, 0.5, 2, 2, 2, 0, 0.5, 0.5, 0.5, 0.375]);
    tell(new THREE.MeshStandardMaterial({ color: white, roughness: 0.5 }), into);
    expect(into).toEqual([1, 1, 1, 0.5, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1]);
  });

  it('is shared by all that are seen in the same way, and by no others', () => {
    const steel = mats.get('steel'), glass = physicalMaterial('glass', new THREE.Color('#ffffff'));
    expect(painted(steel)).toBe(painted(mats.get('shell')));
    expect(painted(glass)).not.toBe(painted(steel));
    expect(painted(glass)).toMatchObject({ transparent: true, depthWrite: false });
  });

  it('is left to the mesh itself where there is more to it', () => {
    const picture = new THREE.MeshStandardMaterial({ map: new THREE.Texture() }), own = Object.assign(new THREE.MeshStandardMaterial(), { onBeforeCompile() {} });
    for (const m of [picture, own, new THREE.MeshStandardMaterial({ vertexColors: true }), new THREE.MeshStandardMaterial({ flatShading: true }), new THREE.MeshPhysicalMaterial({ transmission: 1 }), new THREE.MeshBasicMaterial(), new THREE.ShaderMaterial()]) expect(canTell(m)).toBe(false);
  });
});
