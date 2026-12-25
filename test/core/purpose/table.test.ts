/** What the purposes say of themselves: complete, in order, and every figure with where it is from. */
import { describe, expect, it } from 'vitest';
import { PURPOSES, PURPOSE_IDS, isPurpose } from '@/core/purpose/table';
import type { Purpose, Stated } from '@/core/purpose/types';
import { EFFECTOR_KINDS, isEffectorKind } from '@/core/robot/effectors/kinds';

const ALL = PURPOSE_IDS.map((id): [string, Purpose] => [id, PURPOSES[id]]);

/** Every stated figure of a purpose and of the robots it names. */
const stated = (p: Purpose): Stated<unknown>[] =>
  [p.load, p.pace, p.distance, p.hold, ...p.robots.flatMap((r) => ('robot' in r ? [r.lifts, r.reaches] : []))].filter((s) => s !== undefined);

describe.each(ALL)('%s', (_, p) => {
  it('says in one short sentence what it is, and asks for tools there are', () => {
    for (const text of [p.says, ...p.robots.map((r) => r.says), ...(p.missing ? [p.missing] : [])]) {
      expect(text).toMatch(/^[A-Z].*\.$/);
      expect(text.length).toBeLessThan(80);
      expect(text).not.toMatch(/[!–—]/);
    }
    expect(p.tools.every(isEffectorKind)).toBe(true);
    if (p.work === 'move') expect(p.tools.every((t) => EFFECTOR_KINDS[t].grips)).toBe(true);
  });

  it('has a page or a word of its own for each figure', () => {
    for (const { is, source, note } of stated(p)) {
      if (source) expect(source).toMatch(/^https:\/\/\S+$/);
      // What nobody states is left open, or chosen here and said so.
      if (is === null || !source) expect(note).toBeTruthy();
      if (!source && is !== null) expect(note).toContain('chosen here');
    }
    const [least, usual, most] = p.load.is!, known = [least, usual, most].filter((v) => v !== null);
    expect([...known].sort((a, b) => a - b)).toEqual(known);
    if (p.pushes) expect([least, most]).not.toContain(null);
    if (p.pace.is) expect(p.pace.is[0]).toBeLessThan(p.pace.is[1]);
    // A tool that stops at points has a time to hold; the others move along.
    expect(p.hold !== undefined).toBe(p.work === 'points');
  });

  it('offers two to four robots, or says what is missing', () => {
    expect(p.robots.length ? p.missing : p.robots.length).toBe(p.robots.length ? undefined : 0);
    if (p.robots.length) expect([2, 3, 4]).toContain(p.robots.length);
    else expect(p.missing).toBeTruthy();
    const robots = p.robots.map((r) => ('build' in r ? r.build : r.robot));
    expect(new Set(robots).size).toBe(robots.length);
    expect(new Set(p.robots.map((r) => r.says)).size).toBe(robots.length);
  });
});

it('knows its purposes by their ids', () => {
  expect(PURPOSE_IDS).toHaveLength(12);
  expect(PURPOSE_IDS.every(isPurpose)).toBe(true);
  expect(['toString', '', null, 3].some(isPurpose)).toBe(false);
});
