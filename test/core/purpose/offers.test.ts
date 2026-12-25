/** Every robot a purpose offers, through the builder's own checks: a change to a part or a tool must not spoil one unnoticed. */
import { describe, expect, it } from 'vitest';
import { partsInfo } from '@/app/library/builder/parts';
import type { Catalog } from '@/app/library/catalog';
import { ownTool } from '@/cad/assembly/mjcf/own-tools';
import { checkBuild } from '@/core/build/checks/check';
import { changed, loadoutOf } from '@/core/build/choices';
import { recipeText } from '@/core/build/link';
import type { RobotBuild } from '@/core/build/recipe';
import { offersFor } from '@/core/purpose/offers';
import { PURPOSES, PURPOSE_IDS } from '@/core/purpose/table';
import { spotAt } from '../../../scripts/purpose/spot';
import { pack, robots } from '../../support/pack';

const info = partsInfo(pack ? ({ robots } as Catalog) : null);
const all = PURPOSE_IDS.flatMap((id) => offersFor(id)), built = all.flatMap((o) => ('build' in o ? [o.build] : []));
const names = built.map((b): [string, RobotBuild] => [`${b.purpose}: ${recipeText(b)}`, b]);

const passedOn = (id: string) => robots.find((r) => r.id === id)?.license?.spdx;

describe.each(names)('%s', (_, build) => {
  it('has nothing against it, and stays upright in a hard stop', () => {
    const l = loadoutOf(build, info)!, { figures, findings } = checkBuild(l);
    expect(findings.map((f) => f.text)).toEqual([]);
    expect(figures.tip.margin).toBeGreaterThan(0);
    if (figures.tip.jolted !== null) expect(figures.tip.jolted).toBeGreaterThan(0);
    // The same with the real tool's weight, a little to spare, and no more than the tool holds: npx vitest run --config scripts/purpose/vitest.config.mjs
    expect(spotAt(build.at.x, l.base, l.arm, build.tool, build.load, l.work!.low), 'find it another spot').not.toBeNull();
  });

  it('is what its recipe says, with its arm on the deck', () => {
    expect(PURPOSES[build.purpose!].robots).toContainEqual(expect.objectContaining({ build: recipeText(build) }));
    expect(changed(build, {})).toEqual(build);
  });

  it.skipIf(!pack)('may be passed on', () => {
    expect([passedOn(build.base), passedOn(build.arm)]).toEqual([expect.any(String), expect.any(String)]);
  });
});

it.skipIf(!pack)('names complete robots that are in the library, grip, and may be passed on', () => {
  for (const o of all) if ('robot' in o) expect([passedOn(o.robot), ownTool(o.robot)], o.robot).toEqual([expect.any(String), expect.anything()]);
});
