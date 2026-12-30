/** A body that is being painted: it has its colour already wherever a gun has been, and is still primed everywhere else. */
import * as THREE from 'three';
import { strokes } from '../../../../core/site/line/crafts/paint';
import { paintedIn } from '../../../../core/site/products/car/steps';
import type { ColourId } from '../../../../core/site/products/colours';
import { Mixed, mixed } from '../../mixed';
import { nearTo } from './near';
import { drawRiding } from './skid';

/** Before and behind where a gun points its paint is thinner (m). */
const SOFT = 0.09;

/** Every corner has both its paints, and is in the one or the other by how far the guns have come. */
class Coated extends Mixed {
  /** So far along each stroke (m). */
  readonly heads = { value: new Float32Array(strokes().length).fill(-1) };

  constructor() {
    super({ vertexColors: true });
  }

  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms): void {
    super.onBeforeCompile(shader);
    shader.uniforms.heads = this.heads;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 thenColor;
attribute vec3 thenFinish;
attribute vec4 near;
attribute float first;
uniform float heads[${this.heads.value.length}];
float coat(float i, float at) { return clamp((heads[int(i + 0.5)] - at) / ${(2 * SOFT).toFixed(3)} + 0.5, 0.0, 1.0); }`)
      .replace('#include <color_vertex>', `#include <color_vertex>
float coated = mix(coat(near.z, near.w), coat(near.x, near.y), first);
vColor.rgb = mix(vColor.rgb, thenColor, coated);`)
      .replace('vFinish = finish;', 'vFinish = mix(finish, thenFinish, coated);');
  }
}

const kept = new Map<string, THREE.BufferGeometry>();

/** The shape of a primed car with what its corners look like once it is painted. */
function both(key: string, now: THREE.BufferGeometry, then: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!kept.has(key)) {
    const g = new THREE.BufferGeometry().setIndex(now.index);
    for (const name of ['position', 'normal', 'color', 'finish']) g.setAttribute(name, now.attributes[name]);
    g.setAttribute('thenColor', then.attributes.color).setAttribute('thenFinish', then.attributes.finish);
    const { near, first } = nearTo(now);
    kept.set(key, g.setAttribute('near', near).setAttribute('first', first));
  }
  return kept.get(key)!;
}

/** Those that have the colour of what they show in their corners. */
function mixedOf(root: THREE.Object3D): THREE.Mesh[] {
  const all: THREE.Mesh[] = [];
  root.traverse((o) => void ((o as THREE.Mesh).material === mixed() && all.push(o as THREE.Mesh)));
  return all;
}

export class Painting {
  /** The car on its skid. */
  readonly group: THREE.Group;
  private readonly paint = new Coated();
  private readonly long = strokes().map((s) => s.long);

  constructor(done: readonly string[], colour: ColourId) {
    const words = [...done, paintedIn(colour)], then = mixedOf(drawRiding(words));
    this.group = drawRiding(done);
    mixedOf(this.group).forEach((mesh, k) => {
      const later = then[k]?.geometry;
      // The skid stays as it is.
      if (!later || later === mesh.geometry || later.attributes.position.count !== mesh.geometry.attributes.position.count) return;
      Object.assign(mesh, { geometry: both(words.join(' '), mesh.geometry, later), material: this.paint });
    });
  }

  /** So far the guns have come, as a share of each stroke. */
  goes(so: readonly number[]): void {
    const { long, paint: { heads: { value } } } = this;
    so.forEach((share, i) => (value[i] = share * (long[i] + 2 * SOFT) - SOFT));
  }

  dispose(): void {
    this.paint.dispose();
  }
}
