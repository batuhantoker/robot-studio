/** The parts a robot can be built from, as measured and as their makers state them. */
import { describe, expect, it } from 'vitest';
import { ARM_IDS, BASE_IDS, armPart, basePart } from '@/core/build/parts/table';

describe('the parts table', () => {
  it('knows a part by its catalog id, and nothing else', () => {
    expect(BASE_IDS.map((id) => basePart(id)?.id)).toEqual(BASE_IDS);
    expect(ARM_IDS.map((id) => armPart(id)?.id)).toEqual(ARM_IDS);
    for (const id of ['', 'ur5', 'constructor', 'toString', '__proto__']) expect([basePart(id), armPart(id)]).toEqual([null, null]);
  });
});
