import { describe, expect, it } from 'vitest';
import type { Kind, Made } from '@/core/site/kind';
import { GROUPS, kindOf, made } from '@/core/site/kinds';
import type { Path, Settings } from '@/core/site/types';
import { sizeOf } from '@/ui/site/list/size';

const size = (id: string, set: Settings = {}, path?: Path) => {
  const kind = kindOf(id)!;
  return sizeOf({ kind, it: made(kind, { set, path }) });
};
const count = (label: string, start: number): Kind['fields'][string] => ({ type: 'number', label, min: 0, max: 9, step: 1, start, unit: '' });
const box: Kind = { id: 'box', group: 'storage', label: 'Box', hint: '', fields: {}, solids: () => [{ part: 'box', shape: 'box', at: { x: 0, y: 0, z: 0, yaw: Math.PI / 2 }, size: [1.2, 0.8, 1] }] };
const of = (fields: Kind['fields']) => sizeOf({ kind: { ...box, fields }, it: made({ ...box, fields }, { set: {} }) as Made });

describe('the size of a thing in the list', () => {
  it('is how long a belt or a path is, and both sides of a table', () => {
    expect(size('belt', { length: 2.5 })).toBe('2.5 m');
    expect(size('belt', { length: 11.25 })).toBe('11.3 m');
    expect(size('lane', {}, [[0, 0], [3, 0], [3, 4]])).toBe('7 m');
    expect(size('bench', { length: 1.5, depth: 0.75 })).toBe('1.5 × 0.75 m');
    expect(size('passer', { walks: 'back' }, [[0, 0], [3, 0], [3, 4]])).toBe('7 m');
    expect(size('passer', { walks: 'about' }, [[0, 0], [3, 0], [3, 4]])).toMatch(/^0\.\d+ × 0\.\d+ m$/);
    expect(size('area', { length: 2.4, width: 1.6 })).toBe('2.4 × 1.6 m');
    // Of a dock without the lorry outside.
    expect(size('dock')).toMatch(/^2\.\d+ × 0\.\d+ m$/);
  });

  it('is a count where there is something to count', () => {
    expect(of({ bays: count('Bays', 3) })).toBe('3 bays');
    expect(of({ layers: count('Layers', 1) })).toBe('1 layer');
    expect(of({ look: count('Look', 2) })).toBe('1.2 × 0.8 m');
    expect(of({ layers: { ...count('Layers', 2), when: ['full', 'yes'] } })).toBe('1.2 × 0.8 m');
  });

  it('is said of every kind there is, short enough for its row', () => {
    for (const { id } of GROUPS.flatMap((g) => g.kinds)) expect(size(id), id).toMatch(/^\S.{1,17}$/);
  });
});
