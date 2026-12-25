/** Draws a driven roller conveyor: steel rollers that turn zone by zone, the small belts that take them along, and an eye in every zone. */
import * as THREE from 'three';
import { legsOf } from '../../../core/site/belts/belt';
import { type RollersMemory, rollersOf } from '../../../core/site/belts/rollers';
import type { Draw } from '../drawing';
import { PAINT, once, picture } from '../paints';
import { merged } from '../shapes';
import { between, eye, legs, sides } from './belt';
import { loop, sweep } from './parts/sweep';

/** Of a roller (m). */
const R = 0.025;

/** Zinc with a weld seam along the tube, by which its turning can be seen, and black caps at the ends. */
const zinc = () => once('roller', () => new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.62, map: picture('roller', 256, 128, (g) => {
  g.fillStyle = '#b3b9bf';
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(40,50,60,0.035)';
    g.fillRect((i * 67) % 256, (i * 41) % 128, 6 + ((i * 29) % 30), 2 + ((i * 13) % 12));
  }
  g.fillStyle = 'rgba(52,58,64,0.7)';
  g.fillRect(126, 0, 4, 128);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(131, 0, 3, 128);
  g.fillStyle = '#24272b';
  g.fillRect(0, 0, 256, 4);
  g.fillRect(0, 124, 256, 4);
}) }));

/** So many of one thing, placed by their number. */
function many(parent: THREE.Object3D, n: number, g: THREE.BufferGeometry, m: THREE.Material, at: (i: number) => readonly [number, number, number]): THREE.InstancedMesh {
  const all = new THREE.InstancedMesh(g, m, n), place = new THREE.Matrix4();
  for (let i = 0; i < n; i++) all.setMatrixAt(i, place.setPosition(...at(i)));
  all.castShadow = all.receiveShadow = true;
  parent.add(all);
  return all;
}

export const drawRollers: Draw<{ length: number; width: number; height: number; hold: boolean }, RollersMemory> = ({ set: { length, width, height, hold } }) => {
  const group = new THREE.Group(), { zones, each, pitch } = rollersOf(length), n = zones * each, xOf = (i: number) => (i + 0.5) * pitch - length / 2;
  sides(group, between(-length / 2, length / 2, height), width);
  legs(group, legsOf(length), width, height - 0.12);
  if (hold) eye(group, length / 2 - 0.02, width, height);
  const tubes = many(group, n, new THREE.CylinderGeometry(R, R, width - 0.012, 24), zinc(), (i) => [xOf(i), 0, height - R]);
  // From roller to roller within a zone, by turns on two tracks.
  const pairs = Array.from({ length: n - 1 }, (_, i) => i).filter((i) => (i + 1) % each);
  many(group, pairs.length, sweep(loop(between(-pitch / 2, pitch / 2, 0), R), [[0.005, 0], [-0.005, 0]], false), PAINT.rubber(), (k) => [xOf(pairs[k]) + pitch / 2, width / 2 - 0.022 - (pairs[k] % 2) * 0.014, height + 0.001]);
  // The ends of the axles, and an eye under the last rollers of every zone.
  const bolt = new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 6);
  many(group, 2 * n, bolt, PAINT.steel(), (i) => [xOf(i >> 1), (i % 2 ? 1 : -1) * (width / 2 + 0.042), height - R]);
  many(group, zones, new THREE.BoxGeometry(0.02, 0.045, 0.03), PAINT.plastic(), (k) => [xOf((k + 1) * each - 1) - pitch / 2, -width / 2 + 0.05, height - 0.025]);
  const stood = new Array<number>(zones).fill(NaN), turn = new THREE.Matrix4();
  return {
    group: merged(group),
    pose({ ran }) {
      ran.forEach((m, zone) => {
        if (stood[zone] === m) return;
        stood[zone] = m;
        // Their seams lie anywhere, as they were put in.
        for (let i = zone * each; i < (zone + 1) * each; i++) tubes.setMatrixAt(i, turn.makeRotationY(m / R + i * 2.4).setPosition(xOf(i), 0, height - R));
        tubes.instanceMatrix.needsUpdate = true;
      });
    },
  };
};
