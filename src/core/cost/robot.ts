/** What a robot in its place on a stage is made up of, and what that costs. */
import { armPart } from '../build/parts/table';
import { toolProduct } from '../robot/effectors/products';
import type { EffectorKind } from '../robot/schema/types';
import { ROUND, armPrice, toolPrice } from './table';
import type { Part, Price, Total } from './types';

export interface Bought {
  /** The catalog id of the arm, and what it is called. */
  arm: string;
  title: string;
  /** What it drives on. */
  base?: string;
  /** The tool, what its kind is called, and how large it is drawn (m). */
  tool?: { kind: EffectorKind; label: string; size: number };
  /** How high its stand is (m). */
  stand: number;
}

/** A tool that is so many times as large as the product isn't that product any more. */
const LARGER = 1.25;

function toolOf({ kind, label, size }: NonNullable<Bought['tool']>): Part {
  const its = toolProduct(kind), price = toolPrice(kind), times = its ? size / its.size : 1, part = { id: 'tool', name: label, note: its ? `Like the ${its.product}.` : '' } as const;
  if (!price || times <= LARGER) return { ...part, price };
  return { ...part, price: { ...price, estimate: true, note: [price.note, `This one is ${times.toFixed(1)} times as large.`].filter(Boolean).join(' ') } };
}

/** Cables, software, freight and setting it up aren't among them. */
export function partsOf({ arm, title, base, tool, stand }: Bought): Part[] {
  const speeds = armPart(arm)?.speeds;
  return [
    ...(base ? [{ id: 'base', name: base, note: 'Carries the arm.', price: null } as const] : []),
    { id: 'arm', name: title, note: 'With its controller.', price: armPrice(arm) },
    ...(tool ? [toolOf(tool)] : []),
    ...(stand > 0 && !base ? [{ id: 'stand', name: 'Stand', note: `${stand.toFixed(1)} m high.`, price: ROUND.stand } as const] : []),
    // The few without speeds are small ones for a desk.
    ...(speeds && !speeds.cobot ? [
      { id: 'fence', name: 'Fence with a door', note: 'It is too fast to work beside people.', price: ROUND.fence } as const,
      { id: 'safety', name: 'Safety controls', note: 'They stop it when somebody opens the door.', price: ROUND.safety } as const,
    ] : []),
  ];
}

const WARNS: Partial<Record<EffectorKind, string>> = {
  spray_gun: 'Where paint mist could catch fire, the arm has to be explosion-proof.',
  scanner: 'The scanner measures only where its camera system sees it too, and that isn’t checked here.',
};

/** What has to be said of an arm that is counted without a fence, and of some tools; '' where that is nothing. */
export function warned(arm: string, tool: EffectorKind): string {
  const unfenced = armPart(arm)?.speeds?.cobot && 'No fence is in it, as this arm is made to work beside people. A risk assessment has to confirm that.';
  return [unfenced, WARNS[tool]].filter(Boolean).join(' ');
}

export function totalOf(parts: readonly Part[]): Total {
  const known = parts.map((p) => p.price).filter((p): p is Price => !!p), sum = (of: 'low' | 'high') => known.reduce((s, p) => s + p[of], 0);
  return { low: sum('low'), high: sum('high'), estimate: known.some((p) => p.estimate), unpriced: parts.length - known.length };
}
