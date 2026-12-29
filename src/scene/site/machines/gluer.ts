/** Draws the glue nozzle: it sits at the end of an arm on a post, and a hose brings it glue from a barrel that a pump on two columns presses empty. */
import * as THREE from 'three';
import { GLUER, type GluerMemory } from '../../../core/site/machines/gluer';
import type { Draw } from '../drawing';
import { PAINT, paint } from '../paints';
import { bar, block, drum, merged, moving } from '../shapes';

/** The valve that the nozzle sits on; the barrel, and the columns beside it (m). */
const VALVE = { long: 0.12, high: 0.1 }, BARREL = { r: 0.29, high: 0.88, low: 0.1 }, COLUMN = 0.34;
const GLUE = '#0b0c0d';

/** Round bends from place to place. */
function hose(parent: THREE.Group, places: readonly (readonly [number, number, number])[]): void {
  const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(places.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), 40, 0.022, 10), PAINT.rubber());
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
}

function pump(g: THREE.Group): void {
  const { x, long, wide, high } = GLUER.pump, { r, high: tall, low } = BARREL, top = high - 0.1, steel = PAINT.steel();
  block(g, [long, wide, low - 0.02], PAINT.frame(), x, 0, 0);
  drum(g, r, tall, paint('#2f62a6', 0.4, 0.2), x, 0, low, r, 40);
  for (const z of [0.02, tall / 3, (2 * tall) / 3, tall - 0.03]) drum(g, r + 0.012, 0.022, paint('#2f62a6', 0.4, 0.2), x, 0, low + z, r + 0.012, 40);
  for (const s of [1, -1]) {
    drum(g, 0.032, top - low, steel, x, s * COLUMN, low);
    block(g, [0.12, 0.09, 0.12], PAINT.frame(), x, s * COLUMN, low - 0.02);
  }
  block(g, [0.16, 2 * COLUMN + 0.1, 0.1], PAINT.yellow(), x, 0, top);
  // The plate that is pressed down into the barrel, and the pump on it.
  drum(g, r - 0.02, 0.05, steel, x, 0, low + tall - 0.01, r - 0.02, 40);
  drum(g, 0.075, 0.34, PAINT.trim(), x, 0, low + tall + 0.04);
  drum(g, 0.04, top - low - tall - 0.38, steel, x, 0, low + tall + 0.38);
  block(g, [0.14, 0.34, 0.42], PAINT.panel(), x - long / 2 + 0.07, 0, 0.62);
  block(g, [0.01, 0.22, 0.14], PAINT.trim(), x - long / 2 - 0.004, 0, 0.84);
}

export const drawGluer: Draw<{ height: number }, GluerMemory> = ({ set: { height } }) => {
  const group = new THREE.Group(), still = new THREE.Group(), { tip, arm, post, over, thick } = GLUER, back = -arm - post / 2, from = -tip.long - VALVE.long;
  block(still, [0.34, 0.34, 0.02], PAINT.frame(), back);
  for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) drum(still, 0.014, 0.034, PAINT.steel(), back + 0.13 * x, 0.13 * y, 0, 0.014, 8);
  block(still, [0.1, 0.1, height + over - 0.02], PAINT.alu(), back, 0, 0.02);
  block(still, [post, post, 0.02], PAINT.trim(), back, 0, height + over - 0.02);
  block(still, [arm + from, 0.05, 0.05], PAINT.alu(), (from - arm) / 2, 0, height - 0.025);
  block(still, [VALVE.long, thick, VALVE.high], PAINT.trim(), from + VALVE.long / 2, 0, height - VALVE.high / 2);
  bar(still, 0.026, PAINT.steel(), [from + 0.03, 0, height + 0.04], [from + 0.03, 0, height + 0.12]);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, tip.wide / 2, tip.long, 20).rotateZ(-Math.PI / 2), PAINT.yellow());
  nozzle.position.set(-tip.long / 2, 0, height);
  nozzle.castShadow = true;
  still.add(nozzle);
  pump(still);
  const { x, high } = GLUER.pump, level = Math.max(height + 0.3, high + 0.02);
  hose(still, [[x + 0.07, 0, high - 0.42], [x + 0.2, 0.05, high - 0.4], [x + 0.34, 0.1, (level + high) / 2 - 0.15], [back - 0.06, 0.09, level], [back + 0.16, 0.05, level - 0.04], [from + 0.03, 0, height + 0.12]]);
  group.add(merged(still));
  const drop = moving(new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.013, 12).rotateZ(-Math.PI / 2), paint(GLUE, 0.35)));
  drop.position.set(0.0065, 0, height);
  drop.visible = false;
  group.add(drop);
  return { group, pose: ({ on }) => void (drop.visible = on > 0) };
};
