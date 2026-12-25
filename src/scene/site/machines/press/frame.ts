/** What stands still of the press: a cabinet with the bed on it, two thick plates cut out like a C, and the head between them. */
import * as THREE from 'three';
import { BED, FRAME, HEAD, LIGHT, LOWER, MIDDLE, THROAT } from '../../../../core/site/machines/press/size';
import { PAINT, paint } from '../../paints';
import { bar, drum } from '../../shapes';
import { LAMP, lit } from '../cnc/fused';
import { frame, hose, outline, rounded, sheet, slab } from '../cnc/plates';
import { signs } from '../cnc/signs';

type Span = [from: number, to: number];
const { back: B, front: F, plate: PLATE } = FRAME, W = FRAME.wide / 2, TOP = 1.72, COVER = HEAD.front - 0.008;
/** The gauge for the force: its middle on the front of the head, and its radius. */
export const GAUGE = { x: COVER + 0.023, y: -0.15, z: 1.475, r: 0.046 } as const;
export const LAMPS = [-0.2, 0.2, TOP - 0.004] as const;

const beside = (side: number, a: number, b: number): Span => [Math.min(side * a, side * b), Math.max(side * a, side * b)];

/** The cabinet with the pump in it, and its door. */
function cabinet(g: THREE.Group): void {
  const x = F - 0.012, black = PAINT.rubber(), [lo, hi, w] = [0.12, 0.7, W - 0.045];
  slab(g, [B + 0.02, x - 0.02], [0.02 - W, W - 0.02], [0, 0.062], PAINT.trim(), 0.003);
  slab(g, [B, x], [-W, W], [0.06, 0.785], PAINT.panel(), 0.007);
  slab(g, [B + 0.008, x - 0.008], [0.008 - W, W - 0.008], [0.784, 0.801], black, 0);
  slab(g, [x - 0.001, x + 0.0012], [0.008 - W, W - 0.008], [0.742, 0.752], PAINT.blue(), 0);
  for (const s of [-1, 1]) slab(g, [B + 0.008, x - 0.008], beside(s, W - 0.001, W + 0.0012), [0.742, 0.752], PAINT.blue(), 0);
  for (const z of [lo, hi]) slab(g, [x - 0.002, x + 0.0008], [-w, w], [z - 0.0016, z + 0.0016], black, 0);
  for (const y of [-w, w]) slab(g, [x - 0.002, x + 0.0008], [y - 0.0016, y + 0.0016], [lo, hi], black, 0);
  for (const z of [lo + 0.08, hi - 0.08]) bar(g, 0.007, PAINT.steel(), [x + 0.004, w, z - 0.03], [x + 0.004, w, z + 0.03], 14);
  slab(g, [x - 0.001, x + 0.004], [0.03 - w, 0.056 - w], [0.38, 0.5], PAINT.trim(), 0.002);
  slab(g, [x + 0.003, x + 0.016], [0.037 - w, 0.049 - w], [0.392, 0.468], PAINT.steel(), 0.003);
  for (let i = 0; i < 7; i++) slab(g, [x - 0.002, x + 0.001], [-0.11, 0.11], [0.165 + i * 0.016, 0.172 + i * 0.016], black, 0);
  signs(g, x, 0.17, 0.63);
}

