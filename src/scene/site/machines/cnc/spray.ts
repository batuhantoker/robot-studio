/** Chips that fly off a cutter and the coolant that washes them away: all of it follows from the time, so any moment can be drawn. */
import * as THREE from 'three';
import { once, paint } from '../../paints';

const CHIPS = 40, DROPS = 90;
/** Seconds a chip or a drop is in the air. */
const LIFE = 0.24;

const water = () => once('coolant', () => new THREE.MeshStandardMaterial({ color: '#e6f1f3', roughness: 0.1, transparent: true, opacity: 0.4, depthWrite: false }));

/** From 0 to 1, always the same for the same three. */
const dice = (a: number, b: number, c: number): number => {
  const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/** A short curl of metal. */
function curl(): THREE.BufferGeometry {
  const line = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(0.0014 * Math.cos(i * 0.7), 0.0014 * Math.sin(i * 0.7), i * 0.0005));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 10, 0.0006, 3);
}

/** One metre of a jet along z, uneven as water is. */
function jet(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(1, 0.8, 1, 9, 22, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.1 * Math.sin(z * 19 + a) + 0.07 * Math.sin(z * 43 - 2 * a);
    p.setXY(i, p.getX(i) * k, p.getY(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

/** How what spins lies, the cutter of a mill or the part in a lathe: two ways square to its axis, and the axis, about which it turns clockwise. Chips come off between two places on its rim (rad). */
export interface Spin {
  across: THREE.Vector3;
  aside: THREE.Vector3;
  axis: THREE.Vector3;
  chips: readonly [from: number, to: number];
}

/** What cuts at this moment, in the machine's frame. */
export interface Cutting {
  /** Where the cut is on the axis of what spins, and how thick that is there. */
  tip: THREE.Vector3;
  r: number;
  /** What the nozzles are on. */
  nose: THREE.Vector3;
  /** Nothing falls lower than this. */
  floor: number;
  /** Whether it was cutting so many seconds ago. */
  cut(ago: number): boolean;
}

export interface Spray {
  /** Chips, drops and jets. */
  meshes: THREE.InstancedMesh[];
  show(time: number, now: Cutting): void;
}

/** `nozzles` are where the jets come out, from `nose`. */
export function spray(nozzles: readonly THREE.Vector3[], { across, aside, axis, chips: arc }: Spin): Spray {
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  const some = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
    const o = Object.assign(new THREE.InstancedMesh(g, m, n), { frustumCulled: false });
    for (let i = 0; i < n; i++) o.setMatrixAt(i, none);
    return o;
  };
  const chips = some(curl(), paint('#dfe3e6', 0.25, 0.8), CHIPS), drops = some(new THREE.IcosahedronGeometry(0.0009, 0), water(), DROPS), jets = some(jet(), water(), nozzles.length);
  const at = new THREE.Vector3(), way = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 0, 1);

  /** Off the rim the way the cutter turns and a little outwards, then down. Chips tumble, drops are drawn out as the eye sees them. */
  const fly = (mesh: THREE.InstancedMesh, time: number, { tip, r, floor, cut }: Cutting, speed: number, rise: number, [from, to]: readonly [number, number]) => {
    for (let i = 0; i < mesh.count; i++) {
      const lives = time / LIFE + i / mesh.count, born = Math.floor(lives), age = (lives - born) * LIFE, d = (k: number) => dice(i, born % 9973, k);
      const a = from + d(1) * (to - from), c = Math.cos(a), s = Math.sin(a), out = speed * (0.15 + 0.85 * d(2) ** 2) * age;
      at.copy(tip).addScaledVector(across, r * c + (s + 0.5 * c) * out).addScaledVector(aside, r * s + (0.5 * s - c) * out).addScaledVector(axis, 0.004 + rise * (0.2 + 0.8 * d(3)) * age);
      at.z -= 4.905 * age * age;
      if (at.z < floor || !cut(age)) mesh.setMatrixAt(i, none);
      else if (mesh === chips) {
        turn.setFromAxisAngle(way.set(d(4) - 0.5, d(5) - 0.5, d(6) - 0.5).normalize(), age * 40 + a);
        mesh.setMatrixAt(i, m.compose(at, turn, size.setScalar(0.7 + 0.9 * d(7))));
      } else {
        way.copy(across).multiplyScalar((s + 0.5 * c) * speed).addScaledVector(aside, (0.5 * s - c) * speed).addScaledVector(axis, rise * d(3));
        way.z -= 9.81 * age;
        const thin = 0.5 + 0.7 * d(7);
        mesh.setMatrixAt(i, m.compose(at, turn.setFromUnitVectors(up, way.normalize()), size.set(thin, thin, 6 + 8 * d(4))));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return {
    meshes: [chips, drops, jets],
    show(time, now) {
      jets.visible = now.cut(0);
      chips.visible = drops.visible = jets.visible || now.cut(LIFE);
      if (!chips.visible) return;
      fly(chips, time, now, 0.95, 0.8, arc);
      fly(drops, time, now, 0.6, 0.55, [0, 2 * Math.PI]);
      if (jets.visible) nozzles.forEach((nozzle, i) => {
        // At the rim, on its own side.
        way.copy(at.copy(now.nose).add(nozzle)).sub(now.tip);
        way.addScaledVector(axis, -way.dot(axis)).setLength(now.r).add(now.tip).sub(at);
        size.set(0.0026, 0.0026, way.length());
        jets.setMatrixAt(i, m.compose(at, turn.setFromUnitVectors(up, way.normalize()).multiply(spin.setFromAxisAngle(up, time * 47 + i)), size));
      });
      jets.instanceMatrix.needsUpdate = true;
    },
  };
}
