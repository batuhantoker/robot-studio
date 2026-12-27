/** How fast the arms go: every figure belongs to a joint, is one a real arm could have, and says where it comes from. */
import { describe, expect, it } from 'vitest';
import feet from '@/core/build/parts/feet.json';
import speeds from '@/core/build/parts/speeds.json';
import { armPart } from '@/core/build/parts/table';
import type { Speeds } from '@/core/build/parts/types';
import { pack, robots } from '../../../support/pack';

const ALL = Object.entries(speeds as Record<string, Speeds>);

describe('the speeds of the arms', () => {
  it.each(ALL)('%s goes as fast as a real one may', (id, { joints, source }) => {
    expect(Object.keys(feet)).toContain(id);
    expect(armPart(id)?.speeds?.joints).toBe(joints);
    expect(source).toMatch(/^https:/);
    // Degrees a second, or millimetres for the one joint of a SCARA that slides.
    for (const v of joints) { expect(v).toBeGreaterThanOrEqual(57); expect(v).toBeLessThan(3000); }
  });

  it('leaves out arms that nobody says it of', () => expect(armPart('so101')?.speeds).toBeNull());

  it.skipIf(!pack).each(ALL)('%s has one for each joint of its chain', (id, { joints, cobot }) => {
    const { chain, tags = [] } = robots.find((r) => r.id === id)!;
    expect(joints).toHaveLength(chain!.joints.length);
    if (tags.length) expect(!!cobot).toBe(tags.includes('cobot'));
  });
});
