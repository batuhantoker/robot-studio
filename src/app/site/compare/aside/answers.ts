/** What can be asked about arms on a stage, and how each is worked out. It takes seconds, so it is done beside the page. */
import type { EffectorKind } from '../../../../core/robot/schema/types';
import { layout } from '../../../../core/site/layout';
import type { Place } from '../../../../core/site/robots/spot/look';
import type { Need } from '../../../../core/site/robots/spot/needs';
import type { Site } from '../../../../core/site/types';
import type { Catalog } from '../../../library/catalog';
import { ruledOut } from '../ahead';
import { type Attempt, type Tried, tried } from '../compare';
import { jobOn, spotFor } from '../spot';

/** What is asked for, and what comes of it. */
export interface Asks {
  /** What the job of a robot asks of an arm, and why some of these can't do it. */
  job: { of: { site: Site; key: string; arms: readonly string[]; tool: EffectorKind }; gives: { needs: Need[]; out: Record<string, string> } };
  /** How one arm does. */
  arm: { of: Attempt; gives: Tried };
  /** Where a robot of the stage does its job best, or why it can't do it. */
  place: { of: { site: Site; key: string }; gives: Place | string };
}

export type Answers = { [K in keyof Asks]: (of: Asks[K]['of'], catalog: Catalog) => Promise<Asks[K]['gives']> };

export const answers: Answers = {
  async job({ site, key, arms, tool }) {
    const needs = jobOn(site, key), its = layout(site);
    return { needs, out: Object.fromEntries(needs.length ? arms.map((arm) => [arm, ruledOut(its, arm, tool, needs)]).filter(([, why]) => why) : []) };
  },
  arm: tried,
  place: ({ site, key }, catalog) => spotFor(site, key, catalog),
};
