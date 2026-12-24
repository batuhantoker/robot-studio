/** The mobile robots of the aisle, the totes they carry, and how one shuttles along its lane. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { block, cylinder, moving, paint } from '../kit';
import { blink, cycle, ease } from '../motion';

interface Amr {
  group: THREE.Group;
  /** `state` colours the light ring. */
  pose(x: number, y: number, heading: number, t: number, state: 'drive' | 'dwell' | 'turn'): void;
}

/** A low mobile robot with a light ring, a spinning lidar at the front, and a tote on its lift deck. */
export function amr(s: number, tote: string): Amr {
  const group = moving(new THREE.Group());
  const L = 0.62 * s, W = 0.44 * s, H = 0.13 * s, clear = 0.022 * s;
  const body = new THREE.Mesh(new RoundedBoxGeometry(L, W, H, 3, 0.03 * s), paint('#3a3f46', 0.5, 0.3));
  body.position.z = clear + H / 2;
  body.castShadow = body.receiveShadow = true;
  const ringMat = paint('#7fe3ff', 0.4, 0, { emissive: '#7fe3ff', emissiveIntensity: 1 });
  const ring = new THREE.Mesh(new RoundedBoxGeometry(L * 1.012, W * 1.016, 0.014 * s, 3, 0.03 * s), ringMat);
  ring.position.z = clear + 0.03 * s;
  const deck = block(group, L * 0.8, W * 0.86, 0.016 * s, paint('#c9ced5', 0.35, 0.7), -0.02 * s, 0, clear + H);
  for (const [x, y] of [[0.19, 0.2], [-0.19, 0.2], [0.19, -0.2], [-0.19, -0.2]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 0.03 * s, 20), paint('#1b1d20', 0.9));
    wheel.position.set(x * s, y * s, 0.035 * s);
    group.add(wheel);
  }
  group.add(body, ring, deck);
  const lidarBase = cylinder(0.035 * s, 0.03 * s, paint('#1f2226', 0.5, 0.4), 24);
  lidarBase.position.set(L * 0.36, 0, clear + H + 0.015 * s);
  const head = new THREE.Group();
  head.position.set(L * 0.36, 0, clear + H + 0.03 * s);
  const dome = cylinder(0.03 * s, 0.028 * s, paint('#2a2e33', 0.3, 0.5), 24);
  dome.position.z = 0.014 * s;
  const slot = block(head, 0.012 * s, 0.03 * s, 0.012 * s, paint('#6b0f16', 0.15, 0, { emissive: '#d6182b', emissiveIntensity: 0.6 }), 0.026 * s, 0, 0.007 * s);
  head.add(dome, slot);
  group.add(lidarBase, head);
  openTote(group, s, tote, -0.04 * s, 0, clear + H + 0.016 * s);

  const cyan = new THREE.Color('#7fe3ff'), amber = new THREE.Color('#ffb02e'), green = new THREE.Color('#5fe08a');
  return {
    group,
    pose(x, y, heading, t, state) {
      group.position.set(x, y, 0);
      group.rotation.z = heading;
      head.rotation.z = t * 2 * Math.PI * 1.6;
      const c = state === 'turn' ? amber : state === 'dwell' ? green : cyan;
      ringMat.color.copy(c);
      ringMat.emissive.copy(c);
      ringMat.emissiveIntensity = state === 'turn' ? 0.5 + 0.9 * blink(t, 0.5) : 1;
    },
  };
}

/** An open plastic tote with a carton inside, its base centred on (x, y, z). */
export function openTote(parent: THREE.Object3D, s: number, color: string, x: number, y: number, z: number, yaw = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = yaw;
  parent.add(g);
  const m = paint(color, 0.55);
  block(g, 0.42 * s, 0.32 * s, 0.012 * s, m);
  for (const [w, d, wx, wy] of [[0.42, 0.012, 0, 0.154], [0.42, 0.012, 0, -0.154], [0.012, 0.32, 0.204, 0], [0.012, 0.32, -0.204, 0]]) {
    block(g, w * s, d * s, 0.15 * s, m, wx * s, wy * s);
  }
  block(g, 0.3 * s, 0.22 * s, 0.11 * s, paint('#c39a6b', 0.85), -0.01 * s, 0.01 * s, 0.012 * s);
  return g;
}

/** Back and forth along a lane of `length`: drive, dwell, pivot half a turn, and back. */
export function shuttle(t: number, length: number, speed: number, dwell: number, turn: number) {
  const drive = (1.5 * length) / speed;
  const leg = drive + dwell + turn;
  const x = cycle(t, 2 * leg);
  const back = x >= leg;
  const u = back ? x - leg : x;
  const s = u < drive ? ease(u / drive) : 1;
  const state: 'drive' | 'dwell' | 'turn' = u < drive ? 'drive' : u < drive + dwell ? 'dwell' : 'turn';
  const pivot = state === 'turn' ? ease((u - drive - dwell) / turn) : 0;
  return { along: back ? length * (1 - s) : length * s, heading: (back ? Math.PI : 0) + Math.PI * pivot, state };
}
