/** The hands as the library lists them: a group of their own, counted in motors. */
import { describe, expect, it } from 'vitest';
import type { Catalog, CatalogRobot } from '@/app/library/catalog';
import { buildEntries } from '@/app/library/entries';
import { applyFilter } from '@/app/library/filter/apply';
import { EMPTY_FILTER } from '@/app/library/filter/types';
import type { Prosthesis } from '@/core/prosthesis/motors';
// @ts-expect-error plain JS fetch scripts
import { PROSTHESES } from '../../../scripts/robots/prosthetics/catalog/index.mjs';

describe('prosthesis motors', () => {
  it('lists prostheses as their own library group, counted in motors', () => {
    const hand = PROSTHESES[0] as { id: string; title: string; maker: string; prosthesis: Prosthesis; tags: string[] };
    const robot = {
      id: hand.id, title: hand.title, maker: hand.maker, dof: 2, description: '', xml: 'x.xml', files: ['x.xml'], chain: null,
      category: 'hand', collection: 'prosthetics', joints_total: 10, tags: hand.tags, prosthesis: hand.prosthesis,
      license: { spdx: 'MIT', file: null, source: '' },
    } satisfies CatalogRobot;
    const catalog: Catalog = { version: 1, menagerie_commit: '', robots: [robot] };
    const [entry] = buildEntries(catalog, []).filter((e) => e.catalogId === hand.id);
    expect(entry).toMatchObject({ group: 'prosthesis', dof: 6, category: 'hand', id: `prosthesis:${hand.id}` });
    expect(applyFilter([entry], { ...EMPTY_FILTER, source: 'prosthesis' })).toEqual([entry]);
    expect(applyFilter([entry], { ...EMPTY_FILTER, source: 'cad' })).toEqual([]);
  });
});
