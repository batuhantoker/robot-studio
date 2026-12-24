/** The floor of a built stage, in the stage's frame: one tone all the way to the horizon, what is painted on it, and the shadows of everything there is. */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { backdropUniforms, setGradient, trackViewHeight } from '../backdrop';
import type { Backdrop, FloorId } from '../surroundings';
import { MIRROR, PATTERN, TONE, UNDER_CAMERA } from './shaders';

export interface Ground {
  group: THREE.Group;
  /** Lines and shadows go as far as this box, in the stage's frame. */
  cover(box: THREE.Box3): void;
  apply(b: Backdrop, floor: FloorId): void;
  /** While the stage is worked on there are lines to measure by, over whatever floor a hall has. */
  measure(on: boolean): void;
}

/** Where lines are painted among what lies flat on the floor: under everything, or over the slab of a hall. */
const UNDER = -2, OVER_SLAB = -1.55;

export function createGround(): Ground {
  const group = new THREE.Group(), disc = new THREE.CircleGeometry(1, 96), field = { value: new THREE.Vector4() };
  const toneUniforms = { ...backdropUniforms(), floorColor: { value: new THREE.Color() } };
  const uniforms = { field, lineColor: { value: new THREE.Color() }, tileColor: { value: new THREE.Color() }, opacity: { value: 0 }, tiles: { value: 0 } };
  const layer = (uniforms: THREE.ShaderMaterialParameters['uniforms'], fragmentShader: string, order: number) => {
    const o = new THREE.Mesh(disc, new THREE.ShaderMaterial({ uniforms, vertexShader: UNDER_CAMERA, fragmentShader, transparent: true, depthWrite: false }));
    o.renderOrder = order;
    o.frustumCulled = false;
    return o;
  };
  const tone = layer(toneUniforms, TONE, -4), pattern = layer(uniforms, PATTERN, UNDER);
  trackViewHeight(tone, toneUniforms);

  const mirror = new Reflector(new THREE.PlaneGeometry(1000, 1000), { textureWidth: 1024, textureHeight: 1024, clipBias: 0.002, multisample: 4, shader: MIRROR });
  const polish = mirror.material as THREE.ShaderMaterial;
  Object.assign(polish, { transparent: true, depthWrite: false });
  polish.uniforms.field = field;
  mirror.renderOrder = -3;

  // Never drawn over the foot of what stands on it, however flat the view.
  const catcher = new THREE.ShadowMaterial({ color: '#202429', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), catcher);
  shadow.receiveShadow = true;
  shadow.renderOrder = -1;
  group.add(tone, mirror, pattern, shadow);

  let painted: { b: Backdrop; floor: FloorId } | null = null, measured = false;
  const paint = () => {
    if (!painted) return;
    const { b, floor } = painted, tiled = floor === 'tiles', lines = floor === 'grid', worked = measured && lines;
    pattern.visible = tiled || lines;
    pattern.renderOrder = worked ? OVER_SLAB : UNDER;
    uniforms.tiles.value = tiled ? 1 : 0;
    uniforms.tileColor.value.set(b.floor).lerp(new THREE.Color(b.grid), 0.35);
    // A thin ink, much darker or lighter than the floor, is seen as well on a hall's slab, which is the same on every backdrop.
    uniforms.lineColor.value.set(b.grid).multiplyScalar(!worked ? 1 : b.dark ? 2 : 0.12);
    uniforms.opacity.value = tiled ? 0.8 : worked ? 0.32 : b.dark ? 0.48 : 0.42;
  };
  return {
    group,
    cover({ min, max }) {
      const [x, y, l, w] = [(min.x + max.x) / 2, (min.y + max.y) / 2, max.x - min.x, max.y - min.y];
      shadow.position.set(x, y, 0);
      shadow.scale.set(l, w, 1);
      field.value.set(x, y, l / 2, w / 2);
    },
    apply(b, floor) {
      painted = { b, floor };
      tone.visible = shadow.visible = floor !== 'none';
      mirror.visible = floor === 'polished';
      setGradient(toneUniforms, b.top, b.bottom);
      toneUniforms.floorColor.value.set(b.floor);
      catcher.opacity = b.shadow;
      polish.uniforms.strength.value = b.dark ? 0.12 : 0.09;
      paint();
    },
    measure(on) {
      if (on === measured) return;
      measured = on;
      paint();
    },
  };
}
