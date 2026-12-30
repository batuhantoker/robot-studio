/** The stage as it is sent to the workers, and whether it is still the same once they answer. */
import { turned } from '../../../core/site/frames';
import type { Place } from '../../../core/site/robots/spot/look';
import type { Placement, Site } from '../../../core/site/types';
import type { Catalog } from '../../library/catalog';
import type { StudioState } from '../../state/types';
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

/** All that has a say in how a job goes; of the robot at the place `key` neither which arm that is nor where it stands. */
export const besides = ({ site: { id, items, robots = [] }, shelf: { own } }: Sent, key?: string): string =>
  JSON.stringify([id, items, robots.map((r) => (r.key === key ? [toolOf(r.entry ?? '', r.set, own), { ...r.set, tool: '', stand: 0 }] : r))]);

export const robotAt = ({ robots }: Site, key: string): Placement | undefined => robots?.find((r) => r.key === key);

const NEAR = 0.005;
export const stands = ({ at, set }: Placement, { at: to, stand }: Place): boolean =>
  Math.max(Math.hypot(at.x - to.x, at.y - to.y), Math.abs(turned(at.yaw - to.yaw)), Math.abs(Number(set?.stand ?? 0) - stand)) < NEAR;
