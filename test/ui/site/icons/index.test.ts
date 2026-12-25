/** The drawings of what can stand on a stage. */
import { describe, expect, it } from 'vitest';
import { GROUPS } from '@/core/site/kinds';
import { isDrawn } from '@/ui/site/icons';

describe('drawings', () => {
  it('are there for every kind', () => {
    expect(GROUPS.flatMap((g) => g.kinds).filter((k) => !isDrawn(k.id)).map((k) => k.id)).toEqual([]);
    expect(isDrawn('a kind that nobody has made')).toBe(false);
  });
});
