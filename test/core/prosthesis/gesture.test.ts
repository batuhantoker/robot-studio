/** Counting on the fingers, and the walk through the grips for a hand that cannot count. */
import { describe, expect, it } from 'vitest';
import type { Limb } from '@/core/chain/limbs/types';
import { countClip, digitMotors, synergyClip } from '@/core/prosthesis/gesture';
import { motorMap, type Prosthesis } from '@/core/prosthesis/motors';

/** Two digits on their own motors, and a pointing grip for the fist. */
const twoDigits = () => {
  const p: Prosthesis = {
    side: 'right', control: 'myoelectric',
    motors: [
      { name: 'i', label: 'I', range: [0, 2], home: 0, joints: [{ joint: 'a' }] },
      { name: 'm', label: 'M', range: [0, 2], home: 0, joints: [{ joint: 'b' }] },
      { name: 't', label: 'T', range: [0, 2], home: 0, joints: [{ joint: 'c' }] },
    ],
    grips: [{ name: 'open', label: 'Open', motors: { i: 0, m: 0, t: 0 } }, { name: 'point', label: 'Point', motors: { i: 0, m: 1.5, t: 1 } }],
  };
  const map = motorMap(p, ['a', 'b', 'c'].map((name) => ({ name, limits: [0, 2] as [number, number] })));
  const limbs = [['index', 0], ['middle', 1], ['thumb', 2]].map(([name, k]) => ({ name, index: [k] })) as unknown as Limb[];
  return { map, limbs };
};

describe('counting', () => {
  const { map, limbs } = twoDigits();
  const clip = countClip(map, limbs, [0, 0, 0], [0, 0, 0], { across: { t: 1.7 } })!;
  const samples = Array.from({ length: 400 }, (_, i) => clip.at((clip.period * i) / 400));

  it('makes a fist, the index folding as the middle finger does', () => {
    expect(Math.max(...samples.map((q) => q[0]))).toBeCloseTo(1.5, 3);
  });

  it('raises the index before the middle finger, and the thumb last', () => {
    const lastDown = (k: number) => samples.reduce((n, q, i) => (q[k] > 0.05 ? i : n), 0);
    expect(lastDown(0)).toBeLessThan(lastDown(1));
    expect(lastDown(1)).toBeLessThan(lastDown(2));
  });

  it('folds the thumb out of the count while the fingers rise', () => {
    expect(Math.max(...samples.map((q) => q[2]))).toBeCloseTo(1.7, 3);
  });

  it('ends open, where it starts', () => {
    expect(clip.at(clip.period - 1e-6).every((v) => Math.abs(v) < 1e-6)).toBe(true);
  });

  it('needs a motor per digit: a synergy cannot count', () => {
    const p: Prosthesis = { side: 'right', control: 'myoelectric', motors: [{ name: 's', label: 'S', range: [0, 1], home: 0, joints: [{ joint: 'a' }, { joint: 'b' }, { joint: 'c' }] }], grips: [{ name: 'open', label: 'O', motors: { s: 0 } }, { name: 'point', label: 'P', motors: { s: 1 } }] };
    const synergy = motorMap(p, ['a', 'b', 'c'].map((name) => ({ name, limits: [0, 2] as [number, number] })));
    expect(digitMotors(synergy, limbs)).toBeNull();
    expect(countClip(synergy, limbs, [0, 0, 0], [0])).toBeNull();
  });
});

describe('the synergy gesture', () => {
  it('walks the catalog grips from the open hand and back to it', () => {
    const { map } = twoDigits();
    const clip = synergyClip(map, [0, 0, 0], [0, 0, 0]);
    expect(clip.at(0)).toEqual([0, 0, 0]);
    expect(clip.at(clip.period - 1e-6).every((v) => Math.abs(v) < 1e-6)).toBe(true);
    expect(Math.max(...Array.from({ length: 100 }, (_, i) => clip.at((clip.period * i) / 100)[1]))).toBeCloseTo(1.5, 3);
  });
});
