/** An arm that works on a stage, for tests that load no robot: the joints of a preset, a tool in line with the last of them, and a small box at every joint that runs into things. */
import { readFileSync } from 'node:fs';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import { rodrigues } from '@/core/math/linear/mat3';
import { applyTransform } from '@/core/math/linear/transform';
import { type Vec3, cross, normalize } from '@/core/math/linear/vec';
import { homePose } from '@/core/robot/config/pose';
import { parseRobot } from '@/core/robot/schema/parse';
import type { Solid } from '@/core/site/kind';
import { readied } from '@/core/site/robots/arm/ready';
import type { Arm, Grip } from '@/core/site/robots/arm/types';
import { endOf } from '@/core/site/robots/arm/upright';
import { Plant } from '@/core/site/run/plant';
import { overlap } from '@/core/site/solids';
import type { Covers } from '@/core/site/surface/finishes';
import type { Item, Settings, Spot } from '@/core/site/types';
import { CUPS, JAWS as ROUND, bigArm } from './car/big';
import { chain, site } from './made';

const JAWS: Grip = { min: 0, max: 0.14, takes: 'sides' };
/** Of the box at a joint, and how far above the working end the one of the tool begins (m). */
const WIDE = 0.06, ABOVE = 0.06;

interface Built {
  /** How high it is bolted on (m). */
  up?: number;
  grip?: Grip;
  lifts?: number | null;
  preset?: string;
  /** For a tool that works on surfaces. */
  covers?: Covers;
  /** An arm that is large enough for a car: with a spot welding gun, or with what `covers` things, or with cups for its panels, or jaws for its wheels. */
  big?: boolean | 'cups' | 'jaws';
}

export function armAt(at: Spot, { up = 0, covers, grip = covers ? { min: 0, max: 0 } : JAWS, lifts = null, preset = 'iiwa14', big }: Built = {}): Arm {
  if (big) return { ...bigArm(at, up, covers, big === 'cups' ? CUPS : big === 'jaws' ? ROUND : undefined), lifts };
  const { x, y, yaw } = at, spec = parseRobot(JSON.parse(readFileSync(`presets/studio/${preset}.json`, 'utf8'))), chain = chainFromSpec(spec);
  const approach = normalize(chain.joints.at(-1)!.axis), side = normalize(cross(approach, Math.abs(approach[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const joints = (q: readonly number[]): Vec3[] => [...chainFrames(chain, q).origins.slice(1), endOf(arm, q).p].map((p) => applyTransform(arm.base, p));
  const arm: Arm = {
    chain, tool: { approach, side, beyond: 0.1 }, grip, covers, lifts, base: { R: rodrigues([0, 0, 1], yaw), p: [x, y, up] }, ready: [],
    touches: (q, solids) => joints(q).map(([bx, by, bz], i, { length }): Solid => ({ part: 'arm', shape: 'box', at: { x: bx, y: by, z: bz + (i === length - 1 ? ABOVE : -WIDE / 2), yaw: 0 }, size: [WIDE, WIDE, WIDE] }))
      .some((b) => b.at.z < 0 || solids.some((s) => overlap(s, b) > 0)),
    bars: (q) => joints(q).map((to, i, all) => ({ from: i ? all[i - 1] : [x, y, up], to, wide: WIDE })),
  };
  arm.ready = readied(arm, homePose(spec), () => true)!;
  return arm;
}

const LOW = { width: 0.3, height: 0.65 };
/** Metal blocks come on a belt that ends beside whoever stands at the origin, 0.65 m away. */
export const feed = (every = 5): Item[] => chain({ x: -1.6, y: 0.5, yaw: 0 }, ['infeed-1', { ...LOW, what: 'blank', every }], ['belt-1', { ...LOW, length: 1.2 }]);
/** A belt that takes them away from there on. */
export const away = (n: number, x: number, y: number, length = 1): Item[] => chain({ x, y, yaw: 0 }, [`belt-${n}`, { ...LOW, length }], [`outfeed-${n}`, LOW]);

export interface Worker {
  at: Spot;
  set: Settings;
  arm?: Built;
}

/** Robots at work there, by the keys `main`, `r2` and so on. */
export function staffed(items: Item[], ...workers: Worker[]): Plant {
  const plant = new Plant({ ...site(...items), robots: workers.map(({ at, set }, i) => ({ key: i ? `r${i + 1}` : 'main', at, set })) });
  workers.forEach(({ at, arm }, i) => plant.team.seat(i ? `r${i + 1}` : 'main', armAt(at, { up: 0.5, ...arm })));
  return plant;
}

/** The stage goes on for so long, in steps of a picture. */
export function runs(plant: Plant, seconds: number, each: () => void = () => {}): Plant {
  for (let i = 0; i < seconds * 60; i++) {
    plant.advance(1 / 60);
    each();
  }
  return plant;
}
