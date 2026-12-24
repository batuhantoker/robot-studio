import { describe, expect, it } from 'vitest';
import { atWrist, onBase } from '@/core/build/checks/load';
import { ARM, BARE, arm, base, loadout, rating } from './parts';

describe('what rides on the base', () => {
  it('adds up the arm, its control box, the tool and the load', () => {
    expect(onBase(loadout({ load: 8 }))).toEqual({ figure: { value: 40, limit: 50, fill: 0.8, level: 'ok' }, finding: null });
  });

  it('stops at the first kilogram over, and carries exactly what it may', () => {
    expect(onBase(loadout({ load: 18 })).finding).toBeNull();
    const { figure, finding } = onBase(loadout({ load: 19 }));
    expect(figure).toEqual({ value: 51, limit: 50, fill: 1, level: 'stop' });
    expect(finding).toMatchObject({ level: 'stop', part: 'base', text: 'The Cart carries 50 kg; the arm, its control box, the tool and 19 kg weigh 51 kg.' });
  });

  it('is not fooled by rounding in the sum', () => {
    const l = loadout({ base: base({}, rating(1, 0.3)), arm: arm({}, rating(0.1, 1)), tool: BARE, load: 0.2 });
    expect(0.1 + 0.2).toBeGreaterThan(0.3);
    expect(onBase(l).finding).toBeNull();
  });

  it('names only what is there', () => {
    const l = loadout({ base: base({}, rating(60, 9)), arm: arm({}, rating(20, 5)), tool: BARE, load: 0 });
    expect(onBase(l).finding!.text).toBe('The Cart carries 9 kg; the arm weighs 20 kg.');
    expect(onBase({ ...l, load: 2 }).finding!.text).toBe('The Cart carries 9 kg; the arm and 2 kg weigh 22 kg.');
  });

  it('says so when nobody states what the base may carry', () => {
    const { figure, finding } = onBase(loadout({ base: base({}, rating(60, null)) }));
    expect(figure).toEqual({ value: 35, limit: null, fill: null, level: 'care' });
    expect(finding).toMatchObject({ level: 'care', part: 'base', text: "What the Cart may carry isn't known; the arm, its control box, the tool and 3 kg weigh 35 kg." });
    expect(onBase(loadout({ base: base({}, null) })).finding).toEqual(finding);
  });

  it('never takes an arm of unknown weight as weightless', () => {
    const l = loadout({ arm: arm({}, rating(null, 12)) });
    expect(onBase(l).figure).toEqual({ value: null, limit: 50, fill: null, level: 'care' });
    expect(onBase(l).finding).toMatchObject({ level: 'care', part: 'arm', text: "What the Arm weighs isn't known, so nobody can say whether the Cart carries it or tips over." });
    expect(onBase({ ...l, load: 49 }).finding).toMatchObject({ level: 'stop', text: 'The Cart carries 50 kg; the tool and 49 kg weigh 51 kg, and the arm comes on top.' });
    expect(onBase({ ...l, base: base({}, null) }).finding).toMatchObject({ level: 'care', text: "What the Arm weighs isn't known, nor what the Cart may carry, so nobody can say whether the two go together." });
  });
});

describe('what hangs on the arm', () => {
  it('adds the tool to the load', () => {
    expect(atWrist(loadout({ load: 7 }))).toEqual({ figure: { value: 9, limit: 12, fill: 0.75, level: 'ok' }, finding: null });
    expect(atWrist(loadout({ load: 10 })).finding).toBeNull();
    const { figure, finding } = atWrist(loadout({ load: 11 }));
    expect(figure).toMatchObject({ value: 13, limit: 12, fill: 1, level: 'stop' });
    expect(finding).toMatchObject({ level: 'stop', part: 'arm', short: "Can't lift 11 kg", text: 'The Arm lifts 12 kg; the tool and 11 kg weigh 13 kg.' });
  });

  it('puts it shorter for a bare flange, and blames a tool that is too heavy by itself', () => {
    expect(atWrist(loadout({ tool: BARE, load: 15 })).finding!.text).toBe('The Arm lifts 12 kg, not 15 kg.');
    expect(atWrist(loadout({ tool: { kg: 12.4, length: 0.1 }, load: 1 })).finding).toMatchObject({ level: 'stop', part: 'tool', text: 'The Arm lifts 12 kg; the tool alone weighs 12.4 kg.' });
  });

  it('says so when nobody states what the arm lifts, unless it lifts nothing', () => {
    const l = loadout({ arm: { ...ARM, rating: null } });
    expect(atWrist(l).figure).toEqual({ value: 5, limit: null, fill: null, level: 'care' });
    expect(atWrist(l).finding).toMatchObject({ level: 'care', part: 'arm', text: "What the Arm may lift isn't known; the tool and 3 kg weigh 5 kg." });
    expect(atWrist({ ...l, tool: BARE }).finding!.text).toBe("What the Arm may lift isn't known, so 3 kg may be too much.");
    expect(atWrist({ ...l, tool: BARE, load: 0 })).toEqual({ figure: { value: 0, limit: null, fill: null, level: 'ok' }, finding: null });
  });
});
