/** The one material of merged things: every place of three's own shader that is written anew has to be there still when three gets a new version. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { mixed } from '@/scene/site/mixed';

it('takes how rough, metallic and bright it is from its corners', () => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard, shader = { vertexShader, fragmentShader };
  mixed().onBeforeCompile(shader as THREE.WebGLProgramParametersWithUniforms);
  for (const what of ['attribute vec3 finish;', 'vFinish = finish;']) expect(shader.vertexShader).toContain(what);
  for (const what of ['varying vec3 vFinish;', 'roughnessFactor = vFinish.x', 'metalnessFactor = vFinish.y', 'totalEmissiveRadiance = diffuseColor.rgb * vFinish.z']) expect(shader.fragmentShader).toContain(what);
});
