/** Where goods come in, and where they are out. */
import type { Layout, Placed } from '../../layout';
import { isServed } from '../../trucks/served';

/** Goods only come from it, as from Parts in. */
export const isStart = (p?: Placed): boolean => !!p && p.ports.length > 0 && p.ports.every(({ way }) => way === 'out');

/** What is laid on it is out: a truck takes it away. */
export function takesOut(layout: Layout, id: string): boolean {
  const p = layout.items.get(id);
  return !!p?.kind.takesOut?.(p.it) && isServed(layout);
}

/** Goods only go there, as to Parts out. */
export function isEnd(layout: Layout, id: string): boolean {
  const ports = layout.items.get(id)?.ports ?? [];
  return takesOut(layout, id) || (ports.length > 0 && ports.every(({ way }) => way === 'in'));
}
