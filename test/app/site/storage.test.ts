import { beforeEach, describe, expect, it } from 'vitest';
import { dropSite, freshSite, loadSites, saveSite } from '@/app/site/storage';
import type { Site } from '@/core/site/types';
import { memory } from '../../support/scene-store';

const site = (id: string): Site => ({ id, name: `Hall ${id}`, items: [{ id: 'bench-1', kind: 'bench', at: { x: 0, y: 0, yaw: 0 }, set: {} }] });

describe('stages kept in the browser', () => {
  beforeEach(() => memory.clear());

  it('start with an empty one', () => {
    expect(loadSites()).toMatchObject([{ name: 'My stage', items: [] }]);
    expect(freshSite().id).not.toBe(freshSite().id);
  });

  it('come back with the one last open first', () => {
    for (const id of ['a', 'b', 'c']) saveSite(site(id));
    saveSite({ ...site('b'), name: 'Main hall' });
    expect(loadSites().map((s) => s.name)).toEqual(['Main hall', 'Hall c', 'Hall a']);
    dropSite('b');
    expect(loadSites().map((s) => s.id)).toEqual(['c', 'a']);
  });

  it('survive a broken record', () => {
    memory.set('robot-studio:sites', '{');
    expect(loadSites()).toHaveLength(1);
    memory.set('robot-studio:sites', JSON.stringify({ sites: [site('a'), 7, site('a'), { items: 1 }] }));
    expect(loadSites().map((s) => s.id)).toEqual(['a']);
  });
});
