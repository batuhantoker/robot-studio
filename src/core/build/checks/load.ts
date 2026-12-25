/** What the parts weigh, against what the base may carry and what the arm may lift. */
import { care, gauge, stop } from './answer';
import type { Checked, Finding, Gauge, Loadout } from './types';
import { pressing } from './work';
import { kg, list, sum } from './words';

/** Less than this over a limit is rounding (kg). */
const GRAM = 1e-3;

const over = (weight: number, limit: number): boolean => weight > limit + GRAM;
const weigh = (things: string[], total: string): string => `${list(things)} ${things.length > 1 ? 'weigh' : 'weighs'} ${total}`;

const inHand = ({ tool, load }: Loadout): string[] => [...(tool.kg ? ['the tool'] : []), ...(load ? [kg(load)] : [])];
const besidesArm = (l: Loadout, box: string): string[] => [...(l.arm.rating?.box ? [box] : []), ...inHand(l)];

/** With an arm nobody states the weight of, only the rest can be too much for certain. */
function ofUnknownArm(l: Loadout, limit: number | null, rest: number): Finding {
  const { base, arm } = l.names;
  if (limit !== null && over(rest, limit)) {
    const things = weigh(besidesArm(l, 'the control box'), sum(rest, limit));
    return stop('base', 'Too heavy', `The ${base} carries ${kg(limit)}; ${things}, and the arm comes on top.`);
  }
  const so = limit === null
    ? `, nor what the ${base} may carry, so nobody can say whether the two go together`
    : `, so nobody can say whether the ${base} carries it or tips over`;
  return care('arm', 'Weight unknown', `What the ${arm} weighs isn't known${so}.`);
}

function ofKnownArm(l: Loadout, limit: number | null, total: number): Finding | null {
  const { base } = l.names, things = ['the arm', ...besidesArm(l, 'its control box')];
  if (limit === null) return care('base', 'Payload unknown', `What the ${base} may carry isn't known; ${weigh(things, sum(total))}.`);
  if (!over(total, limit)) return null;
  return stop('base', 'Too heavy', `The ${base} carries ${kg(limit)}; ${weigh(things, sum(total, limit))}.`);
}

/** Everything that rides on the base. */
export function onBase(l: Loadout): Checked<Gauge> {
  const limit = l.base.rating?.payload ?? null, mass = l.arm.rating?.mass ?? null;
  const rest = (l.arm.rating?.box ?? 0) + l.tool.kg + l.load, total = mass === null ? null : mass + rest;
  const finding = total === null ? ofUnknownArm(l, limit, rest) : ofKnownArm(l, limit, total);
  return { figure: gauge(total, limit, finding?.level), finding };
}

function inHandFinding(l: Loadout, limit: number | null, total: number): Finding | null {
  const { tool, load, names: { arm } } = l;
  if (!total) return null;
  if (limit === null) {
    const what = tool.kg ? `; ${weigh(inHand(l), sum(total))}` : `, so ${kg(load)} may be too much`;
    return care('arm', 'Payload unknown', `What the ${arm} may lift isn't known${what}.`);
  }
  if (over(tool.kg, limit)) return stop('tool', 'Tool too heavy', `The ${arm} lifts ${kg(limit)}; the tool alone weighs ${sum(tool.kg, limit)}.`);
  if (l.work?.push) return pressing(l, limit);
  if (!over(total, limit)) return null;
  const what = tool.kg ? `; ${weigh(inHand(l), sum(total, limit))}` : `, not ${sum(load, limit)}`;
  return stop('arm', `Can't lift ${kg(load)}`, `The ${arm} lifts ${kg(limit)}${what}.`);
}

/** Everything that hangs on the arm. */
export function atWrist(l: Loadout): Checked<Gauge> {
  const limit = l.arm.rating?.payload ?? null, total = l.tool.kg + l.load;
  const finding = inHandFinding(l, limit, total);
  return { figure: gauge(total, limit, finding?.level), finding };
}
