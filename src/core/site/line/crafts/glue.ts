/** How much of its glue is on a part that is led past a nozzle. */
import type { Good } from '../../goods';
import { partOf } from '../../products/all';

export const isGlued = ({ done }: Pick<Good, 'done'>): boolean => done.includes('glued');
export const needsGlue = (what: string): boolean => partOf(what).by === 'glue';

/** So much of it is on by now, as a share. */
export function lays(pane: Good, share: number): void {
  if (isGlued(pane)) return;
  if (share < 1) pane.begun = { glue: Math.max(pane.begun?.glue ?? 0, share) };
  else [pane.done, pane.begun] = [[...pane.done, 'glued'], undefined];
}
