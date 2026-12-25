/** Draws the wheels in a split that send goods aside: rows of them in a dark plate, each on a little turntable. */
import * as THREE from 'three';
import type { Fork } from '../../../../core/site/belts/parts/fork';
import { fieldOf } from '../../../../core/site/belts/parts/wheels';
import { PAINT, once, picture } from '../../paints';
import { block, moving } from '../../shapes';

/** Of a wheel, and of what it turns on, and how far the plate lies below what the wheels carry (m). */
const R = 0.027, WIDE = 0.022, TABLE = 0.033, LOWER = 0.007;
/** From wheel to wheel across (m). */
const APART = 0.075;

/** A tyre with dark marks round it, by which its rolling can be seen. */
const tyre = () => once('tyre', () => new THREE.MeshStandardMaterial({ roughness: 0.6, map: picture('tyre', 64, 16, (g) => {
  g.fillStyle = '#aab2b9';
  g.fillRect(0, 0, 64, 16);
  g.fillStyle = '#59626a';
  for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 2, 16);
}) }));

export function drawField(group: THREE.Group, fork: Fork, height: number): (turns: readonly number[], ran: number) => void {
  const { from, pitch, rows, half } = fieldOf(fork), { aside } = fork, long = rows * pitch, across = Math.max(2, Math.round((2 * half) / APART)), apart = (2 * half) / across;
  block(group, [long - 0.004, 2 * half - 0.004, 0.07], PAINT.trim(), from + long / 2, 0, height - LOWER - 0.07);
  const spots = Array.from({ length: rows * across }, (_, i) => ({ row: Math.floor(i / across), x: from + (Math.floor(i / across) + 0.5) * pitch, y: ((i % across) + 0.5) * apart - half }));
  const tables = new THREE.InstancedMesh(new THREE.CylinderGeometry(TABLE, TABLE, 0.004, 28).rotateX(Math.PI / 2), PAINT.plastic(), spots.length);
  const wheels = moving(new THREE.InstancedMesh(new THREE.CylinderGeometry(R, R, WIDE, 24), tyre(), spots.length));
  const turn = new THREE.Matrix4(), roll = new THREE.Matrix4();
  spots.forEach(({ x, y }, i) => tables.setMatrixAt(i, turn.identity().setPosition(x, y, height - LOWER + 0.001)));
  tables.receiveShadow = wheels.castShadow = wheels.receiveShadow = true;
  group.add(tables, wheels);
  let shown = '';
  const show = (turns: readonly number[], ran: number) => {
    const now = `${ran} ${turns}`;
    if (now === shown) return;
    shown = now;
    spots.forEach(({ row, x, y }, i) => wheels.setMatrixAt(i, turn.makeRotationZ(turns[row] * aside).multiply(roll.makeRotationY(ran / R)).setPosition(x, y, height - R)));
    wheels.instanceMatrix.needsUpdate = true;
  };
  show(Array<number>(rows).fill(0), 0);
  return show;
}
