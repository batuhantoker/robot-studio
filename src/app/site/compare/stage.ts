/** The stage as it is sent to the workers, and whether it is still the same once they answer. */
import { turned } from '../../../core/site/frames';
import { kindOf } from '../../../core/site/kinds';
import { hasJob } from '../../../core/site/robots/fields';
import type { Place } from '../../../core/site/robots/spot/look';
import { coversBy } from '../../../core/site/surface/tools';
import type { Placement, Site } from '../../../core/site/types';
import type { Catalog } from '../../library/catalog';
import type { LibraryEntry, StudioState } from '../../state/types';
import { outfitted } from '../link/sharing';
import type { Shelf } from '../trial/open';
import { toolOf } from './arms';

export interface Sent {
  site: Site;
  shelf: Shelf;
}

/** With what its arms wear, and the robots that only this browser has. */
export const sent = ({ site, library }: Pick<StudioState, 'site' | 'library'>, catalog: Catalog): Sent =>
  ({ site: outfitted(site, library), shelf: { ...catalog, own: library.filter((e) => e.group === 'mine' && site.robots?.some((r) => r.entry === e.id)) } });

/** All that has a say in how jobs go; of the robots at these places neither which arms they are nor where they stand. */
export const besides = ({ site: { id, items, robots = [] }, shelf: { own } }: Sent, ...keys: string[]): string =>
  JSON.stringify([id, items, robots.map((r) => (keys.includes(r.key) ? [toolOf(r.entry ?? '', r.set, own), { ...r.set, tool: '', stand: 0 }] : r))]);

export const robotAt = ({ robots }: Site, key: string): Placement | undefined => robots?.find((r) => r.key === key);

/** The place of a line where a robot works on what is built there. */
export function lineAt(site: Site, key: string): string | null {
  const on = site.items.find((i) => i.id === robotAt(site, key)?.set?.on);
  return on && kindOf(on.kind)?.stops ? on.id : null;
}

/** Whether its job is to bring things from one place to another, and not to work on something that stands there. */
export function isBringing(site: Site, key: string, own?: readonly LibraryEntry[]): boolean {
  const { entry, set } = robotAt(site, key) ?? {};
  return !!entry && hasJob(set) && !lineAt(site, key) && !coversBy(toolOf(entry, set, own));
}

const NEAR = 0.005;
export const stands = ({ at, set }: Placement, { at: to, stand }: Place): boolean =>
  Math.max(Math.hypot(at.x - to.x, at.y - to.y), Math.abs(turned(at.yaw - to.yaw)), Math.abs(Number(set?.stand ?? 0) - stand)) < NEAR;
