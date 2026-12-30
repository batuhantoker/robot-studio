/** Searching what can be put on a stage, and why some of it can't be. */
import { describe, expect, it } from 'vitest';
import { FULL } from '@/core/site/edit/place';
import { GROUPS } from '@/core/site/kinds';
import { refused } from '@/ui/site/add/refused';
import { found } from '@/ui/site/add/words';

const slope = { id: 'slope', label: 'Slope' }, mill = { id: 'mill', label: 'CNC mill' }, shelf = { id: 'shelf', label: 'Shelf' }, truck = { id: 'truck', label: 'Pallet truck' }, dock = { id: 'dock', label: 'Loading dock' };

describe('searching things to add', () => {
  it('goes by name, group and other words, from their beginning', () => {
    for (const q of ['slope', 'SLO', ' ramp ', 'inclines', 'conveyors', 'conveyor ramp']) expect(found(q, slope, 'Conveyors'), q).toBe(true);
    for (const q of ['lope', 'ramp mill', 'slopes and', 'x']) expect(found(q, slope, 'Conveyors'), q).toBe(false);
    for (const q of ['cnc', 'mill', 'machines', 'milling']) expect(found(q, mill, 'Machines'), q).toBe(true);
    for (const q of ['shelf', 'shelves', 'storage', 'bin']) expect(found(q, shelf, 'Storage'), q).toBe(true);
    for (const q of ['truck', 'forklift', 'AGV', 'pallet']) expect(found(q, truck, 'People and trucks'), q).toBe(true);
    for (const q of ['dock', 'lorry', 'truck', 'loading']) expect(found(q, dock, 'Building'), q).toBe(true);
  });

  it('finds the things of a line by whatever is built on it, and its conveyors by the parts of that', () => {
    const all = GROUPS.flatMap((g) => g.kinds), ids = (q: string) => all.filter((k) => found(q, k, '')).map((k) => k.id).sort();
    const line = ['booth', 'hangers', 'lineend', 'linestart', 'station', 'tunnel'];
    for (const q of ['battery', 'battery pack']) expect(ids(q), q).toEqual(line);
    expect(ids('car')).toEqual(expect.arrayContaining(line));
    expect(ids('cabinet')).toEqual(['cabinet', ...line].sort());
    for (const q of ['tailgate', 'hood', 'module', 'cover']) expect(ids(q), q).toEqual(['hangers']);
  });

  it('shows everything while nothing is asked, and finds every kind by its own name', () => {
    for (const { label, kinds } of GROUPS) for (const kind of kinds) for (const q of ['', ' ', kind.label, kind.label.toUpperCase()]) expect(found(q, kind, label), `${kind.id}: ${q}`).toBe(true);
  });
});

describe('a card that is faint', () => {
  const items = (n: number, kind = 'bench') => ({ items: Array.from({ length: n }, (_, i) => ({ id: `${kind}-${i + 1}`, kind, at: { x: 0, y: 0, yaw: 0 }, set: {} })) });

  it('says that there is one already, where there is one at most', () => {
    const hall = { id: 'hall', label: 'Hall', single: true as const };
    expect(refused(hall, items(3))).toBeNull();
    expect(refused(hall, items(1, 'hall'))).toEqual({ by: 'there', says: 'There is a hall already.' });
    expect(refused({ id: 'bench', label: 'Workbench' }, items(1))).toBeNull();
  });

  it('says that the stage is full', () => {
    expect(refused(slope, items(FULL - 1))).toBeNull();
    expect(refused(slope, items(FULL))?.says).toBe('This stage is full: it holds 200 things. Delete something to add more.');
  });
});

describe('the words on a card', () => {
  it('go on after the hint, which has no full stop of its own', () => {
    for (const { id, hint } of GROUPS.flatMap((g) => g.kinds)) expect(hint, id).toMatch(/^[A-Z].*[^.!]$/);
  });
});
