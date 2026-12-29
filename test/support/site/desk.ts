/** What the Stage tab works with, for tests without a page: the real stage, which isn't drawn, and robots that only stand there. */
import { vi } from 'vitest';
import { initialState } from '@/app/bootstrap/initial-state';
import { SiteController } from '@/app/site/controller';
import { Store } from '@/app/state/store';
import type { StudioState } from '@/app/state/types';
import { LIMITS } from '@/core/site/saved';
import type { Item, Site } from '@/core/site/types';
import { site as siteOf } from './made';

vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
vi.stubGlobal('location', { search: '?robot=planar_3r' });

export function deskOf(items: Item[], keys = ['main']) {
  const scene = keys.map((key, i) => ({ key, entryId: 'preset:planar_3r', base: { x: 0, y: i * 2 - 20, yaw: 0 }, parked: null }));
  const store = new Store<StudioState>({ ...initialState(null), mode: 'stage', scene, site: siteOf(...items) });
  const site = new SiteController(store, { visible: true, show() {}, pose() {}, pick() {} }, { preview() {}, settle() {}, footOf: () => null, bodies: () => [] });
  const names = keys.map((key) => ({ key, name: `Robot ${key}`, base: { x: 0, y: 0, yaw: 0 }, active: key === 'main' }));
  return { store, site, robots: { robots: () => names, cap: () => LIMITS.robots } };
}

export const thing = ({ items }: Site, id: string): Item => items.find((i) => i.id === id)!;
