/**
 * The real tool each kind is drawn after, with its maker's figures. Grippers are drawn to the size of the flange: one
 * twice as large opens twice as wide, holds four times as much with four times the area, and weighs eight times as much.
 */
import type { EffectorKind } from '../schema/types';
import { EFFECTOR_KINDS } from './kinds';
import products from './products.json';

export interface ToolProduct {
  product: string;
  /** Flange size at which the tool is drawn as large as the product (m). */
  size: number;
  /** Kilograms; null for the kinds that weigh what their volume says. */
  mass: number | null;
  /** The most it holds (kg), lifting straight up. */
  hold: number | null;
  /** Narrowest and widest part it takes between its jaws (m). */
  width: [number, number] | null;
  /** Holds a part by its top, which has to be flat, and at least this large to use all of the tool (m). */
  top: [number, number] | null;
  /** Only steel. */
  steel?: true;
  /** The part may be soft or fragile. */
  soft?: true;
  /** Built for one part, so it is this large on every arm. */
  fixed?: true;
  source: string;
  also?: string[];
  note?: string;
}

const PRODUCTS = products as unknown as Partial<Record<EffectorKind, ToolProduct>>;

export const toolProduct = (kind: EffectorKind): ToolProduct | null => PRODUCTS[kind] ?? null;

/** How large a tool is drawn on an arm (m): a gripper goes by the flange, unless it is built for one part, while a tool that works on parts is as large as the product, if there is room for it. */
export function sizeOn(kind: EffectorKind, { size, tight }: { size: number; tight?: boolean }): number {
  const p = toolProduct(kind), its = EFFECTOR_KINDS[kind].grips && !p?.fixed ? size : p?.size ?? size;
  return tight ? Math.min(its, size) : its;
}

export type ToolRating = Pick<ToolProduct, 'mass' | 'hold' | 'width' | 'top'>;

const wider = (range: [number, number] | null, k: number): [number, number] | null => range && [range[0] * k, range[1] * k];

/** The figures of a tool drawn at `size`; null for a kind that stands for no product. */
export function toolRating(kind: EffectorKind, size: number): ToolRating | null {
  const p = toolProduct(kind);
  if (!p) return null;
  const k = size / p.size;
  return { mass: p.mass && p.mass * k ** 3, hold: p.hold && p.hold * k ** 2, width: wider(p.width, k), top: wider(p.top, k) };
}
