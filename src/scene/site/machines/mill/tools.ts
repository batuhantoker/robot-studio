/** The mill's cutters in their holders, hanging down from the nose: a face mill, an end mill and a drill, and more like them that only wait in the wheel. */
import * as THREE from 'three';
import { TOOLS } from '../../../../core/site/machines/mill/milling';
import { PAINT } from '../../paints';
import { black, bright, fluted, gold } from '../cnc/cutters';
import { sheet, slab, turnedBody } from '../cnc/plates';

/** The cone and stud that go up into the spindle, the flange the wheel holds, and a body that ends in a nut. */
function holder(g: THREE.Group, body: number, nut: number): void {
  turnedBody(g, [[0, 0.09], [0.0075, 0.089], [0.0075, 0.08], [0.0045, 0.078], [0.0045, 0.07], [0.0085, 0.068], [0.013, 0.066], [0.0222, 0.002], [0.0222, 0]].reverse() as [number, number][], bright());
  turnedBody(g, [[0.0222, -0.019], [0.0318, -0.019], [0.0318, -0.0125], [0.0275, -0.0105], [0.0275, -0.0085], [0.0318, -0.0065], [0.0318, -0.002], [0.0222, -0.002]], bright(), 0, 0, 36);
  turnedBody(g, [[0, -body], [nut * 0.9, -body], [nut, -body + 0.002], [nut, -body + 0.018], [0.0205, -body + 0.02], [0.0205, -0.019]], bright());
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, o = slab(g, [nut - 0.003, nut + 0.0006], [-0.0022, 0.0022], [-body + 0.003, -body + 0.016], black(), 0);
    o.rotation.z = a;
  }
}

/** Five inserts, each in its seat with a gullet before it. */
function faceMill(g: THREE.Group, r: number, long: number): void {
  const body = 0.05, seats = 5, high = 0.024, plan = new THREE.Shape();
  holder(g, body, 0.0225);
  for (let i = 0; i < seats; i++) {
    const a = (i * 2 * Math.PI) / seats, to = a + (2 * Math.PI) / seats, at = (rr: number, b: number): [number, number] => [rr * Math.cos(b), rr * Math.sin(b)];
    if (!i) plan.moveTo(...at(r - 0.0012, a));
    plan.lineTo(...at(r - 0.011, a)).lineTo(...at(r - 0.0095, a + 0.32)).lineTo(...at(r - 0.0014, a + 0.5)).absarc(0, 0, r - 0.0014, a + 0.5, to, false);
  }
  sheet(g, 'z', plan, [-long + 0.0012, -long + high], black(), 0.0006, 8);
  turnedBody(g, [[r - 0.004, -long + high - 0.001], [r - 0.006, -long + high + 0.004], [0.0205, -body - 0.001]], black(), 0, 0, 40);
  for (let i = 0; i < seats; i++) {
    const seat = new THREE.Group();
    slab(seat, [r - 0.0095, r], [-0.0034, 0.0004], [-long, -long + 0.0095], gold(), 0.0007);
    seat.rotation.z = (i * 2 * Math.PI) / seats;
    g.add(seat);
  }
}

/** The tool with this number, its holder's gauge line at the origin. */
export function tool(g: THREE.Group, which: number): void {
  const { r, long } = TOOLS[which];
  if (which === 0) return faceMill(g, r, long);
  if (which === 1) {
    holder(g, 0.068, 0.025);
    return fluted(g, r, 3, long, 0.036, 0.068, bright());
  }
  holder(g, 0.066, 0.021);
  fluted(g, r, 2, long, 0.052, 0.066, bright(), 0.0024);
}

/** What else is in the wheel, by pocket: a chamfer mill, a tap, a small end mill, a ball mill, a boring bar. */
export const SPARES: readonly ((g: THREE.Group) => void)[] = [
  (g) => (holder(g, 0.062, 0.021), turnedBody(g, [[0.001, -0.108], [0.006, -0.102], [0.006, -0.062]], bright())),
  (g) => (holder(g, 0.066, 0.0175), fluted(g, 0.004, 3, 0.12, 0.022, 0.066, gold())),
  (g) => (holder(g, 0.062, 0.021), fluted(g, 0.005, 4, 0.104, 0.024, 0.062, black())),
  (g) => (holder(g, 0.068, 0.025), turnedBody(g, [[0, -0.122], [0.0042, -0.1205], [0.006, -0.116], [0.006, -0.068]], black())),
  (g) => (holder(g, 0.05, 0.0225), turnedBody(g, [[0, -0.13], [0.011, -0.13], [0.011, -0.05]], PAINT.trim()), slab(g, [0.006, 0.0135], [-0.003, 0.003], [-0.128, -0.12], gold(), 0.0006)),
];
