/** How an arm leads a pane of glass once round past a nozzle that stands still, so that glue goes on all along its edge. */
import { type Mat3, matMul, matVec, transpose } from '../../../../math/linear/mat3';
import type { Transform } from '../../../../math/linear/transform';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../../../math/linear/vec';
import { out } from '../../../frames';
import { newGood } from '../../../goods';
import type { Layout } from '../../../layout';
import { BEAD } from '../../../products/car/joints/flanges';
import { type Pane, glueLines } from '../../../products/car/joints/glue';
import { PANELS } from '../../../products/car/panels';
import type { Arm, Poses } from '../../arm/types';
import { fixedAs } from '../../moves/held';
import type { Planner } from '../../work/planner';
import type { Berth } from '../berth';
import type { Grasp } from './grasps';
import { holdOf, leads, standsAt } from './stands';

/** Where glue comes out, and which way. */
export interface Nozzle {
  id: string;
  tip: Vec3;
  way: Vec3;
}

/** From before the nozzle once round and back to there, and which of these poses the glue begins and ends at; and on back from there, for ways that need more room. */
export interface Round {
  poses: Poses;
  from: number;
  to: number;
  further: Poses;
}

/** It comes from so far before the nozzle, or that much further back, in such steps (m). */
const BEFORE = 0.18, FURTHER = 0.3, STEP = 0.03;
/** The pane may be turned about the nozzle in so many ways, and of the way round every so many poses are looked at. */
const TURNS = 4, LOOKS = 4;
/** Once round it is back where it was when no joint is further off than that (rad). */
const SAME = 0.01;

/** The nearest nozzle that is no further off than that. */
export function nozzleBy({ items }: Layout, [x, y]: Vec3, far: number): Nozzle | null {
  const all = [...items].flatMap(([id, { item: { at }, kind, it }]) => {
    if (!kind.glues) return [];
    const [ahead, left, high] = kind.glues(it), tip = out(at, { x: ahead, y: left, yaw: 0 });
    return [{ id, tip: [tip.x, tip.y, high] as Vec3, way: [Math.cos(at.yaw), Math.sin(at.yaw), 0] as Vec3, off: Math.hypot(tip.x - x, tip.y - y) }];
  });
  const [first] = all.sort((a, b) => a.off - b.off);
  return first && first.off < far ? { id: first.id, tip: first.tip, way: first.way } : null;
}

const columns = (a: Vec3, b: Vec3, c: Vec3): Mat3 => [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];

/** The pane where its glue begins, its inner face to the nozzle and turned that far about it, and how far off that it is at each further place on its way round. */
export function ledBy(what: Pane, { tip, way }: Pick<Nozzle, 'tip' | 'way'>, turn: number): { at: Transform; off: Vec3[] } {
  const dabs = glueLines()[what], { at } = PANELS[what], n = normalize(dabs.reduce((sum: Vec3, d) => sub(sum, d.n), [0, 0, 0])), wide: Vec3 = [0, 1, 0], a = normalize(sub(wide, scale(n, dot(wide, n))));
  const level = normalize(cross([0, 0, 1], way)), u = add(scale(level, Math.cos(turn)), scale(cross(way, level), Math.sin(turn)));
  const R = matMul(columns(u, cross(way, u), way), transpose(columns(a, cross(n, a), n))), first = sub(dabs[0].p, at);
  return { at: { R, p: sub(add(tip, scale(way, BEAD.high)), matVec(R, first)) }, off: [...dabs.slice(1), dabs[0]].map(({ p }) => matVec(R, sub(dabs[0].p, p))) };
}

/** All the ways round for a pane that is held like that. */
export function* roundsPast({ arm, planner, berth }: { arm: Arm; planner: Planner; berth: Berth }, grasp: Grasp, what: Pane, nozzle: Nozzle): Generator<undefined, Round[]> {
  const found: Round[] = [], k = Math.round(BEFORE / STEP) + 1, away = Array.from({ length: Math.round((BEFORE + FURTHER) / STEP) }, (_, i) => scale(nozzle.way, (i + 1) * STEP));
  for (let turn = 0; turn < TURNS; turn++) {
    const { at, off } = ledBy(what, nozzle, (turn * 2 * Math.PI) / TURNS);
    for (const q of standsAt(arm, at, grasp)) {
      yield;
      const line = leads(arm, at, grasp, off, q), back = leads(arm, at, grasp, away, q);
      if (line.length <= off.length || back.length < k || line.at(-1)!.some((v, j) => Math.abs(v - q[j]) > SAME)) continue;
      yield;
      const near = back.slice(0, k), poses = [...[...near].reverse(), ...line.slice(1, -1), ...near], held = { good: newGood(what), hold: holdOf(arm), fixed: fixedAs(arm, q, at), deep: grasp.deep };
      const isGood = poses.every((p, i) => i % LOOKS || berth.isOut(p, held)) && planner.isClear(poses, { held, gap: arm.grip.min, past: 'nozzle' });
      if (isGood) found.push({ poses, from: k - 1, to: k - 1 + off.length, further: back.slice(k) });
    }
  }
  return found;
}
