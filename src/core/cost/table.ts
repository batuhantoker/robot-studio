/** Prices by what they are for. */
import type { EffectorKind } from '../robot/schema/types';
import prices from './prices.json';
import type { Price } from './types';

/** An arm that no dealer shows a price for goes by its size. */
const { arms, sizes, tools, round } = prices as { arms: Record<string, Price | string>; sizes: Record<string, Price>; tools: Partial<Record<EffectorKind, Price>>; round: Record<'stand' | 'fence' | 'safety', Price> };

export const ROUND = round;

export function armPrice(id: string): Price | null {
  // Ids can come from a link: own keys only.
  const its = Object.hasOwn(arms, id) ? arms[id] : null;
  return typeof its === 'string' ? sizes[its] : its;
}

export const toolPrice = (kind: EffectorKind): Price | null => tools[kind] ?? null;
