import { describe, expect, it } from 'vitest';
import { flat } from '@/core/site/frames';
import { LIMITS } from '@/core/site/saved';
import { actsOn } from '@/ui/site/picked/acts';
import { FULL } from '@/ui/site/picked/edits';
import { deskOf, thing } from '../../../support/site/desk';
import { chain, item } from '../../../support/site/made';

const line = () => chain(flat(), ['belt-1'], ['belt-2'], ['belt-3']);

describe('Turn', () => {
  it('goes a quarter to the left, as one step to undo', () => {
    const desk = deskOf([item('bench-1', 2, 1)]), { store, site } = desk, [turn] = actsOn(desk, ['bench-1']);
    expect(turn.off).toBe(false);
    turn.run();
    expect(thing(store.state.site, 'bench-1').at.yaw).toBeCloseTo(Math.PI / 2, 9);
    site.undo();
    expect([thing(store.state.site, 'bench-1').at.yaw, site.canUndo()]).toEqual([0, false]);
  });

  it('is off for a piece of a line, and turns a whole one', () => {
    const desk = deskOf(line()), [one] = actsOn(desk, ['belt-2']), [all] = actsOn(desk, ['belt-1', 'belt-2', 'belt-3']);
    expect(one).toMatchObject({ off: true, title: 'Joined pieces keep their turn' });
    expect(all.off).toBe(false);
    all.run();
    expect(desk.store.state.site.items.every((i) => Math.abs(i.at.yaw - Math.PI / 2) < 1e-9)).toBe(true);
  });
});

describe('Copy', () => {
  it('puts another one there and picks it', () => {
    const desk = deskOf([item('bench-1', 2, 1, 0, { length: 1.2 })]), { store } = desk;
    actsOn(desk, ['bench-1'])[1].run();
    expect(store.state.picked).toEqual(['bench-2']);
    expect(thing(store.state.site, 'bench-2').set).toEqual({ length: 1.2 });
  });

  it('says why it is off', () => {
    const copy = (items: Parameters<typeof deskOf>[0], ids: string[], robots?: string[]) => actsOn(deskOf(items, robots), ids)[1];
    expect(copy([item('hall-1')], ['hall-1'])).toMatchObject({ off: true, title: 'There is one hall at most' });
    const full = Array.from({ length: FULL }, (_, i) => item(`bollard-${i + 1}`, i % 20, Math.floor(i / 20)));
    expect(copy(full, ['bollard-1'])).toMatchObject({ off: true, title: 'This stage is full: it holds 200 things' });
    expect(copy(full.slice(1), ['bollard-2']).off).toBe(false);
    expect(copy([], ['main'], ['main', ...Array.from({ length: LIMITS.robots - 1 }, (_, i) => `r${i + 2}`)])).toMatchObject({ off: true, title: `The stage holds up to ${LIMITS.robots} robots` });
    expect(copy([], ['main']).off).toBe(false);
  });

  it('is there for a hall together with something else', () => {
    expect(actsOn(deskOf([item('hall-1'), item('bench-1')]), ['hall-1', 'bench-1'])[1].off).toBe(false);
  });
});

describe('Delete', () => {
  it('picks the piece before the gap, and nothing where there is none', () => {
    const desk = deskOf([...line(), item('bench-1', 0, 5)]), { store, site } = desk;
    actsOn(desk, ['belt-2'])[2].run();
    expect([store.state.site.items.map((i) => i.id), store.state.picked]).toEqual([['belt-1', 'belt-3', 'bench-1'], ['belt-1']]);
    site.pick('bench-1');
    actsOn(desk, ['bench-1'])[2].run();
    expect(store.state.picked).toEqual([]);
    site.undo();
    site.undo();
    expect(store.state.site.items.length).toBe(4);
  });

  it('takes a robot off, but never the last one', () => {
    const [, , one] = actsOn(deskOf([], ['main']), ['main']), [, , two] = actsOn(deskOf([], ['main', 'r2']), ['r2']);
    expect(one).toMatchObject({ label: 'Take off', off: true, title: 'One robot always stays' });
    expect(two).toMatchObject({ label: 'Take off', off: false });
  });
});
