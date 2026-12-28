import { expect, it } from 'vitest';
import { neat, neatSpot } from '@/core/site/edit/snap/grid';

const turned = (yaw: number) => neatSpot({ x: 0, y: 0, yaw }).yaw;

it('makes a number as short as it was meant, and leaves any other as it is', () => {
  expect([0.1 + 0.2, -3.0500000000000003, -1e-17, 1.23456, 1 / 3].map(neat)).toEqual([0.3, -3.05, 0, 1.23456, 1 / 3]);
});

it('makes a turn the same number as somebody’s who types its degrees', () => {
  for (let tenths = -1799; tenths <= 1800; tenths++) {
    const typed = (Number((tenths / 10).toFixed(1)) * Math.PI) / 180;
    expect([turned(typed), turned((tenths * Math.PI) / 1800), turned(typed + 2 * Math.PI)]).toEqual([typed, typed, typed]);
  }
  expect([turned(-Math.PI), turned(0.5)]).toEqual([Math.PI, 0.5]);
});
