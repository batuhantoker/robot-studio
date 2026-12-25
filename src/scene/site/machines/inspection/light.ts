/** The light in the hood of an inspection station: two lamps that are bright while a part is under the camera, and a line that runs over it. */
import * as THREE from 'three';
import type { Line } from '../../../../core/site/machines/inspection/look';
import { CAMERA, edgeOf } from '../../../../core/site/machines/inspection/size';
import { once } from '../../paints';
import { LAMPS, at } from './hood';

/** How long the lamps flash for the picture (s). */
const FLASH = 0.14;
const LIT = { off: ['#8f9ba3', 0.15], on: ['#e9f6ff', 1.1], flash: ['#ffffff', 3.2] } as const;
const lamp = (how: keyof typeof LIT) => once(`inspection lamp ${how}`, () => new THREE.MeshStandardMaterial({ color: LIT[how][0], emissive: LIT[how][0], emissiveIntensity: LIT[how][1], roughness: 0.4 }));
const RAY = () => once('inspection ray', () => new THREE.MeshBasicMaterial({ color: '#dcf6ff', side: THREE.DoubleSide, transparent: true, depthWrite: false }));
const GLOW = () => once('inspection glow', () => new THREE.MeshBasicMaterial({ color: '#3fb4ff', side: THREE.DoubleSide, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }));

/** A band along the line, `wide` across: over the belt, up a part, over it, and down again. */
function band(wide: number, m: THREE.Material): { mesh: THREE.Mesh; run(way: readonly (readonly [number, number])[]): void } {
  const g = new THREE.BufferGeometry(), place = new THREE.BufferAttribute(new Float32Array(5 * 4 * 3), 3), x = at(CAMERA);
  place.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', place).setIndex(Array.from({ length: 5 }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => 4 * i + k)).flat());
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 0, 0.15), 0.8);
  return {
    mesh: new THREE.Mesh(g, m),
    run(way) {
      for (let i = 0; i < 5; i++) for (const [k, [y, z]] of [way[i], way[i + 1]].entries()) for (const j of [0, 1]) place.setXYZ(4 * i + 2 * k + j, x + (j - 0.5) * wide, y, z);
      place.needsUpdate = true;
    },
  };
}

export function light(group: THREE.Group, seeThrough: THREE.Group, width: number): (line: Line | null, sinceShot: number) => void {
  const long = 2 * (edgeOf(width) - 0.068), g = new THREE.PlaneGeometry(LAMPS.wide, long).rotateX(Math.PI);
  const lamps = [-1, 1].map((s) => {
    const o = new THREE.Mesh(g, lamp('off'));
    o.position.set(at(CAMERA) + s * LAMPS.off, 0, LAMPS.z);
    return o;
  });
  const glow = band(0.024, GLOW()), ray = band(0.005, RAY()), half = width / 2 - 0.004, off = 0.002;
  group.add(...lamps);
  // Neither shaded by what it lies on, nor hidden by its own glow.
  seeThrough.add(glow.mesh, ray.mesh);
  [glow.mesh.renderOrder, ray.mesh.renderOrder] = [1, 2];
  return (line, sinceShot) => {
    const how = sinceShot >= 0 && sinceShot < FLASH ? 'flash' : line ? 'on' : 'off';
    for (const o of lamps) o.material = lamp(how);
    ray.mesh.visible = glow.mesh.visible = !!line;
    if (!line) return;
    const [a, b, z] = [line.from - off, line.to + off, line.high + off], way = [[Math.min(-half, a), off], [a, off], [a, z], [b, z], [b, off], [Math.max(half, b), off]] as const;
    ray.run(way);
    glow.run(way);
  };
}
