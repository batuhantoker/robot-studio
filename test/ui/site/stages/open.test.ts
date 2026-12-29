import { beforeEach, describe, expect, it } from 'vitest';
import { loadSites } from '@/app/site/storage';
import { moved } from '@/core/site/edit/change';
import { READY } from '@/core/site/ready/all';
import type { Site } from '@/core/site/types';
import type { Desk } from '@/ui/site/desk';
import { freeName, openStage, readyStages, yours } from '@/ui/site/stages/open';
import { deskOf } from '../../../support/site/desk';
import { item, site } from '../../../support/site/made';
// After the desk, whose browser keeps nothing.
import { memory } from '../../../support/scene-store';

const own = (id: string, name: string): Site => ({ ...site(item('bench-1')), id, name });

/** The user's own stage is open; stages are opened as the panel does it. */
function panel() {
  const { store, site: desk } = deskOf([]), said: string[] = [];
  const from: unknown[] = [];
  let seen = 0;
  desk.open(own('a', 'My stage'));
  const its = { store, site: desk, start: (next: Site) => void desk.open(next), see: () => void seen++, seeWork: (side?: unknown) => void from.push(side), note: (text: string) => void said.push(text) } as unknown as Desk;
  const names = () => yours(store.state.site).map((s) => s.name);
  const ready = (name: string) => readyStages(its).find((r) => r.name === name)!.open();
  return { desk, store, said, names, ready, open: (next: Site) => openStage(its, next), seen: () => seen, from, now: () => store.state.site };
}

beforeEach(() => memory.clear());

describe('a ready-made stage', () => {
  it('opens as a copy of its own, its work in view from the side that shows it, and nothing picked', () => {
    const { desk, store, now, ready, seen, from } = panel();
    desk.pick('bench-1');
    ready('Workshop');
    expect([now().name, store.state.picked, seen(), now().items.length > 10]).toEqual(['Workshop', [], 0, true]);
    expect(loadSites()[0].id).toBe(now().id);
    ready('Car plant');
    expect(from).toEqual([undefined, READY.find((r) => r.id === 'cars')!.seen]);
  });

  it('isn’t kept when it was only looked at', () => {
    const { names, ready } = panel();
    for (const name of ['Workshop', 'Empty hall', 'Workshop', 'Workshop']) ready(name);
    expect(names()).toEqual(['Workshop', 'My stage']);
  });

  it('is kept once it is changed or has a name of its own, and the next one is called by a number', () => {
    const { desk, names, now, ready } = panel();
    ready('Empty hall');
    const first = now().items.at(-1)!;
    desk.change(moved(now(), { [first.id]: { ...first.at, x: first.at.x + 0.5 } }));
    ready('Empty hall');
    expect(names()).toEqual(['Empty hall 2', 'Empty hall', 'My stage']);
    desk.change({ ...now(), name: 'Hall B' });
    ready('Workshop');
    expect(names()).toEqual(['Workshop', 'Hall B', 'Empty hall', 'My stage']);
  });
});

describe('opening one of the user’s stages', () => {
  it('leaves it and the others as they are', () => {
    const { names, now, open, said } = panel(), mine = now();
    open(own('b', 'Cell'));
    open(mine);
    expect([now().id, names(), said]).toEqual([mine.id, ['My stage', 'Cell'], []]);
  });

  it('says when the library lacks one of its robots', () => {
    const { open, said } = panel();
    open({ ...own('b', 'Cell'), robots: [{ key: 'main', entry: 'cad:gone', at: { x: 0, y: 0, yaw: 0 } }] });
    expect(said).toEqual(['One of its robots isn’t in the library.']);
  });
});

it('gives a name again that only a copy has that wasn’t changed', () => {
  const { now, ready } = panel();
  ready('Workshop');
  expect([freeName('Workshop', now()), freeName('My stage', now())]).toEqual(['Workshop', 'My stage 2']);
});
