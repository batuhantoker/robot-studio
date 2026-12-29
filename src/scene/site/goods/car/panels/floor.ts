/** The floor in one piece: pan with tunnel, seat beams and spare wheel well, firewall and cowl, rails, wheel houses and the towers of the front springs. */
import type * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { curve, ease } from '../../../../../core/site/car/body/curve';
import { type Stretch, off, piece } from '../../../../../core/site/car/body/path';
import { WHEEL } from '../../../../../core/site/car/body/surface';
import { FLANGE, SHEET } from '../../../../../core/site/car/joints/flanges';
import { SILLS } from '../../../../../core/site/car/joints/seams';
import { ACROSS } from '../../../../../core/site/car/lines/across';
import { CORNERS, LINES, arch } from '../../../../../core/site/car/lines/side';
import { beam, even, folds, pressed, turned } from '../sheet/forms';
import { straight } from '../sheet/net';
import { Sheet } from '../sheet/sheet';
import { UNDER, UP } from './side';

/** From the cowl down the firewall, along the floor, up under the rear seat, and up at the tail: x and z of the middle, and how far out it goes. */
const LINE = [
  [0.925, 0.815, 0.7], [0.918, 0.68, 0.71], [0.9, 0.5, 0.72], [0.865, 0.33, 0.708], [0.74, 0.18, 0.705], [0.61, 0.09, 0.705], [0.45, 0.075, 0.705],
  [0, 0.075, 0.705], [-0.39, 0.075, 0.705], [-0.47, 0.115, 0.705], [-0.53, 0.235, 0.705], [-0.62, 0.27, 0.705], [-0.93, 0.267, 0.705], [-0.985, 0.265, 0.705],
  [-0.988, 0.265, 0.497], [-1.3, 0.255, 0.496], [-1.62, 0.25, 0.497], [-1.679, 0.25, 0.545], [-1.683, 0.25, 0.77], [-1.835, 0.262, 0.77], [-1.862, 0.33, 0.77], [-1.866, 0.42, 0.77], [-1.862, 0.511, 0.66], [-1.9, 0.545, 0.604],
] as const;
/** Between these of them it reaches out to the sills. */
const [TOES, SEAT] = [3, 13];
const far = LINE.reduce<number[]>((all, p, i) => [...all, i ? all[i - 1] + Math.hypot(p[0] - LINE[i - 1][0], p[1] - LINE[i - 1][1]) : 0], []), long = far.at(-1)!;
const [px, pz] = [0, 1].map((k) => curve(...LINE.map((p, i) => [far[i] / long, p[k]] as const)));
function wide(u: number): number {
  let i = 1;
  while (i < far.length - 1 && u * long > far[i]) i++;
  return LINE[i - 1][2] + ((LINE[i][2] - LINE[i - 1][2]) * (u * long - far[i - 1])) / (far[i] - far[i - 1]);
}

/** Height pressed into it at a place: the tunnel, two beams under the seats, and a flat hill over the tank. */
function relief(x: number, y: number): number {
  const a = Math.abs(y), beam = (at: number) => 1 - ease(0.035, 0.055, Math.abs(x - at));
  const tunnel = (1 - ease(0.095, 0.16, a)) * (0.075 + 0.075 * ease(-0.45, 0.7, x)) * ease(-0.56, -0.44, x) * ease(0.9, 0.868, x);
  return tunnel + 0.055 * (beam(0.27) + beam(-0.12)) * ease(0.13, 0.17, a) + 0.014 * ease(-1.62, -1.56, x) * ease(-1.08, -1.14, x) * ease(0.4, 0.34, a);
}
/** A place on it. The firewall is bent back at the sides, as the windscreen above it is, and the rear end forward, as the tail is. */
function pan(u: number, v: number): Vec3 {
  const y = (2 * v - 1) * wide(u), x = px(u), z = pz(u), h = relief(x, y), up = ease(0.86, 0.6, x);
  return [x + h * (1 - up) - 0.115 * (y / 0.7) ** 2 * ease(0.45, 0.8, z) * (x > 0 ? 1 : 0) + 0.09 * (y / 0.77) ** 4 * ease(-1.72, -1.84, x), y, z + h * up];
}

