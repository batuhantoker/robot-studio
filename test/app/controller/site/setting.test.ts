/** What setting is shown on entering and leaving the builder. */
import { describe, expect, it } from 'vitest';
import type { EnvironmentId } from '@/scene/stage/environment';
import { item } from '../../../support/site';
import { deskOf } from '../../../support/site-desk';

const from = (environment: EnvironmentId, ...items: Parameters<typeof deskOf>[0]) => {
  const { store } = deskOf(items), now = () => store.state.surroundings.environment;
  store.set({ mode: 'pose', surroundings: { ...store.state.surroundings, environment } });
  store.set({ mode: 'stage' });
  return { store, now };
};

describe('the setting', () => {
  it('is the user’s own stage while it is built, and the former one again when nothing was', () => {
    const { store, now } = from('lab');
    expect(now()).toBe('built');
    store.set({ mode: 'pose' });
    expect(now()).toBe('lab');
  });

  it('stays the user’s own stage once there is something on it', () => {
    const { store, now } = from('lab', item('bench-1', 2));
    store.set({ mode: 'pose' });
    expect(now()).toBe('built');
  });

  it('is an open floor where nothing else was before', () => {
    const { store, now } = from('built');
    store.set({ mode: 'ik' });
    expect(now()).toBe('open');
  });
});
