import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSites, saveSite } from '@/app/site/storage';
import { Store } from '@/app/state/store';
import type { StudioState } from '@/app/state/types';
import type { Site } from '@/core/site/types';
import { deleting } from '@/ui/site/stages/deleting';
import type { Act } from '@/ui/widgets/note';
import { memory } from '../../../support/scene-store';
import { item, site } from '../../../support/site/made';

const stage = (id: string): Site => ({ ...site(item('bench-1')), id, name: `Hall ${id}` });

function stages(...names: string[]) {
  const all = names.map(stage), store = new Store({ site: all[0] } as StudioState), said: [string, Act?][] = [];
  for (const s of [...all].reverse()) saveSite(s);
  const open = (next: Site) => {
    store.set({ site: next });
    saveSite(next);
  };
  const left = () => loadSites().filter((s) => s.items.length);
  const bin = deleting({ store, note: (text, act) => said.push([text, act]) }, left, open, () => {});
  return { ...bin, open, said, left: () => left().map((s) => s.id), now: () => store.state.site, drop: (id: string) => bin.drop(all.find((s) => s.id === id)!) };
}

beforeEach(() => {
  memory.clear();
  vi.useFakeTimers({ toFake: ['performance'] });
  return () => void vi.useRealTimers();
});

describe('deleting stages', () => {
  it('says so and brings one back to its place', () => {
    const s = stages('a', 'b', 'c');
    s.drop('b');
    expect([s.left(), s.said.at(-1)![0], s.now().id]).toEqual([['a', 'c'], 'Hall b is deleted.', 'a']);
    s.said.at(-1)![1]!.run();
    expect([s.left(), s.now().id]).toEqual([['a', 'b', 'c'], 'a']);
  });

  it('opens the next one in the place of the open one, and the same again when it is taken back', () => {
    const s = stages('a', 'b', 'c');
    s.drop('a');
    expect([s.now().id, s.left()]).toEqual(['b', ['b', 'c']]);
    s.undo();
    expect([s.now().id, [...s.left()].sort()]).toEqual(['a', ['a', 'b', 'c']]);
  });

  it('ends with an empty stage when none is left, and still gives all of them back', () => {
    const s = stages('a', 'b');
    s.drop('a');
    s.drop('b');
    expect([s.now().name, s.now().items, s.left(), s.said.at(-1)![0]]).toEqual(['My stage', [], [], '2 stages are deleted.']);
    s.said.at(-1)![1]!.run();
    expect([s.now().id, [...s.left()].sort()]).toEqual(['a', ['a', 'b']]);
  });

  it('doesn’t take the user away from what they have opened since', () => {
    const s = stages('a', 'b', 'c');
    s.drop('a');
    s.open(stage('c'));
    s.undo();
    expect([s.now().id, [...s.left()].sort()]).toEqual(['c', ['a', 'b', 'c']]);
  });

  it('takes back only what went within the last seconds', () => {
    const s = stages('a', 'b', 'c');
    s.drop('b');
    vi.advanceTimersByTime(10_000);
    s.drop('c');
    expect(s.said.at(-1)![0]).toBe('Hall c is deleted.');
    s.undo();
    s.undo();
    expect(s.left()).toEqual(['a', 'c']);
  });
});