const steps = (x: number) => (x < 0.5 && x > -0.4 ? 6 : x < -1 && x > -1.65 ? 3 : 1);
const US = far.flatMap((v, i) => (i ? even(steps(LINE[i][0])).slice(1).map((t) => (far[i - 1] + (v - far[i - 1]) * t) / long) : [0]));
const across = (...from: number[]) => from.flatMap((v) => (v ? [0.5 - v / 2, 0.5 + v / 2] : [0.5])).sort((a, b) => a - b);
/** Its underside is cut at the same places round the tunnel, so that neither sheet comes through the other. */
const VS = across(0, 0.13, 0.22, 0.34, 0.5, 0.64, 0.8, 1), BELOW = across(0, 0.13, 0.22, 0.34, 1);

/** `below` is what its underside and the wheel houses are coated with against stones. */
export function floor(m: THREE.Material, below: THREE.Material): THREE.Mesh[] {
  const s = new Sheet(), b = new Sheet(), seen = (sign: number) => (u: number): Vec3 => [sign * (px(u) > 0.6 ? -0.7 : px(u) < -1.8 ? 0.7 : 0), 0, sign * 0.7];
  pressed(s, pan, US, VS, seen(1), 0.92);
  pressed(b, pan, US, BELOW, seen(-1), 0.5);
  // The cowl: from the firewall up to the flange under the windscreen, and forward as a gutter.
  const cowl = (left: number, deep: number) => even(12).map(off(piece(ACROSS.foot, 0.025, 0.975), left, deep)), { deep, end } = FLANGE.glass;
  const lines = [cowl(-end, 0.08), cowl(-end, deep), cowl(-0.002, deep), cowl(0.004, 0.06), cowl(0.066, 0.06), cowl(0.066, 0.1)];
  folds(s, lines, [1, 0, 9], [0.6, 0.85, 0.5, 0.6, 0.5], true);
  for (const [k, y] of [[0, 9], [12, -9]]) folds(s, [[lines[2][k], cowl(0.066, 0.034)[k]], [lines[3][k], lines[4][k]]], [0, y, 0], 0.5, true);
  for (const side of [1, -1]) half(s, b, side);
  // Across the front: a beam for the bumper, and a frame over it for lamps and lock.
  beam(s, [-0.6, -0.42, 0, 0.42, 0.6].map((y): Vec3 => [1.84 - 0.12 * (y / 0.6) ** 2, y, 0.33]), 0.045, 0.11, 0.85);
  beam(s, [-0.62, -0.36, 0, 0.36, 0.62].map((y): Vec3 => [1.79 - 0.09 * (y / 0.6) ** 2, y, 0.565]), 0.05, 0.03, 0.85);
  return [s.mesh(m), b.mesh(below)];
}

