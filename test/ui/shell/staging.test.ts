/** What goes along with the Stage mode. */
import { describe, expect, it } from 'vitest';
import { Store } from '@/app/state/store';
import type { Mode } from '@/app/state/types';
import { whileStaging } from '@/ui/shell/staging';
import { shortcut } from '@/ui/widgets/shortcut';

const watched = (mode: Mode) => {
  const store = new Store<{ mode: Mode; other: number }>({ mode, other: 0 }), said: string[] = [];
  whileStaging(store, (s) => {
    said.push(`in from ${s.other}`);
    return () => said.push(`out at ${store.state.mode}`);
  });
  return { store, said };
};

describe('what goes along with the Stage mode', () => {
  it('begins with it and is taken back on leaving, once each time', () => {
    const { store, said } = watched('pose');
    expect(said).toEqual([]);
    store.set({ mode: 'motion' });
    store.set({ mode: 'stage', other: 1 });
    store.set({ other: 2 });
    expect(said).toEqual(['in from 1']);
    store.set({ mode: 'ik' });
    store.set({ mode: 'pose' });
    store.set({ mode: 'stage' });
    expect(said).toEqual(['in from 1', 'out at ik', 'in from 2']);
  });

  it('has begun when the page starts there', () => {
    const { store, said } = watched('stage');
    expect(said).toEqual(['in from 0']);
    store.set({ mode: 'pose' });
    expect(said).toHaveLength(2);
  });
});

describe('a shortcut', () => {
  it('reads as on the keyboard at hand', () => {
    expect(['⌘Z', '⇧⌘Z', '⇧R', '/'].map((k) => shortcut(k, false))).toEqual(['Ctrl+Z', 'Ctrl+Shift+Z', 'Shift+R', '/']);
    expect(shortcut('⇧⌘Z', true)).toBe('⇧⌘Z');
  });
});
