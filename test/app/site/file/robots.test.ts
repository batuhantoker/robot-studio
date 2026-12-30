/** Robots as somebody writes them down, and as the library has them. More of it is asked for by the command line's tests. */
import { describe, expect, it } from 'vitest';
import type { Catalog, CatalogRobot } from '@/app/library/catalog';
import { called, known } from '@/app/site/file/robots';

const robot = (id: string, title: string): CatalogRobot => ({ id, title, maker: '', dof: 6, description: '', xml: '', files: [], chain: null, license: { spdx: null, file: null, source: '' } });
const LIST = { robots: [robot('armor-ur5e', 'Universal Robots UR5e'), robot('armor-kuka-kr16', 'KUKA KR 16-2')] } as Catalog;

it('is found by any words of its name or id', () => {
  expect([['ur5E'], ['KR', '16'], ['robots', 'armor'], ['kuka', 'ur5e'], []].map((words) => called(LIST.robots, words).length)).toEqual([1, 1, 1, 0, 2]);
});

describe('a robot of a file', () => {
  const ask = (name: string, list: Catalog | null) => {
    const wrong: string[] = [], { robots } = known({ robots: { main: { robot: name, tool: 'suction' } } }, list, wrong, 'Look there.');
    return wrong.length ? wrong : robots!.main;
  };

  it('has the id that the library has it by, and all else as it was', () => {
    expect([ask('KR 16', LIST), ask('preset:scara', LIST)]).toEqual([{ robot: 'armor-kuka-kr16', tool: 'suction' }, { robot: 'preset:scara', tool: 'suction' }]);
  });

  it('is told where to be looked for when it isn’t there', () => {
    expect(ask('Atlas', LIST)).toEqual(['main: the library has no robot “Atlas”. Look there.']);
  });

  it('can only be a preset while there is no list', () => {
    expect([ask('preset:scara', null), ask('armor-ur5e', null)]).toEqual([{ robot: 'preset:scara', tool: 'suction' }, ['main: the library has no robot “armor-ur5e”. Look there.']]);
  });
});
