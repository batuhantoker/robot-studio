/** The parts a robot can be built from, as measured and as their makers state them. */
import { describe, expect, it } from 'vitest';
import ratings from '@/core/build/parts/ratings.json';
import { ARM_IDS, BASE_IDS, armPart, basePart } from '@/core/build/parts/table';
import type { Rating } from '@/core/build/parts/types';

describe('the parts table', () => {
  it('knows a part by its catalog id, and nothing else', () => {
    expect(BASE_IDS.map((id) => basePart(id)?.id)).toEqual(BASE_IDS);
    expect(ARM_IDS.map((id) => armPart(id)?.id)).toEqual(ARM_IDS);
    for (const id of ['', 'ur5', 'constructor', 'toString', '__proto__']) expect([basePart(id), armPart(id)]).toEqual([null, null]);
  });

  it('says for every part what its maker states, and where', () => {
    for (const [id, r] of Object.entries(ratings as Record<string, Rating>)) {
      for (const v of [r.mass, r.payload, r.box ?? 1]) expect(v === null || v > 0, id).toBe(true);
      for (const link of [r.source, ...(r.also ?? [])]) expect(link, id).toMatch(/^https?:\/\/\S+$/);
      // A figure that is missing, or a second one, needs a word to the user.
      expect(r.note ?? (r.mass && r.payload ? 'Known.' : ''), id).toMatch(/^[^—–]+\.$/);
      expect(r.note ?? '', id).not.toMatch(/https?:/);
    }
    for (const id of [...BASE_IDS, ...ARM_IDS]) expect((basePart(id) ?? armPart(id))?.rating, id).not.toBeNull();
  });
});
