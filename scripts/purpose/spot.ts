/** The furthest ahead an arm can stand on a base with nothing for the builder to say, weighed with the studio's tool and with the real one. */
import { toolWeight } from '@/app/library/builder/tool-weight';
import { armFit } from '@/cad/assembly/mjcf/mounts';
import { checkBuild } from '@/core/build/checks/check';
import type { ArmPart, BasePart } from '@/core/build/parts/types';
import { freedom } from '@/core/build/place';
import { toolProduct, toolRating } from '@/core/robot/effectors/products';
import type { EffectorKind } from '@/core/robot/schema/types';

/** What the notes in products.json say of tools the studio weighs by their volume (kg). */
const NOTED: Partial<Record<EffectorKind, number>> = { parallel: 1, three_finger: 1.15, suction: 0.71, spindle: 1.13 };
/** In a hard stop it keeps at least this to the edge (m). */
const SPARE = 0.005;
const STEP = 0.005;

export interface Spot {
  x: number;
  /** How far past its own front the tool gets to a table and to the floor, and how high (m). */
  table: number | null;
  floor: number | null;
  top: number;
  /** To the edge with the arm stretched out, and in a hard stop (m). */
  margin: number | null;
  jolted: number | null;
}

/** The most the tool holds at the size of this arm (kg). */
const holds = (arm: string, tool: EffectorKind | null): number => (tool && toolRating(tool, armFit(arm)?.size ?? 0)?.hold) || Infinity;

/** What there is to know of the arm `x` ahead of the deck's middle; null when the builder has something to say about it there. `low` when it works down to the floor. */
export function spotAt(x: number, base: BasePart, arm: ArmPart, tool: EffectorKind | null, load: number, low: boolean): Spot | null {
  if (load > holds(arm.id, tool)) return null;
  const drawn = toolWeight(arm.id, tool), real = tool ? toolProduct(tool)?.mass ?? NOTED[tool] ?? 0 : 0;
  const weights = [...new Set([drawn.kg, drawn.length ? Math.max(drawn.kg, real) : drawn.kg])];
  const work = { doing: '', push: null, tool: null, low };
  const all = weights.map((kg) => checkBuild({ work, base, arm, at: { x, y: 0, yaw: 0 }, load, tool: { kg, length: drawn.length }, names: { base: '', arm: '' } }));
  const jolted = all.map((c) => c.figures.tip.jolted).filter((v) => v !== null);
  if (all.some((c) => c.findings.length) || jolted.some((v) => v < SPARE)) return null;
  const { figures: { floor: down, table, top, tip } } = all[0];
  return { x, table: table.ahead, floor: down.ahead, top, margin: tip.margin, jolted: jolted.length ? Math.min(...jolted) : null };
}

/** Null when no spot on the deck will do. */
export function bestSpot(base: BasePart, arm: ArmPart, tool: EffectorKind | null, load: number, low: boolean): Spot | null {
  const [least, most] = freedom(base.deck, arm.foot.radius).ahead;
  for (let x = Math.floor(most / STEP) * STEP; x >= least - 1e-9; x -= STEP) {
    const spot = spotAt(Math.round(x * 1000) / 1000, base, arm, tool, load, low);
    if (spot) return spot;
  }
  return null;
}
