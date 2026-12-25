/** A new thing in the user's hand: it stands where the pointer meets the floor until it is let go. */
import { added } from '../../../core/site/edit/change';
import { onFloor, onGrid } from '../../../core/site/edit/place';
import { kindOf } from '../../../core/site/kinds';
import type { Carry } from '../../../ui/site/desk';
import type { Studio } from '../studio/studio';

export function carryIn({ viewport, site, store }: Studio, id: string): Carry {
  const before = store.state.site, kind = kindOf(id);
  let made = '';
  const move = (x: number, y: number) => {
    const { from, dir } = viewport.aim.ray(x, y), at = onFloor(from, dir);
    if (!at || !kind) return;
    const [next, one] = added(before, kind, { x: onGrid(at.x), y: onGrid(at.y), yaw: 0 });
    made = one;
    site.preview(next);
  };
  return {
    move,
    drop(x, y) {
      move(x, y);
      site.change(store.state.site);
      if (made) site.pick(made);
    },
    cancel: () => site.drop(),
  };
}
