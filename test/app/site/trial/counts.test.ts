import { expect, it } from 'vitest';
import { Counts } from '@/app/site/trial/counts';
import { SCAN, bench, by, part, until } from '../../../support/site/holder';

it('tells what came of the last part only if that was done while it counted', () => {
  const plant = bench(by(SCAN)), next = () => {
    const { n } = part(plant);
    until(plant, () => part(plant).n > n, 200);
  };
  next();
  const counts = new Counts(plant, new Map([['main', 'Arm']])), last = () => counts.end().things.map((t) => t.last?.past.map((d) => d.does));
  expect(last()).toEqual([undefined]);
  next();
  expect(last()).toEqual([['scan']]);
});
