import { describe, expect, it } from 'vitest';
import type { NumberField } from '@/core/site/kind';
import { decimals, degrees, fixed, limits, read, shown, stepped, withUnit, yawOf } from '@/ui/site/picked/numbers';

const field = (min: number, max: number, step: number, unit: NumberField['unit'] = 'm'): NumberField => ({ type: 'number', label: 'Length', min, max, step, start: min, unit });

describe('numbers as they are shown', () => {
  it('are as short as they go, or keep as many decimals as they are told to', () => {
    expect([2, 0.6, 0.85, 1.2345].map((v) => shown(v))).toEqual(['2', '0.6', '0.85', '1.234']);
    expect(shown(0.6, decimals(0.05))).toBe('0.60');
    expect(decimals(0.1 + 0.2)).toBe(1);
  });

  it('have a real minus, and none before nothing', () => {
    expect([fixed(-3.2, 2), fixed(-0.001, 2), fixed(-0.004, 0), shown(-12)]).toEqual(['−3.20', '0.00', '0', '−12']);
  });

  it('stand before their unit', () => {
    expect([withUnit('2', 'm'), withUnit('90', '°'), withUnit('3', '')]).toEqual(['2 m', '90°', '3']);
    expect(limits(field(0.5, 12, 0.1))).toBe('0.5 to 12 m');
  });
});

describe('numbers as they are typed', () => {
  it('may have a comma, a sign and their unit', () => {
    expect(['2.5', ' 2,5 ', '2.5 m', '.5', '3.', '+4', '-1', '−1', '45°', '0.3 m/s', '12 /min'].map(read)).toEqual([2.5, 2.5, 2.5, 0.5, 3, 4, -1, -1, 45, 0.3, 12]);
    expect(read('1.23456')).toBe(1.235);
  });

  it('are none when they are something else', () => {
    expect(['', ' ', 'two', '1.2.3', '1e9', '-', '2 miles', '1 000'].map(read)).toEqual([null, null, null, null, null, null, null, null]);
  });
});

describe('steps', () => {
  it('go from one value to the next and end at the limits', () => {
    const f = field(0.5, 1, 0.1);
    expect([stepped(f, 0.7, 1), stepped(f, 0.7, -1), stepped(f, 0.7, 10), stepped(f, 0.7, -10)]).toEqual([0.8, 0.6, 1, 0.5]);
  });

  it('take one between two of them to the next one first', () => {
    const f = field(0.5, 1, 0.1);
    expect([stepped(f, 0.73, 1), stepped(f, 0.73, -1)]).toEqual([0.8, 0.7]);
  });

  it('don’t gather rounding errors', () => {
    const f = field(0, 2, 0.05);
    let v = 0;
    for (let i = 0; i < 27; i++) v = stepped(f, v, 1);
    expect(v).toBe(1.35);
  });
});

describe('turns', () => {
  it('read from 0 to under 360 degrees', () => {
    expect([0, Math.PI / 2, -Math.PI / 2, Math.PI, -1e-9, 2 * Math.PI].map(degrees)).toEqual([0, 90, 270, 180, 0, 0]);
  });

  it('go back to either side of nothing', () => {
    expect([yawOf(90), yawOf(270), yawOf(-90), yawOf(450), yawOf(180)]).toEqual([Math.PI / 2, -Math.PI / 2, -Math.PI / 2, Math.PI / 2, Math.PI]);
  });
});
