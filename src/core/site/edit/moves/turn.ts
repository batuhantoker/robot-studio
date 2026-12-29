/** Turning what is on the stage: a single thing round its own middle, several round the middle of all. */
import { flat, out } from '../../frames';
import type { Layout } from '../../layout';
import type { Site, Spot } from '../../types';
import { endsOf } from '../snap/ends';
import { type Foot, round } from '../snap/foot';
import { carry } from '../snap/grid';
import { withWalls } from '../walls/held';
import { type Held, heldOf, settled } from './together';

/** Whether something is there to turn, and nothing of it is joined to what would stay. */
export function mayTurn(layout: Layout, ids: readonly string[]): boolean {
  const held = heldOf(layout, ids);
  return held.length > 0 && !endsOf(layout, new Set(held.map((h) => h.id))).held.size;
}

/** What it turns round. It turns along with the things, so that it is the same every time. */
function middleOf({ items }: Layout, held: readonly Held[]): Spot {
  const [{ id, at }] = held, spot = (p: Spot): Foot => ({ at: p, half: [0, 0], mark: true });
  if (held.length === 1 && !items.get(id)?.it.path.length) return at;
  // What is drawn by its corners goes by those, for they are on the grid.
  return round(at.yaw, held.flatMap((h): readonly Foot[] => {
    const p = items.get(h.id);
    return p?.it.path.length ? p.it.path.map(([x, y]) => spot(out(h.at, flat(x, y)))) : h.feet.length ? h.feet : [spot(h.at)];
  }))!.at;
}

/** Turned by `angle` to the left (rad), from where `layout` has it; the same site where it may not turn. */
export function turned(layout: Layout, ids: readonly string[], angle: number): Site {
  if (!mayTurn(layout, ids) || !Number.isFinite(angle)) return layout.site;
  const { x, y } = middleOf(layout, heldOf(layout, ids)), held = heldOf(layout, withWalls(layout, ids));
  return settled(layout, held, endsOf(layout, new Set(held.map((h) => h.id))), carry(flat(x, y), flat(x, y, angle))).site;
}
