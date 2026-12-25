/** Draws sloping lanes: three tracks of small rollers each, rails between them, and a stop at the low end with a card for what comes there. */
import * as THREE from 'three';
import { FLOW, lanesOf } from '../../../../core/site/storage/parts/flow';
import { PAINT } from '../../paints';
import { block } from '../../shapes';

const { long, wide, tilt } = FLOW, ROLLER = 0.014, EVERY = 0.09, TRACKS = [-0.14, 0, 0.14];

/** Something long that lies along the lanes, `up` over their surface at its middle and `ahead` of their middle. */
function sloped(parent: THREE.Object3D, size: readonly [number, number, number], m: THREE.Material, y: number, z: number, up: number, ahead = 0): void {
  const o = block(parent, size, m);
  o.rotation.y = tilt;
  o.position.set(ahead * Math.cos(tilt) + up * Math.sin(tilt), y, z + (long / 2 - ahead) * Math.sin(tilt) + up * Math.cos(tilt));
}

let roller: THREE.BufferGeometry | undefined;

function rollers(parent: THREE.Object3D, bays: number): void {
  const n = Math.floor(long / EVERY), lanes = lanesOf(bays), at = new THREE.Matrix4();
  roller ??= new THREE.CylinderGeometry(ROLLER, ROLLER, 0.022, 10);
  const all = new THREE.InstancedMesh(roller, PAINT.yellow(), lanes.length * n * TRACKS.length);
  let k = 0;
  for (const { y, z } of lanes) for (const t of TRACKS) for (let i = 0; i < n; i++) {
    const s = (i + 0.5) * EVERY - long / 2;
    all.setMatrixAt(k++, at.makeTranslation(-s * Math.cos(tilt) - ROLLER * Math.sin(tilt), y + t, z + (long / 2 + s) * Math.sin(tilt) - ROLLER * Math.cos(tilt)));
  }
  [all.receiveShadow, all.userData.shared] = [true, true];
  parent.add(all);
}

export function drawLanes(group: THREE.Group, bays: number): void {
  const across = bays - 0.04;
  for (const { y, z } of lanesOf(bays)) {
    for (const t of TRACKS) for (const s of [-1, 1]) sloped(group, [long, 0.004, 0.028], PAINT.alu(), y + t + s * 0.015, z, -0.022);
    for (const s of [-1, 1]) sloped(group, [long, 0.008, 0.05], PAINT.alu(), y + s * (wide / 2 - 0.022), z, 0.012);
    block(group, [0.003, 0.12, 0.045], PAINT.panel(), long / 2 + 0.024, y, z - 0.012);
    block(group, [0.001, 0.075, 0.006], PAINT.trim(), long / 2 + 0.026, y, z + 0.012);
  }
  const levels = [...new Set(lanesOf(1).map((l) => l.z))];
  // What carries the lanes, from post to post at each side of a bay.
  for (const z of levels) for (let i = 0; i <= bays; i++) sloped(group, [long, 0.018, 0.045], PAINT.alu(), (i - bays / 2) * (1 - 0.018 / bays), z, -0.06);
  for (const z of levels) {
    // The rail at the front is the stop.
    block(group, [0.03, across, 0.075], PAINT.blue(), long / 2 + 0.008, 0, z - 0.03);
    block(group, [0.04, across, 0.05], PAINT.blue(), -long / 2 - 0.004, 0, z + long * Math.sin(tilt) - 0.09);
    block(group, [0.04, across, 0.04], PAINT.blue(), 0, 0, z + (long / 2) * Math.sin(tilt) - 0.08);
  }
  rollers(group, bays);
}
