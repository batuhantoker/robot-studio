import { expect, it } from 'vitest';
import { ghostOf } from '@/app/controller/site/edit/pale';
import { changed } from '@/core/site/edit/change';
import { layout } from '@/core/site/layout';
import { item, site } from '../../../../support/site';

it('is what is new or stands elsewhere, and nothing that stays as it is', () => {
  const now = layout(site(item('bench-1'), item('bench-2', 4, 0))), ids = (s: Parameters<typeof ghostOf>[1]) => ghostOf(now, s).map((p) => p.item.id);
  expect(ids(now.site)).toEqual([]);
  expect(ids({ ...now.site, items: [...now.site.items, item('belt-1', 0, 4)] })).toEqual(['belt-1']);
  expect(ids(changed(now.site, 'bench-2', { at: { x: 5, y: 0, yaw: 0 } }))).toEqual(['bench-2']);
  expect(ids({ ...now.site, items: now.site.items.slice(1) })).toEqual([]);
});