/** The bed with its slots, and the lower tool held down on it. */
function bed(g: THREE.Group): void {
  const { long, wide, high, nest, cut: [l, w] } = LOWER, top = BED + high, floor = top - nest, steel = PAINT.steel(), tool = TOOL(), black = PAINT.rubber(), x0 = MIDDLE - long / 2, x1 = MIDDLE + long / 2;
  slab(g, [B, F], [-W, W], [0.8, BED - 0.002], PAINT.frame(), 0.005);
  slab(g, [THROAT, F - 0.004], [0.004 - W, W - 0.004], [BED - 0.004, BED], paint('#9aa1a8', 0.42, 0.75), 0.001);
  for (const s of [-1, 1]) {
    slab(g, [THROAT, F - 0.003], beside(s, 0.146, 0.158), [BED - 0.001, BED + 0.0004], black, 0);
    slab(g, [F - 0.004, F + 0.0006], beside(s, 0.146, 0.158), [BED - 0.022, BED - 0.003], black, 0);
    slab(g, [F - 0.004, F + 0.0006], beside(s, 0.139, 0.165), [BED - 0.034, BED - 0.02], black, 0);
    // A clamp on each side, its bolt in the slot.
    slab(g, [MIDDLE - 0.022, MIDDLE + 0.022], beside(s, wide / 2 - 0.016, 0.176), [BED + 0.03, BED + 0.042], steel, 0.002);
    slab(g, [MIDDLE - 0.02, MIDDLE + 0.02], beside(s, 0.164, 0.176), [BED, BED + 0.031], steel, 0.001);
    bar(g, 0.0095, steel, [MIDDLE, s * 0.152, BED + 0.04], [MIDDLE, s * 0.152, BED + 0.052], 6);
    bar(g, 0.0055, steel, [MIDDLE, s * 0.152, BED + 0.05], [MIDDLE, s * 0.152, BED + 0.064], 12);
    slab(g, [x0, x1], beside(s, w / 2, wide / 2), [BED + 0.043, top], tool, 0.0015);
    slab(g, [x0, x1], beside(s, wide / 2 - 0.018, wide / 2), [BED, BED + 0.03], tool, 0.0015);
  }
  slab(g, [x0, x1], [0.018 - wide / 2, wide / 2 - 0.018], [BED, floor], tool, 0);
  for (const s of [-1, 1]) slab(g, [x0, x1], beside(s, w / 2, wide / 2 - 0.018), [floor - 0.001, BED + 0.044], tool, 0);
  for (const [a, b] of [[x0, MIDDLE - l / 2], [MIDDLE + l / 2, x1]] as const) slab(g, [a, b], [-w / 2, w / 2], [floor, top], tool, 0);
  slab(g, [MIDDLE - l / 2, MIDDLE + l / 2], [-w / 2, w / 2], [floor - 0.001, floor + 0.0002], paint('#5d646b', 0.5, 0.6), 0);
}

/** The steel of the tools. */
export const TOOL = (): THREE.MeshStandardMaterial => paint('#99a1a9', 0.42, 0.62);

/** Two plates cut out like a C, what closes the gap between them, and the cylinder that stands in it. */
function head(g: THREE.Group): void {
  const r = 0.035, dark = PAINT.trim(), low = HEAD.low, inner = W - PLATE;
  for (const s of [-1, 1]) {
    const c = new THREE.Shape().moveTo(B, BED - 0.004).lineTo(THROAT, BED - 0.004).lineTo(THROAT, low - r);
    c.absarc(THROAT + r, low - r, r, Math.PI, Math.PI / 2, true).lineTo(HEAD.front, low).lineTo(HEAD.front, 1.6).lineTo(0.135, TOP).lineTo(B, TOP);
    sheet(g, 'y', c, beside(s, inner, W), PAINT.panel(), 0.006, 6);
    for (const [x, z] of [[-0.21, 0.98], [-0.21, 1.2], [-0.21, 1.62], [0.12, 1.42]]) {
      bar(g, 0.017, PAINT.steel(), [x, s * (W - 0.002), z], [x, s * (W + 0.0015), z], 24);
      bar(g, 0.0095, PAINT.rubber(), [x, s * W, z], [x, s * (W + 0.0019), z], 6);
    }
  }
  slab(g, [THROAT - 0.02, THROAT - 0.004], [-inner, inner], [BED - 0.004, low + 0.01], lit(paint('#5d6973', 0.6, 0.1), 0.14), 0);
  slab(g, [B + 0.012, B + 0.02], [-inner, inner], [BED - 0.004, TOP - 0.01], dark, 0);
  slab(g, [THROAT - 0.02, COVER - 0.004], [-inner, inner], [low + 0.004, low + 0.014], dark, 0);
  sheet(g, 'y', outline([[COVER, low + 0.004], [COVER, 1.594], [0.128, TOP - 0.012], [B + 0.014, TOP - 0.012], [B + 0.014, TOP - 0.02], [0.124, TOP - 0.02], [COVER - 0.008, 1.59], [COVER - 0.008, low + 0.004]]), [-inner + 0.0005, inner - 0.0005], dark, 0);
  slab(g, [COVER - 0.002, COVER + 0.0012], [0.012 - inner, inner - 0.012], [low + 0.032, low + 0.042], PAINT.blue(), 0);
  // Where rod and guides come out, and the lamp beside them.
  for (const [y, R] of [[0, 0.052], [-0.11, 0.025], [0.11, 0.025]]) drum(g, R, 0.02, PAINT.steel(), MIDDLE, y, low - 0.015, R, 32);
  slab(g, [0.16, 0.186], [-0.2, 0.2], [low - 0.006, low + 0.006], PAINT.alu(), 0.002);
  slab(g, [0.164, 0.182], [-0.19, 0.19], [low - 0.0075, low - 0.0055], LAMP(), 0);
  cylinder(g, TOP - 0.012);
}

