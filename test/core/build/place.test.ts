/** Where an arm may stand on a deck of 60 by 40 cm. */
import { describe, expect, it } from 'vitest';
import { dragged, freedom, nextQuarter, onDeck, placeText, turned } from '@/core/build/place';
import { rng, uniform } from '@/core/math/random/rng';

const deck: { size: [number, number] } = { size: [0.6, 0.4] };
const FOOT = 0.1, DEG = Math.PI / 180;

describe('the place of an arm on a deck', () => {
  it('leaves the foot room up to the edges', () => {
    expect(freedom(deck, FOOT)).toEqual({ ahead: [-0.2, 0.2], across: [-0.1, 0.1] });
    expect(freedom(deck, 0.25)).toEqual({ ahead: [-0.05, 0.05], across: [0, 0] });
  });

  it('reaches round the middle of the free area, which can lie behind the usual spot', () => {
    const plate = { ...deck, middle: [-0.15, 0.01] as [number, number] };
    expect(freedom(plate, FOOT)).toEqual({ ahead: [-0.35, 0.05], across: [-0.09, 0.11] });
    expect(onDeck(plate, FOOT, { x: 0, y: 0, yaw: 0 })).toEqual({ x: 0, y: 0, yaw: 0 });
    expect(onDeck(plate, FOOT, { x: 0.3, y: -0.3, yaw: 0 })).toEqual({ x: 0.05, y: -0.09, yaw: 0 });
    expect(onDeck(plate, 0.3, { x: 0, y: 0, yaw: 0 })).toEqual({ x: -0.15, y: 0.01, yaw: 0 });
    expect(dragged(plate, FOOT, { x: -0.021, y: 0.012, yaw: 0 })).toEqual({ x: 0, y: 0, yaw: 0 });
  });

  it('is brought back onto the deck, to the millimetre', () => {
    expect(onDeck(deck, FOOT, { x: 0.12345, y: -0.05, yaw: 0.5 })).toEqual({ x: 0.123, y: -0.05, yaw: 0.5 });
    expect(onDeck(deck, FOOT, { x: 9, y: -9, yaw: 0 })).toEqual({ x: 0.2, y: -0.1, yaw: 0 });
    expect(onDeck(deck, 0.5, { x: 0.1, y: 0.1, yaw: 0 })).toEqual({ x: 0, y: 0, yaw: 0 });
  });

  it('never has the foot over an edge, wherever it is dragged', () => {
    const r = rng(3);
    for (let i = 0; i < 500; i++) {
      const pair = (lo: number, hi: number): [number, number] => [uniform(r, lo, hi), uniform(r, lo, hi)];
      const size = pair(0.05, 1), middle = pair(-0.3, 0.3), radius = uniform(r, 0.02, 0.3);
      const { x, y } = dragged({ size, middle }, radius, { x: uniform(r, -1, 1), y: uniform(r, -1, 1), yaw: 0 });
      // Half a millimetre is what rounding may cost a foot wider than the deck.
      expect(Math.abs(x - middle[0])).toBeLessThanOrEqual(Math.max(5e-4, size[0] / 2 - radius) + 1e-9);
      expect(Math.abs(y - middle[1])).toBeLessThanOrEqual(Math.max(5e-4, size[1] / 2 - radius) + 1e-9);
    }
  });

  it('settles in line with the usual spot and goes in steps of 5 mm when dragged', () => {
    expect(dragged(deck, FOOT, { x: 0.02, y: -0.012, yaw: 1 })).toEqual({ x: 0, y: 0, yaw: 1 });
    expect(dragged(deck, FOOT, { x: 0.0513, y: 0.0489, yaw: 0 })).toEqual({ x: 0.05, y: 0.05, yaw: 0 });
  });

  it('turns a quarter at a time and stays within half a round either way', () => {
    const quarters = [0, 90, 180, -90, 0];
    for (let i = 0; i < 4; i++) expect(nextQuarter(quarters[i] * DEG)).toBeCloseTo(quarters[i + 1] * DEG, 12);
    expect(nextQuarter(10 * DEG)).toBeCloseTo(90 * DEG, 12);
    expect(nextQuarter(-100 * DEG)).toBeCloseTo(-90 * DEG, 12);
    expect(turned(-180 * DEG)).toBeCloseTo(180 * DEG, 12);
    expect(turned(540 * DEG)).toBeCloseTo(180 * DEG, 12);
    expect(turned(-270 * DEG)).toBeCloseTo(90 * DEG, 12);
    expect(Object.is(turned(-0), 0)).toBe(true);
  });

  it('is said in words', () => {
    expect(placeText({ x: 0.03, y: 0.05, yaw: 0 })).toBe('3 cm ahead, 5 cm left');
    expect(placeText({ x: -0.125, y: 0, yaw: 0 })).toBe('12.5 cm back');
    expect(placeText({ x: 0, y: -0.2, yaw: 0 })).toBe('20 cm right');
    expect(placeText({ x: 0, y: 0, yaw: 2 })).toBe('Usual spot');
  });
});
