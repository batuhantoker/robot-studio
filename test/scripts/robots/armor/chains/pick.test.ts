import { expect, it } from 'vitest';
// @ts-expect-error The build scripts are plain JavaScript.
import { pickChains, placeTips } from '../../../../../scripts/robots/armor/chains/pick.mjs';

it('puts a tool point where the catalog says, on the default chain too', () => {
  const legs = ['fl', 'fr'].map((leg) => ({ joints: [`${leg}_hip`, `${leg}_knee`], body: `${leg}_shin`, depth: 2 }));
  const { chain, chains } = pickChains({ candidates: legs, jointBody: new Map() }, 'legged');
  placeTips(chains, { fl_shin: [0, 0, -0.3] });
  expect(chain.tip).toEqual({ body: 'fl_shin', pos: [0, 0, -0.3] });
  expect(chains.map((c: { tip: { pos: number[] } }) => c.tip.pos)).toEqual([[0, 0, -0.3], [0, 0, 0]]);
  expect(() => placeTips(chains, { foot: [0, 0, 0] })).toThrow(/no chain ends at foot/);
});
