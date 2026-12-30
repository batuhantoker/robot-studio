import { expect, it } from 'vitest';
import { siteFrom } from '@/core/site/file/read';
import { looseIds, looseOf } from '@/core/site/loose/all';
import { Plant } from '@/core/site/run/plant';
import { EXAMPLE, goodsTold } from '../../../../scripts/stage/told/goods';
import { kindsTold } from '../../../../scripts/stage/told/lists';

it('lists what comes with the studio, with its size and weight', () => {
  const lines = goodsTold().split('\n');
  expect(lines[0]).toMatch(/^good +long, wide, high +weighs$/);
  expect(lines.slice(1, 1 + looseIds().length).map((l) => l.split(' ')[0])).toEqual(looseIds());
  expect(lines[3]).toMatch(/^tote +0\.6 × 0\.4 × 0\.22 m +6 kg$/);
});

it('shows a stage with one of its own that can be run as it stands there', () => {
  const text = goodsTold(), { site, wrong } = siteFrom(JSON.parse(text.slice(text.indexOf('{'))));
  expect([wrong, site]).toEqual([[], siteFrom(EXAMPLE).site]);
  const plant = new Plant(site);
  plant.advance(20);
  const on = (id: string) => plant.on(id).map((g) => looseOf(g.what)!.many);
  expect([on('infeed-1')[0], new Set(on('pallet-1')), on('pallet-1').length]).toEqual(['fruit crates', new Set(['fruit crates']), 12]);
});

it('tells where one of a stage’s own can be chosen', () => {
  expect(kindsTold(['pallet'])).toMatch(/load +is carton, tote, parcel, none or one of its own goods/);
  expect(kindsTold(['belt'])).not.toContain('own goods');
});
