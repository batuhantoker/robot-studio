/** The panel of the press on its arm: a small screen, a key and a lamp, start and hold, and the red button that stops it. */
import * as THREE from 'three';
import { FRAME, PANEL } from '../../../../core/site/machines/press/size';
import { PAINT, once, picture } from '../../paints';
import { bar, drum } from '../../shapes';
import { rounded, sheet, slab } from '../cnc/plates';

const { x: X, y: Y, z: Z, deep, wide, high } = PANEL, FACE = X + deep / 2, W = wide / 2, H = high / 2;
const SCREEN = { wide: 0.148, high: 0.093, z: Z + 0.075 } as const;

export function panel(g: THREE.Group): void {
  const dark = PAINT.trim(), steel = PAINT.steel(), arm = 0.16, up = Z + 0.05, side = FRAME.wide / 2;
  const knob = (r: number, m: THREE.Material, y: number, z: number, out: number, from = 0, sides = 24) => bar(g, r, m, [FACE + 0.003 + from, y, z], [FACE + 0.003 + from + out, y, z], sides);
  sheet(g, 'x', rounded(new THREE.Shape(), [Y - W, Y + W], [Z - H, Z + H], 0.012), [X - deep / 2, FACE], PAINT.panel(), 0.005);
  sheet(g, 'x', rounded(new THREE.Shape(), [Y - W + 0.012, Y + W - 0.012], [Z - H + 0.012, Z + H - 0.012], 0.008), [FACE - 0.002, FACE + 0.003], dark, 0.001);
  // Out of the side of the press, round a joint, and into its back.
  slab(g, [arm - 0.04, arm + 0.04], [side - 0.001, side + 0.007], [up - 0.04, up + 0.04], dark, 0.003);
  bar(g, 0.018, PAINT.panel(), [arm, side, up], [arm, Y, up], 20);
  drum(g, 0.026, 0.056, dark, arm, Y, up - 0.028);
  bar(g, 0.018, PAINT.panel(), [arm, Y, up], [X - deep / 2 + 0.004, Y, up], 20);
  const low = Z - 0.022, stop = Z - 0.092;
  for (const [y, m] of [[-0.055, PAINT.green()], [-0.018, PAINT.panel()]] as const) {
    knob(0.0145, steel, Y + y, low, 0.004);
    knob(0.0115, m, Y + y, low, 0.009);
  }
  knob(0.0145, steel, Y + 0.02, low, 0.004);
  knob(0.0115, PAINT.rubber(), Y + 0.02, low, 0.013);
  slab(g, [FACE + 0.0155, FACE + 0.017], [Y + 0.019, Y + 0.021], [low, low + 0.01], PAINT.panel(), 0);
  knob(0.0095, steel, Y + 0.057, low, 0.004);
  knob(0.007, PAINT.blue(), Y + 0.057, low, 0.0075);
  knob(0.034, PAINT.yellow(), Y, stop, 0.004, 0, 36);
  knob(0.014, steel, Y, stop, 0.022);
  knob(0.023, PAINT.red(), Y, stop, 0.014, 0.02, 32);
}

/** How the force climbs while the ram goes down, and a line it has to stay below. */
const face = () => picture('press screen', 296, 186, (c) => {
  c.fillStyle = '#10202b';
  c.fillRect(0, 0, 296, 186);
  c.fillStyle = '#1d3645';
  c.fillRect(0, 0, 296, 22);
  for (let i = 0; i < 4; i++) c.fillRect(20, 48 + i * 34, 256, 2);
  for (let i = 0; i < 6; i++) c.fillRect(20 + i * 51, 34, 2, 134);
  c.strokeStyle = '#e4a23a';
  c.lineWidth = 3;
  c.setLineDash([9, 7]);
  c.beginPath();
  c.moveTo(20, 50);
  c.lineTo(276, 50);
  c.stroke();
  c.setLineDash([]);
  c.strokeStyle = '#58c6a4';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(20, 164);
  c.lineTo(150, 158);
  c.bezierCurveTo(190, 154, 196, 74, 222, 66);
  c.lineTo(248, 64);
  c.lineTo(254, 164);
  c.lineTo(276, 164);
  c.stroke();
});

export function screen(): THREE.Mesh {
  const map = face(), m = once('press screen', () => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.75, roughness: 0.25 }));
  const o = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.wide, SCREEN.high).rotateY(Math.PI / 2).rotateX(Math.PI / 2), m);
  o.position.set(FACE + 0.0036, Y, SCREEN.z);
  return o;
}
