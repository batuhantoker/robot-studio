/** What a screen reader hears while a stage is built. */
import { describe, expect, it } from 'vitest';
import { flat } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import type { Item } from '@/core/site/types';
import { type Heard, told } from '@/ui/site/voice';
import { chain, item, site } from '../../support/site/made';

const seen = (picked: string[], ...items: Item[]): Heard => ({ layout: layout(site(...items)), picked });
const names: Record<string, string> = { 'belt-1': 'Belt', 'belt-2': 'Belt 2', 'bench-1': 'Workbench', 'mill-1': 'CNC mill', main: 'UR5e' };
const hears = (was: Heard, now: Heard) => told(was, now, (id) => names[id] ?? id);

const [one, two] = chain(flat(), ['belt-1'], ['belt-2']), apart = item('belt-2', 0, 3), bench = item('bench-1', 6, 1);

describe('what is said about the stage', () => {
  it('names what is selected, with the floor it takes', () => {
    const none = seen([], one, bench);
    expect(hears(none, { ...none, picked: ['bench-1'] })).toBe('Workbench selected, 1.5 × 0.75 m');
    expect(hears(none, { ...none, picked: ['main'] })).toBe('UR5e selected');
    expect(hears(none, { ...none, picked: ['belt-1', 'bench-1'] })).toBe('2 things selected');
    expect(hears({ ...none, picked: ['bench-1'] }, none)).toBe('Nothing selected');
    expect(hears(none, none)).toBe('');
  });

  it('says what is new, what it joined, and what is gone', () => {
    expect(hears(seen(['belt-1'], one), seen(['belt-2'], one, two))).toMatch(/^Added Belt 2, .* m, joined to Belt$/);
    expect(hears(seen(['bench-1'], one, bench), seen([], one))).toBe('Deleted Workbench');
    expect(hears(seen([], one, two, bench), seen([], one))).toBe('Deleted 2 things');
    expect(hears(seen([], one), seen(['belt-2', 'bench-1'], one, two, bench))).toBe('Added 2 things');
  });

  it('says where something went, and what it joined there', () => {
    const was = seen(['belt-2'], one, apart);
    expect(hears(was, seen(['belt-2'], one, two))).toMatch(/^Belt 2, now at [\d.−]+, [\d.−]+, joined to Belt$/);
    expect(hears(was, seen(['belt-2'], one, { ...apart, at: { x: 0.1, y: 2.5, yaw: 0 } }))).toBe('Belt 2, now at 0.1, 2.5');
    const both = ['belt-2', 'bench-1'];
    expect(hears(seen(both, apart, bench), seen(both, { ...apart, at: { x: 1, y: 3, yaw: 0 } }, bench))).toBe('2 things moved');
  });

  it('says how large something is after it was changed, and nothing about what stays as it is', () => {
    const was = seen(['bench-1'], bench);
    expect(hears(was, seen(['bench-1'], { ...bench, set: { length: 2 } }))).toBe('Workbench, 2 × 0.75 m');
    expect(hears(was, seen(['bench-1'], { ...bench, name: 'Workbench' }))).toBe('');
  });

  it('names another stage and how much stands on it', () => {
    const was = seen([], one), other = layout({ ...site(one, bench), id: 'other', name: 'Workshop' });
    expect(hears(was, { layout: other, picked: [] })).toBe('Workshop, 2 things');
  });
});
