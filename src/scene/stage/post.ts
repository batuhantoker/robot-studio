/**
 * How a picture is made: MSAA beauty pass, ground-truth ambient occlusion on the robot only (overlays are
 * hidden during the AO depth/normal renders), and the tone-mapping output pass. Or the scene as it is.
 * These pictures are most of what the app holds on the graphics card, so there are no more of them than it takes.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

const STRENGTH = 0.85;
/** Where occlusion fades out, by the camera's near plane (m): that far off it is specks a pixel wide, and costs a second drawing of everything. */
const FAINT = 7, GONE = 13;

export interface Post {
  composer: EffectComposer;
  ao: GTAOPass;
  /** Draw the scene; `plain` is without occlusion, and lets what is transparent blend in the colours of the screen. */
  render(plain: boolean): void;
  setSize(w: number, h: number, pixelRatio: number): void;
  setClipping(planes: THREE.Plane[] | null): void;
}

/** Smoothed as the canvas would be, which then needs no smoothing and no depths itself: they would lie there unused most of the time. */
function createSheet(): { sheet: THREE.WebGLRenderTarget; onto: FullScreenQuad } {
  const sheet = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' });
  // By this the renderer draws to it as it does to the screen: tones and colours are those of the canvas.
  Object.assign(sheet, { isXRRenderTarget: true });
  const uniforms = { tDiffuse: { value: sheet.texture }, opacity: { value: 1 } };
  return { sheet, onto: new FullScreenQuad(new THREE.ShaderMaterial({ ...CopyShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending })) };
}

/** Directions and depths, which the types don't tell of. */
const buffersOf = (ao: GTAOPass): THREE.WebGLRenderTarget => (ao as unknown as { normalRenderTarget: THREE.WebGLRenderTarget }).normalRenderTarget;

/** How open a spot is needs one byte and its direction three, where the pass takes eight for each. */
function slim(ao: GTAOPass): void {
  const { gtaoRenderTarget, pdRenderTarget, pdMaterial, blendMaterial } = ao, normalRenderTarget = buffersOf(ao);
  normalRenderTarget.texture.type = THREE.UnsignedByteType;
  Object.assign(normalRenderTarget.depthTexture!, { format: THREE.DepthFormat, type: THREE.UnsignedIntType });
  for (const { texture } of [gtaoRenderTarget, pdRenderTarget]) Object.assign(texture, { format: THREE.RedFormat, type: THREE.UnsignedByteType });
  pdMaterial.defines.SAMPLE_LUMINANCE = 'a.r';
  blendMaterial.fragmentShader = blendMaterial.fragmentShader.replace('texel.rgb', 'texel.rrr');
}

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, hide: THREE.Object3D[]): Post {
  // Every pass works on this one picture. The composer's second, as large, takes no memory as long as no pass swaps them.
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 4, 4);
  ao.updateGtaoMaterial({ radius: 0.25, distanceExponent: 1.5, thickness: 1.5, scale: 1.1, samples: 16 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  slim(ao);
  ao.output = GTAOPass.OUTPUT.Off;
  ao.needsSwap = false;
  const { uniforms } = ao.blendMaterial, darken = new FullScreenQuad(ao.blendMaterial), render = ao.render.bind(ao);
  uniforms.tDiffuse.value = ao.pdRenderTarget.texture;
  ao.render = (...args: Parameters<GTAOPass['render']>) => {
    uniforms.intensity.value = STRENGTH * (1 - THREE.MathUtils.smoothstep(camera.near, FAINT, GONE));
    if (!uniforms.intensity.value) return;
    const shown = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    // The shadows are those of the picture just drawn.
    renderer.shadowMap.autoUpdate = false;
    render(...args);
    renderer.shadowMap.autoUpdate = true;
    hide.forEach((o, i) => (o.visible = shown[i]));
    const [, , picture] = args, { autoClear } = renderer;
    renderer.setRenderTarget(picture);
    renderer.autoClear = false;
    darken.render(renderer);
    renderer.autoClear = autoClear;
  };
  composer.addPass(ao);
  const output = new OutputPass();
  output.needsSwap = false;
  composer.addPass(output);
  const { sheet, onto } = createSheet();
  let size = '', wasPlain = false;
  const free = () => {
    if (wasPlain) return sheet.dispose();
    for (const t of [composer.readBuffer, ao.gtaoRenderTarget, ao.pdRenderTarget, buffersOf(ao)]) t.dispose();
  };
  return {
    composer,
    ao,
    render(plain) {
      // Only the way in use keeps its pictures.
      if (plain !== wasPlain) free();
      wasPlain = plain;
      if (!plain) return composer.render();
      renderer.setRenderTarget(sheet);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      onto.render(renderer);
    },
    setSize(w, h, pixelRatio) {
      if (size === (size = `${w} ${h} ${pixelRatio}`)) return;
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
      sheet.setSize(Math.floor(w * pixelRatio), Math.floor(h * pixelRatio));
    },
    setClipping(planes) {
      // The AO normal pass must clip like the scene, or cut parts return as pale ghosts.
      (ao as unknown as { normalMaterial: THREE.Material }).normalMaterial.clippingPlanes = planes;
    },
  };
}
