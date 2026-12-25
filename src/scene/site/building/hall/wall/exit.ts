/** A door for people beside everything else in a wall, with its green sign, and an extinguisher next to it. */
import * as THREE from 'three';
import { BESIDE, type HallSet, type Side, type Wall, type Way, postsOf } from '../../../../../core/site/building/parts/shell';
import { out } from '../../../../../core/site/frames';
import { once, PAINT, picture } from '../../../paints';
import { bar, block, drum } from '../../../shapes';
import { lit } from '../made-of/light';
import { SKIN, steelSkin } from '../made-of/skins';

const WIDE = 1, HIGH = 2.1;

/** The wall it is in: the back one, but for a hangar, whose back is all door. */
export const exitSide = ({ type }: HallSet): Side => (type === 'hangar' ? 'left' : 'back');

/** The first place from the corner that is clear of posts and of ways through the wall, or else a tighter one; null when there is none. */
export function exitPlace(set: HallSet, { side, length }: Wall, ways: readonly Way[]): number | null {
  const taken = [...postsOf(set, ways), ...ways].filter((o) => o.side === side).map((o) => [o.along, ('wide' in o ? o.wide : o.width + 2 * BESIDE) / 2]);
  for (const air of [0.6, 0.1]) for (let y = 1.7 - length / 2; y < length / 2 - 1; y += 0.25) {
    if (taken.every(([at, half]) => Math.abs(at - y) > half + WIDE / 2 + air && Math.abs(at - y - 0.85) > half + 0.12)) return y;
  }
  return null;
}

/** A plate that is lit from within. */
const plate = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Material => once(`plate ${key}`, () => lit(picture(key, w, h, draw)));

const runner = () => plate('exit', 256, 128, (g) => {
  g.fillStyle = '#12875a';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = g.fillStyle = '#ffffff';
  g.fillRect(158, 16, 62, 96);
  g.fillStyle = '#12875a';
  g.fillRect(168, 26, 42, 86);
  g.fillStyle = '#ffffff';
  g.lineWidth = 11;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.arc(128, 26, 9, 0, 7);
  g.fill();
  for (const line of [[[118, 42], [106, 72]], [[106, 72], [128, 84], [124, 108]], [[106, 72], [92, 92], [64, 92]], [[116, 46], [136, 56], [150, 50]], [[114, 46], [94, 48], [84, 64]]]) {
    g.beginPath();
    line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
});

const extinguisher = () => plate('extinguisher', 128, 128, (g) => {
  g.fillStyle = '#c8202f';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#ffffff';
  g.fillRect(48, 44, 32, 68);
  g.fillRect(56, 28, 16, 14);
  g.fillRect(40, 22, 40, 8);
});

export function drawExit(full: THREE.Group, wall: Wall, along: number): void {
  const yaw = wall.at.yaw, put = (x: number, y: number) => out(wall.at, { x, y: along + y, yaw: 0 });
  const box = (m: THREE.Material, x: number, deep: number, y: number, wide: number, z: number, high: number) => {
    const p = put(x + deep / 2, y);
    return block(full, [deep, wide, high], m, p.x, p.y, z, yaw);
  };
  const frame = steelSkin('door'), steel = PAINT.steel();
  for (const s of [-1, 1]) box(frame, -0.035, 0.14, (s * (WIDE + 0.07)) / 2, 0.07, 0, HIGH + 0.07);
  box(frame, -0.035, 0.14, 0, WIDE, HIGH, 0.07);
  box(SKIN.door(), -0.015, 0.11, 0, WIDE, 0.012, HIGH - 0.012);
  box(steel, -0.075, 0.03, 0, 0.8, 1.02, 0.045);
  for (const s of [-1, 1]) box(steel, -0.05, 0.05, s * 0.38, 0.05, 1.01, 0.065);
  const sign = (m: THREE.Material, y: number, wide: number, z: number, high: number) => {
    box(PAINT.panel(), -0.02, 0.12, y, wide + 0.02, z - 0.01, high + 0.02);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(wide, high).rotateX(Math.PI / 2), m), p = put(-0.022, y);
    face.position.set(p.x, p.y, z + high / 2);
    face.rotation.z = yaw - Math.PI / 2;
    full.add(face);
  };
  sign(runner(), 0, 0.4, HIGH + 0.2, 0.2);
  const beside = 0.85, p = put(-0.11, beside);
  drum(full, 0.075, 0.46, PAINT.red(), p.x, p.y, 0.62, 0.075, 20);
  drum(full, 0.075, 0.06, PAINT.red(), p.x, p.y, 1.08, 0.03, 20);
  drum(full, 0.02, 0.07, PAINT.plastic(), p.x, p.y, 1.14, 0.02, 10);
  const [a, b] = [put(-0.11, beside), put(-0.17, beside - 0.09)];
  bar(full, 0.01, PAINT.rubber(), [a.x, a.y, 1.18], [b.x, b.y, 1.1], 8);
  bar(full, 0.01, PAINT.rubber(), [b.x, b.y, 1.1], [b.x, b.y, 0.74], 8);
  sign(extinguisher(), beside, 0.2, 1.5, 0.2);
}
