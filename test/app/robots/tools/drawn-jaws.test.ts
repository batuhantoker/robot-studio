/** Where jaws that swing meet a part, by what is drawn of them. */
import { describe, expect, it } from 'vitest';
import { type Section, drawnJaws } from '@/app/robots/tools/drawn-jaws';
import { fromLibrary } from '../../../support/built';
import { pack } from '../../../support/pack';

const MM = 1e-3;

describe.skipIf(!pack)('the drawn jaws of a gripper', () => {
  it.each(['google_robot', 'unitree_z1', 'armor-star1'])('%s: lie on both sides of a part, however deep it is between them', async (id) => {
    const s = await fromLibrary(id), limb = s.rigs.findIndex((r) => r?.grip), grip = s.rigs[limb]!.grip!, jaws = drawnJaws(s, limb), half = 0.28 * grip.max;
    expect(grip.swings).toBe(true);
    const [shallow, deep] = [0.25, 0.9].map((share) => {
      const part: Section = { z: [-share * grip.deep!, 0.005], strips: [{ y: [-half, half], half }] }, { gap, middle } = jaws.meet(part), [left, right] = jaws.room(gap, part);
      expect(Math.abs(right - middle)).toBeLessThan(0.1 * MM);
      expect(Math.abs((grip.still === undefined ? left : grip.still + half) - middle)).toBeLessThan(0.1 * MM);
      return gap;
    });
    expect(deep - shallow).toBeGreaterThan(MM);
    s.dispose();
  });

  it('go further round a part that narrows to its ends', async () => {
    const s = await fromLibrary('armor-nori-a3'), jaws = drawnJaws(s, 0), r = 0.025, z: Section['z'] = [-0.03, 0.01];
    const strips = Array.from({ length: 9 }, (_, k) => ({ y: [(k - 4.5) * r / 4.5, (k - 3.5) * r / 4.5] as [number, number], half: r * Math.sqrt(1 - (Math.max(Math.abs(k - 4) - 0.5, 0) / 4.5) ** 2) }));
    expect(jaws.meet({ z, strips }).gap).toBeLessThan(jaws.meet({ z, strips: [{ y: [-r, r], half: r }] }).gap - MM);
    s.dispose();
  });
});
