/** Puts sites together for tests: items end to end, as the editor joins them. */
import { listed } from '@/core/site/file/words';
import { into, out } from '@/core/site/frames';
import type { Port } from '@/core/site/kind';
import { kindOf, made } from '@/core/site/kinds';
import { knowsGoods } from '@/core/site/loose/all';
import type { LooseData } from '@/core/site/loose/data';
import { products } from '@/core/site/products/all';
import { idOf } from '@/core/site/products/own/id';
import type { Item, Path, Settings, Site, Spot } from '@/core/site/types';

export const item = (id: string, x = 0, y = 0, yaw = 0, set: Settings = {}, path?: Path): Item =>
  ({ id, kind: id.replace(/-\d+$/, ''), at: { x, y, yaw }, set, ...(path && { path }) });

export const site = (...items: Item[]): Site => ({ id: 's', name: 'Test', items });

/** All that a line can build, as somebody is told who asks for something else; `own` is what a stage has besides. */
export const buildable = (...own: string[]): string => listed([...products().map((p) => p.id), ...own], 'or');

/** A loose good of a stage's own, known from now on: what it is called. */
export function ownGood(data: LooseData): string {
  knowsGoods({ [idOf(data)]: data });
  return idOf(data);
}

/** An item's ports, on the stage. */
export function portsOf(i: Item): Port[] {
  const kind = kindOf(i.kind)!;
  return (kind.ports?.(made(kind, i)) ?? []).map((p) => ({ ...p, at: out(i.at, p.at) }));
}

/** An item that stands with one of its ports at a spot. */
export function joined(id: string, set: Settings, port: string, to: Spot): Item {
  const { x, y, yaw } = portsOf(item(id, 0, 0, 0, set)).find((p) => p.id === port)!.at, at = out(to, into({ x, y, yaw }, { x: 0, y: 0, yaw: 0 }));
  return item(id, at.x, at.y, at.yaw, set);
}

/** One after the other from a spot on: an id, its settings, and the ports it is entered and left by. */
export function chain(from: Spot, ...links: readonly (readonly [id: string, set?: Settings, enter?: string, leave?: string])[]): Item[] {
  const items: Item[] = [];
  let at = from;
  for (const [id, set = {}, enter = 'in', leave = 'out'] of links) {
    const isFirst = !portsOf(item(id, 0, 0, 0, set)).some((p) => p.id === enter), next = joined(id, set, isFirst ? leave : enter, at);
    items.push(next);
    at = portsOf(next).find((p) => p.id === leave)?.at ?? at;
  }
  return items;
}