/** Its upper end stands out of the head, with the two hoses it is driven by. */
function cylinder(g: THREE.Group, z: number): void {
  const dark = PAINT.frame(), steel = PAINT.steel(), end = HEAD.high;
  drum(g, 0.092, 0.014, steel, MIDDLE, 0, z, 0.092, 36);
  drum(g, 0.074, end - z - 0.012, dark, MIDDLE, 0, z + 0.012, 0.074, 36);
  drum(g, 0.07, 0.006, dark, MIDDLE, 0, end - 0.001, 0.064, 36);
  for (let i = 0; i < 8; i++) drum(g, 0.0075, 0.009, steel, MIDDLE + 0.083 * Math.cos((i + 0.5) * Math.PI / 4), 0.083 * Math.sin((i + 0.5) * Math.PI / 4), z + 0.013, 0.0075, 6);
  for (const [y, up] of [[-0.03, 0.03], [0.03, 0.05]]) {
    bar(g, 0.013, steel, [MIDDLE - 0.06, y, z + up], [MIDDLE - 0.09, y, z + up], 6);
    hose(g, 0.0095, [[MIDDLE - 0.085, y, z + up], [MIDDLE - 0.12, y, z + up + 0.004], [-0.17, y, z + up - 0.005], [-0.2, y, z + 0.01], [-0.203, y, z - 0.01]], PAINT.rubber(), 28);
    drum(g, 0.015, 0.008, PAINT.plastic(), -0.203, y, z);
  }
}

/** The posts of the light curtain, with what holds them, and the frames of the guards at the sides. */
function guards(g: THREE.Group): void {
  const { x, half, post, from, to, low, high } = LIGHT, a = x - post / 2 + 0.003, b = x + post / 2;
  for (const s of [-1, 1]) {
    slab(g, [a, b], beside(s, half + 0.002, half + post - 0.002), [from, to], PAINT.yellow(), 0.003, 0.008);
    for (const z of [from, to]) slab(g, [a - 0.001, b + 0.001], beside(s, half + 0.001, half + post - 0.001), [z - 0.007, z + 0.007], PAINT.plastic(), 0.002, 0.008);
    slab(g, [x - 0.011, x + 0.011], beside(s, half - 0.0005, half + 0.004), [low, high], paint('#15181b', 0.12, 0.1), 0);
    for (const z of [0.83, 1.2]) slab(g, [F - 0.02, a + 0.004], beside(s, half + 0.012, W - 0.013), [z - 0.012, z + 0.012], PAINT.steel(), 0.001);
    frame(g, 'y', [THROAT + 0.003, F - 0.004], [BED + 0.002, HEAD.low - 0.002], 0.02, beside(s, W - 0.012, W - 0.001), PAINT.alu(), 0.012, 0.002);
  }
}

export function panes(g: THREE.Group, m: THREE.Material): void {
  for (const s of [-1, 1]) sheet(g, 'y', rounded(new THREE.Shape(), [THROAT + 0.02, F - 0.02], [BED + 0.02, HEAD.low - 0.02], 0.006), beside(s, W - 0.009, W - 0.004), m, 0);
}

/** A dial with its marks; the needle is drawn apart. */
function gauge(g: THREE.Group): void {
  const { x, y, z, r } = GAUGE, dark = PAINT.rubber();
  bar(g, r + 0.006, PAINT.steel(), [COVER, y, z], [x, y, z], 40);
  bar(g, r, paint('#f4f6f7', 0.4), [COVER, y, z], [x + 0.0006, y, z], 40);
  for (let i = 0; i <= 10; i++) {
    const a = (-135 + 27 * i) * (Math.PI / 180), long = i % 5 ? 0.005 : 0.009, m = i > 8 ? PAINT.red() : dark, mid = r - 0.004 - long / 2;
    const tick = slab(g, [x + 0.0005, x + 0.0011], [-0.0009, 0.0009], [mid - long / 2, mid + long / 2], m, 0), hub = new THREE.Group();
    hub.position.set(0, y, z);
    hub.rotation.x = -a;
    hub.add(tick);
    g.add(hub);
  }
}

export function still(g: THREE.Group): void {
  cabinet(g);
  bed(g);
  head(g);
  guards(g);
  gauge(g);
}