/** What is there once on each side. */
function half(s: Sheet, b: Sheet, side: number): void {
  const at = (points: readonly Vec3[]) => points.map(([x, y, z]): Vec3 => [x, side * y, z]), to = (line: Stretch, n: number, a = 0, b = 1) => at(even(n).map((t) => line(a + (b - a) * t)));
  const eye = ([x, y, z]: Vec3): Vec3 => [x, side * y, z], lines = LINES;
  beam(s, at([[0.6, 0.43, 0.045], [0.78, 0.43, 0.09], [0.95, 0.425, 0.235], [1.12, 0.42, 0.31], [1.3, 0.42, 0.33], [1.83, 0.42, 0.33]]), 0.075, [0.05, 0.08, 0.11, 0.115, 0.115, 0.11], 0.85);
  beam(s, at([[-0.4, 0.44, 0.035], [-0.56, 0.44, 0.12], [-0.7, 0.44, 0.205], [-1.86, 0.44, 0.2]]), 0.07, [0.05, 0.08, 0.09, 0.09], 0.6);
  beam(s, at([[1.79, 0.42, 0.385], [1.75, 0.42, 0.55]]), 0.03, 0.05, 0.85, [1, 0, 0]);
  // The rail under the flange of the front wing, the sill, and the plate behind the front pillar.
  beam(s, to(off(lines.bonnet, -0.006, FLANGE.rail.deep + SHEET + 0.022), 13, 0, 0.91), 0.05, 0.044, 0.85, [0.2, 0.15 * side, 1]);
  const sill = UNDER.slice(2, -1).map(SILLS), beside = (z: number) => sill.map(([x, y]): Vec3 => [x, y - SHEET, z]);
  const up = US.filter((u) => u * long > far[TOES] - 1e-6 && u * long < far[SEAT] + 1e-6).map((u) => pan(u, 1));
  // Bent in where the wheel houses reach furthest.
  folds(s, [up, up.map(([x]): Vec3 => [Math.min(0.855, Math.max(-0.967, x)), 0.705, WHEEL.z]), up.map(([x]): Vec3 => [x, 0.705, 0.04])].map(at), eye([0, 9, 3]), 0.6, true);
  folds(s, [sill.map(([x]): Vec3 => [x, 0.705, 0.04]), beside(0.04), beside(0)].map(at), eye([0, 9, 3]), [0.7, 0.8], true);
  const { deep, ledge, end } = FLANGE.door, plate = ([past, down]: readonly [number, number]) => at(UP.slice(0, 8).map(off(lines.front, -past, down)));
  folds(s, ([[end, deep + 2 * SHEET], [ledge + 0.002, deep + 2 * SHEET], [ledge + 0.002, deep + 0.039], [-0.036, deep + 0.039], [-0.034, 0.14]] as const).map(plate), eye([-1, -3, 0.4]), 0.75, true);
  // From the boot's floor and its rear wall out to the rear wing, as far up as its lamp.
  const tail = off(straight(arch(WHEEL.rear, 155), CORNERS.heel), 0.03, 0.018), corner: Vec3[] = [[-1.655, 0.775, 0.312], [-1.68, 0.775, 0.245], [-1.75, 0.76, 0.256], [-1.777, 0.76, 0.33], [-1.781, 0.76, 0.42], [-1.82, 0.65, 0.51]];
  folds(s, [corner, [...[0, 0.15, 0.35, 0.6, 0.92].map(tail), off(lines.floor, -0.001, 0.0605)(0.05)]].map(at), eye([-1, 0, 0.9]), 0.7, true);
  house(s, b, side, WHEEL.front, 0.47, [-13, ...even(17).map((t) => 202 * t)]);
  house(s, b, side, WHEEL.rear, 0.5, [...even(17).map((t) => 202 * t - 22), 190]);
  const axis: Vec3 = [0, side, 0];
  for (const x of [WHEEL.front, WHEEL.rear]) {
    // The hub with its brake disc.
    const hub = [[0.135, 0.685, 0.8], [0.135, 0.707, 0.8], [0.075, 0.707, 0.7], [0.07, 0.732, 0.8], [0.03, 0.732, 0.9], [0.03, 0.744, 0.9], [0, 0.744, 0.9]] as const;
    turned(s, { line: hub, at: [x, 0, WHEEL.z], axis, sides: 16, sharp: true });
    turned(s, { line: [[0.05, 0.47, 0.5], [0.05, 0.685, 0.6], [0.135, 0.685, 0.6]], at: [x, 0, WHEEL.z], axis, sides: 9, sharp: true });
  }
  turned(s, { line: [[0, 0.668], [0.045, 0.668], [0.05, 0.655], [0.088, 0.655], [0.102, 0.64], [0.128, 0.505]], at: [WHEEL.front - 0.02, side * 0.545, 0], axis: [0, 0, 1], sides: 14 });
}

/** A wheel house, from the flange inside the arch in to `inner`; coated on the wheel's side. It goes on down behind the bumper, or one looks under that through to the other side. */
function house(s: Sheet, b: Sheet, side: number, x: number, inner: number, angles: readonly number[]): void {
  const { deep, end } = FLANGE.arch, [from, till] = [angles[0], angles.at(-1)!], edge: Stretch = (t) => arch(x, from + (till - from) * t), flip = ([a, b, c]: Vec3): Vec3 => [a, side * b, c];
  const ring = (r: number, y: number) => angles.map((v) => { const a = (v * Math.PI) / 180; return flip([x + r * Math.cos(a), y, WHEEL.z + r * Math.sin(a)]); });
  // Without the flange where the rear wing ends in an edge.
  const short = (v: number) => x < 0 && v > 150 && v < 160;
  const rim = (left: number, y: number) => ring(0.36, y).map((p, i) => (short(angles[i]) ? p : flip(off(edge, left, deep + SHEET)((angles[i] - from) / (till - from)))));
  const lines = [rim(-end, 0.82), rim(0.012, 0.8), ring(0.36, 0.76), ring(0.36, inner + 0.045), ring(0.3, inner), ring(0.08, inner - 0.004)];
  folds(b, lines, flip([x, 1, WHEEL.z]), [0.45, 0.3, 0.35, 0.35, 0.35]);
  folds(s, lines, flip([x, 1, WHEEL.z]), 0.85, 'behind');
}
