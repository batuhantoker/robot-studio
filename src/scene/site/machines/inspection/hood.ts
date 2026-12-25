/** The hood of an inspection station, with the camera on it and the lamps in it. The belt is at z = 0. */
import * as THREE from 'three';
import { SIDE } from '../../../../core/site/belts/belt';
import { CAMERA, HOOD, LONG, edgeOf } from '../../../../core/site/machines/inspection/size';
import { PAINT, paint } from '../../paints';
import { bar, drum } from '../../shapes';
import { windowGlass } from '../cnc/door';
import { frame, hose, outline, rounded, sheet, slab } from '../cnc/plates';

export const at = (s: number): number => s - LONG / 2;
const X = [at(HOOD.from), at(HOOD.to)] as const, PANE = [[X[0] + 0.075, X[1] - 0.075], [0.06, 0.3]] as const;
const { opening: LOW, high: HIGH, wall: WALL } = HOOD;
/** The lamps lie across the lane, this far before and behind the camera's line. */
export const LAMPS = { off: 0.085, wide: 0.026, z: 0.338 } as const;

/** Both ways round, for what is on the left (1) and on the right (-1). */
export const beside = (side: number, a: number, b: number): [number, number] => [Math.min(side * a, side * b), Math.max(side * a, side * b)];

/** One side: a sheet with a window, dark on the inside. */
function wall(g: THREE.Group, side: number, half: number): void {
  const cutOut = () => {
    const s = outline([[X[0], 0.001], [X[1], 0.001], [X[1], LOW], [X[0], LOW]]);
    s.holes.push(rounded(new THREE.Path(), ...PANE, 0.03));
    return s;
  };
  sheet(g, 'y', cutOut(), beside(side, half - WALL + 0.003, half), PAINT.panel(), 0.004);
  sheet(g, 'y', cutOut(), beside(side, half - WALL, half - WALL + 0.0035), PAINT.trim(), 0);
  const [[a, b], [c, d]] = PANE;
  frame(g, 'y', [a - 0.014, b + 0.014], [c - 0.014, d + 0.014], 0.018, beside(side, half - 0.004, half + 0.004), PAINT.trim(), 0.04, 0.002);
  for (const x of X) slab(g, [x - 0.0025, x + 0.0025], beside(side, half - WALL - 0.002, half - 0.004), [0, LOW], PAINT.rubber(), 0.001);
}

/** The lid over it: the camera and its lamps are fixed in it. */
function lid(g: THREE.Group, half: number): void {
  const r = 0.045, shape = new THREE.Shape([[-half, LOW + 0.004], [half, LOW + 0.004]].map(([y, z]) => new THREE.Vector2(y, z)));
  shape.absarc(half - r, HIGH - r, r, 0, Math.PI / 2).absarc(r - half, HIGH - r, r, Math.PI / 2, Math.PI);
  sheet(g, 'x', shape, X, PAINT.panel(), 0.006, 8);
  slab(g, [X[0] + 0.005, X[1] - 0.005], [0.005 - half, half - 0.005], [LOW - 0.006, LOW + 0.005], PAINT.rubber(), 0);
  const line = LOW + 0.03;
  for (const s of [-1, 1]) {
    slab(g, [X[0] + 0.006, X[1] - 0.006], beside(s, half - 0.001, half + 0.0012), [line, line + 0.009], PAINT.blue(), 0);
    for (let i = 0; i < 6; i++) slab(g, [X[1] - 0.15 + i * 0.018, X[1] - 0.142 + i * 0.018], beside(s, half - 0.002, half + 0.0008), [LOW + 0.07, LOW + 0.13], PAINT.rubber(), 0);
    // The two locks that hold the lid down.
    for (const x of [X[0] + 0.05, X[0] + 0.19]) {
      bar(g, 0.012, PAINT.trim(), [x, s * (half - 0.002), LOW + 0.1], [x, s * (half + 0.004), LOW + 0.1], 24);
      slab(g, [x - 0.008, x + 0.008], beside(s, half + 0.003, half + 0.0055), [LOW + 0.098, LOW + 0.102], PAINT.rubber(), 0);
    }
  }
  for (const x of X) slab(g, beside(Math.sign(x), Math.abs(x) - 0.001, Math.abs(x) + 0.0012), [0.006 - half, half - 0.006], [line, line + 0.009], PAINT.blue(), 0);
}

/** On the lid, its lens looking down through it; and the housings of the lamps. */
function camera(g: THREE.Group, half: number): void {
  const x = at(CAMERA), dark = PAINT.trim(), top = HIGH + 0.012;
  slab(g, [x - 0.1, x + 0.1], [-0.08, 0.08], [HIGH - 0.002, top], PAINT.alu(), 0.003, 0.012);
  slab(g, [x - 0.085, x + 0.085], [-0.065, 0.065], [top, top + 0.115], dark, 0.006, 0.014);
  for (let i = 0; i < 6; i++) slab(g, [x - 0.06 + i * 0.022, x - 0.05 + i * 0.022], [-0.067, 0.067], [top + 0.02, top + 0.095], PAINT.rubber(), 0.001);
  bar(g, 0.014, PAINT.steel(), [x + 0.084, 0.03, top + 0.05], [x + 0.104, 0.03, top + 0.05], 6);
  hose(g, 0.006, [[x + 0.1, 0.03, top + 0.05], [x + 0.13, 0.03, top + 0.045], [x + 0.155, 0.03, top], [x + 0.158, 0.03, HIGH - 0.004]], PAINT.rubber());
  drum(g, 0.012, 0.01, PAINT.steel(), x + 0.158, 0.03, HIGH, 0.012, 6);
  drum(g, 0.034, 0.03, PAINT.rubber(), x, 0, LOW - 0.034, 0.04, 28);
  drum(g, 0.024, 0.002, paint('#20344e', 0.08, 0.3), x, 0, LOW - 0.0355, 0.024, 28);
  for (const s of [-1, 1]) slab(g, [x + s * LAMPS.off - LAMPS.wide / 2 - 0.005, x + s * LAMPS.off + LAMPS.wide / 2 + 0.005], [0.06 - half, half - 0.06], [LAMPS.z + 0.001, LOW - 0.005], PAINT.alu(), 0.002);
}

export function hood(g: THREE.Group, width: number): void {
  const half = edgeOf(width), gap = half - width / 2 - SIDE;
  for (const s of [-1, 1]) wall(g, s, half);
  lid(g, half);
  camera(g, half);
  if (gap < 0.01) return;
  // On a narrow lane it stands on beams that reach out from below the frame, with a floor on both sides.
  for (const x of [X[0] + 0.05, X[1] - 0.05]) slab(g, [x - 0.02, x + 0.02], [-half, half], [-0.165, -0.125], PAINT.alu(), 0.002);
  for (const s of [-1, 1]) {
    slab(g, X, beside(s, width / 2 + SIDE + 0.001, half - 0.002), [-0.012, -0.004], PAINT.trim(), 0);
    slab(g, X, beside(s, half - 0.01, half), [-0.165, 0.002], PAINT.panel(), 0.002);
  }
}

export function panes(g: THREE.Group, width: number): void {
  for (const s of [-1, 1]) sheet(g, 'y', rounded(new THREE.Shape(), ...PANE, 0.03), beside(s, edgeOf(width) - 0.016, edgeOf(width) - 0.011), windowGlass(), 0);
}
