/** What a running tool leaves on a surface: a smooth bead of glue, a weld whose ripples glow until they have cooled, or the heads of the screws it drove in. */
import * as THREE from 'three';
import { ON_TOP, softDisc } from '../../cad/parts/effectors/glow';
import { plate } from '../../cad/parts/shapes/mechanical';
import type { Laid } from '../../cad/parts/effectors/types';

/** Links a trace can have before its oldest make room. */
const LINKS = 4000;
/** Seconds a weld takes to cool. */
const COOLS = 3;
/** From its start to the end of that time. The first is brighter than white light makes it: it shines by itself. */
const COOLING = [new THREE.Color(1.7, 0.42, 0.04), new THREE.Color(0.75, 0.1, 0.02), new THREE.Color(0.2, 0.13, 0.11), new THREE.Color('#b4bac1')];

function cooled(c: THREE.Color, age: number): THREE.Color {
  const at = Math.min(Math.max(age, 0), 1) * (COOLING.length - 1), i = Math.min(Math.floor(at), COOLING.length - 2);
  return c.copy(COOLING[i]).lerp(COOLING[i + 1], at - i);
}

interface Look {
  /** One radius wide, its way along y and up z. */
  link(): THREE.BufferGeometry;
  /** How far on the next one starts, and how far it reaches along its way, in radii. */
  step: number;
  long?: number;
  paint: THREE.MeshPhysicalMaterialParameters;
}

/** A cap head with its hex socket. */
function screwHead(): THREE.BufferGeometry {
  const hex = new THREE.Path([0, 1, 2, 3, 4, 5].map((i) => new THREE.Vector2(0.52 * Math.cos((i * Math.PI) / 3), 0.52 * Math.sin((i * Math.PI) / 3))));
  const s = new THREE.Shape().absarc(0, 0, 1, 0, Math.PI * 2, false);
  s.holes.push(hex);
  return plate(s, 0.7, 0.1, 24).translate(0, 0, 0.35);
}

const LOOKS: Record<Laid['look'], Look> = {
  // Its links reach a little past each other, so that a bead reads as one piece.
  glue: { link: () => new THREE.CapsuleGeometry(1, 1.4, 6, 16).scale(1, 1, 0.9), step: 1.4, long: 1.7, paint: { color: '#df8f23', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 } },
  weld: { link: () => new THREE.SphereGeometry(1, 16, 10).scale(1, 0.75, 0.42), step: 0.42, paint: { roughness: 0.38, metalness: 0.4 } },
  // Its soft rims make up a smooth coat.
  paint: { link: () => new THREE.PlaneGeometry(2, 2).translate(0, 0, 0.004), step: 0.3, paint: { color: '#2f7fc4', roughness: 0.35, clearcoat: 0.6, map: softDisc(1.2), transparent: true, opacity: 0.55, depthWrite: false, ...ON_TOP } },
  screw: { link: screwHead, step: Infinity, paint: { color: '#c9a24a', roughness: 0.3, metalness: 0.75 } },
};

export class Trace {
  readonly mesh: THREE.InstancedMesh;
  private readonly weld: boolean;
  private readonly look: Look;
  private readonly r: number;
  private last: THREE.Vector3 | null = null;
  private laid = 0;
  private readonly born: number[] = [];
  private now = 0;

  constructor({ look, wide }: Laid) {
    const { link, paint } = (this.look = LOOKS[look]);
    this.weld = look === 'weld';
    this.r = wide / 2;
    this.mesh = new THREE.InstancedMesh(link(), new THREE.MeshPhysicalMaterial(paint), LINKS);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    // Clicks and drops go through it to what it lies on.
    this.mesh.raycast = () => {};
    if (this.weld) for (let i = 0; i < LINKS; i++) this.mesh.setColorAt(i, COOLING[COOLING.length - 1]);
  }

  /** How many links it has had, the ones that made room included. */
  get links(): number {
    return this.laid;
  }

  /** The tip has come to a point of the surface, in the trace's own frame; `up` is where the surface faces, `grown` how many times as wide it is here. */
  lay(p: THREE.Vector3, up: THREE.Vector3, grown = 1): void {
    const r = this.r * grown, step = this.look.step * r;
    if (!this.last) {
      this.last = p.clone();
      this.link(p, new THREE.Vector3(up.y, up.z, up.x).cross(up), up, new THREE.Vector3(r, r / (this.look.long ?? 1), r));
    }
    const from = this.last, way = p.clone().sub(from), n = Math.floor(way.length() / step), size = new THREE.Vector3().setScalar(r);
    way.normalize();
    for (let i = 0; i < n; i++) {
      this.link(from.clone().addScaledVector(way, step / 2), way, up, size);
      from.addScaledVector(way, step);
    }
  }

  /** The tip has left the surface: what comes next is a trace of its own. */
  lift(): void {
    this.last = null;
  }

  private link(at: THREE.Vector3, way: THREE.Vector3, up: THREE.Vector3, size: THREE.Vector3): void {
    const i = this.laid++ % LINKS, y = way.clone().normalize(), x = y.clone().cross(up).normalize();
    const m = new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).scale(size);
    this.mesh.setMatrixAt(i, m.setPosition(at));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.count = Math.min(this.laid, LINKS);
    this.born[i] = this.now;
  }

  update(dt: number): void {
    this.now += dt;
    if (!this.weld) return;
    const c = new THREE.Color();
    for (let k = this.laid - 1; k >= Math.max(0, this.laid - LINKS); k--) {
      const i = k % LINKS, age = (this.now - this.born[i]) / COOLS;
      this.mesh.setColorAt(i, cooled(c, age));
      if (age > 1.2) break;
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
