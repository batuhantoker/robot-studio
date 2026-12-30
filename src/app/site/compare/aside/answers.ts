/** What can be asked about arms on a stage, and how each is worked out. It takes seconds, so it is done beside the page. */
import type { EffectorKind } from '../../../../core/robot/schema/types';
import { layout } from '../../../../core/site/layout';
import type { Found } from '../../../../core/site/robots/spot/line/station';
import type { Place } from '../../../../core/site/robots/spot/look';
import type { Need } from '../../../../core/site/robots/spot/needs';
import { coversBy } from '../../../../core/site/surface/tools';
import type { Site } from '../../../../core/site/types';
import { betterOn } from '../../trial/line';
import type { Shelf } from '../../trial/open';
import { jobOn, spotFor } from '../../trial/spot';
import { type Stuck, spotsFor } from '../../trial/spots';
import { ruledOut } from '../ahead';
import { overOf, ruledOver } from '../over';
import { type Attempt, type Tried, tried } from '../tried';

/** What is asked for, and what comes of it. */
export interface Asks {
  /** What the job of a robot asks of an arm, and why some of these can't do it; or that there is nothing to do. */
  job: { of: { site: Site; key: string; arms: readonly string[]; tool: EffectorKind }; gives: { needs: Need[]; out: Record<string, string>; none?: string } };
  /** How one arm does. */
  arm: { of: Attempt; gives: Tried };
  /** Where a robot of the stage does its job best, or why it can't do it. */
  place: { of: { site: Site; key: string }; gives: Place | string };
  /** Where robots can do their job that get stuck where they stand, by their keys, or why there is no place for one. */
  places: { of: Stuck; gives: Record<string, Place | string> };
  /** Where all who work at a place of a line get the most done, or null where nobody can do anything. */
  line: { of: { site: Site; on: string }; gives: Found | null };
}

/** `tells` hears how much of it is done, from 0 to 1, where that is known. */
export type Answers = { [K in keyof Asks]: (of: Asks[K]['of'], shelf: Shelf, tells: (share: number) => void) => Promise<Asks[K]['gives']> };

export const answers: Answers = {
  async job({ site, key, arms, tool }) {
    const its = layout(site), over = overOf(site, key, tool), needs = over ? [] : jobOn(site, key);
    if (!over && !needs.length) return { needs, out: {}, none: coversBy(tool) ? 'There is no part that it could work on.' : 'Nothing comes that it could take.' };
    return { needs, out: Object.fromEntries(arms.map((arm) => [arm, over ? ruledOver(arm, tool, over) : ruledOut(its, arm, tool, needs)]).filter(([, why]) => why)) };
  },
  arm: tried,
  place: ({ site, key }, shelf, tells) => spotFor(site, key, shelf, { tells }),
  places: spotsFor,
  line: ({ site, on }, shelf) => betterOn(site, on, shelf),
};
