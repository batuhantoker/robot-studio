/** The key light of a built stage: it shines as the studio's does, and its shadows are drawn in slices of the view. */
import * as THREE from 'three';
import { Cascades, NEVER, SLICES, axesTo, sightOf, span } from './cascades';
import { GRAIN } from './map';
import { cornersOf } from './overlap';

const CHUNK = 'shadowmap_pars_fragment', LOOKUP = 'sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition';
/** A slice's own offset along the normal, and nothing where its map ends: the next slice's lies there. */
const OWN_MAP = /* glsl */ `
vec4 inOwnMap( vec4 p, int slice ) {
  return abs( p.x * float( SUN_LIGHT_CASCADES ) - float( slice ) - 0.5 ) < 0.498 ? p : vec4( 2.0, 2.0, 0.0, 1.0 );
}`;
// three's sun has two slices that always fill their maps. Only programs with a sun in them read this part.
THREE.ShaderChunk[CHUNK] = THREE.ShaderChunk[CHUNK]
  .replace('#define SUN_LIGHT_CASCADES 2', `#define SUN_LIGHT_CASCADES ${SLICES}\n${OWN_MAP}`)
  .replace(LOOKUP, 'inOwnMap( sunShadowMatrix[ cascadeOffset + i ] * vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * cascade.w, 1.0 ), i )');

/** How far a shadow stays off its own surface, in texels of its map: towards the light, and along the surface's normal. */
const BIAS = 1, OFF = 1;
/** Room between the light and the highest thing (m). */
const ABOVE = 1;

const nothing = new THREE.Frustum(...Array.from({ length: 6 }, () => new THREE.Plane(new THREE.Vector3(0, 0, 1), -Infinity)));

class SlicedShadow extends THREE.LightShadow<THREE.OrthographicCamera> {
  /** What throws and takes shadows, in the frame of `stage`. */
  readonly box = new THREE.Box3();
  stage: THREE.Object3D = new THREE.Object3D();
  /** Begin, end, fade start and offset of each slice, by the name the renderer asks for. */
  readonly _cascadeData = Array.from({ length: SLICES }, () => new THREE.Vector4());
  private readonly cascades = new Cascades();
  private readonly maps = this._cascadeData.map((_, i) => ({
    camera: new THREE.OrthographicCamera(), matrix: new THREE.Matrix4(), frustum: new THREE.Frustum(), tile: new THREE.Vector4(i, 0, 1, 1), used: false,
  }));

  constructor() {
    super(new THREE.OrthographicCamera());
    this.radius = 2;
  }

  override getViewportCount = (): number => SLICES;
  override getFrameExtents = (): THREE.Vector2 => new THREE.Vector2(SLICES, 1);
  override getViewport = (i: number): THREE.Vector4 => this.maps[i].tile;
  override getCamera = (i = 0): THREE.OrthographicCamera => this.maps[i].camera;
  override getFrustum = (i = 0): THREE.Frustum => (this.maps[i].used ? this.maps[i].frustum : nothing);
  getMatrix = (i = 0): THREE.Matrix4 => this.maps[i].matrix;

  override updateMatrices(light: THREE.Light, view?: THREE.Camera): void {
    if (!(view instanceof THREE.PerspectiveCamera)) return;
    const { matrixWorld: stage } = this.stage, axes = axesTo(new THREE.Vector3().setFromMatrixPosition(light.matrixWorld).transformDirection(stage.clone().invert()));
    const slices = this.cascades.fit(sightOf(view, stage), axes, this.box, view.near, this.mapSize.x), [low, high] = span(cornersOf(this.box), axes[2]);
    this.maps.forEach((map, i) => {
      const s = slices[i], { camera } = map;
      map.used = !!s;
      if (!s) return void this._cascadeData[i].set(NEVER, NEVER, NEVER, 0);
      this._cascadeData[i].set(s.begin, s.end, s.fade, s.texel * OFF);
      camera.matrix.makeBasis(...axes).setPosition(new THREE.Vector3().addScaledVector(axes[0], s.x).addScaledVector(axes[1], s.y).addScaledVector(axes[2], high + ABOVE)).premultiply(stage);
      camera.matrix.decompose(camera.position, camera.quaternion, camera.scale);
      camera.right = camera.top = (s.texel * this.mapSize.x) / 2;
      camera.left = camera.bottom = -camera.right;
      [camera.near, camera.far] = [0, high - low + 2 * ABOVE];
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const seen = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      map.frustum.planes.forEach((plane, k) => plane.copy(s.sides[k]).applyMatrix4(stage));
      // From -1..1 to the slice's part of the map, the bias taken off the depth.
      map.matrix.set(0.5 / SLICES, 0, 0, (i + 0.5) / SLICES, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - Math.max((s.texel * BIAS) / camera.far, GRAIN), 0, 0, 0, 1).multiply(seen);
    });
  }
}

/** Shines from its position towards the origin, as three's own sun, whose part in the shaders it has. */
export class Sun extends THREE.Light {
  readonly isSunLight = true;
  override readonly type = 'SunLight';
  readonly shadow = new SlicedShadow();

  constructor() {
    super();
    this.castShadow = true;
  }
}
