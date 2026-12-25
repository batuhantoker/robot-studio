/** Opening the built robot an address asks for. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LibraryEntry } from '@/app/state/types';
import type { Catalog } from '@/app/library/catalog';
import type { ArmPart, BasePart } from '@/core/build/parts/types';
import { ARM, CART } from '../../../core/build/checks/parts';

vi.mock('@/core/build/parts/table', () => ({
  basePart: (id: string): BasePart | null => (id === 'cart' ? CART : null), armPart: (id: string): ArmPart | null => (id === 'arm' || id === 'unlisted' ? ARM : null),
}));
const { linkIssue, linkParams, openLinked } = await import('@/app/library/link/built');
const { partsEntry } = await import('@/app/library/entries');

const catalog = { robots: [{ id: 'cart', title: 'Cart', maker: 'x', license: { spdx: 'MIT' } }, { id: 'arm', title: 'Arm', maker: 'x', license: { spdx: 'MIT' } }] } as Catalog;
const preset = { id: 'preset:x', title: 'X', group: 'preset' } as LibraryEntry;
const build = (load: number) => ({ base: 'cart', arm: 'arm', tool: null, at: { x: 0, y: 0, yaw: 0 }, load });
const mine = (id: string, title: string, load = 1) => partsEntry({ id, title, build: build(load) }, catalog);
const q = (search: string) => new URLSearchParams(search);
const open = (search: string, library: LibraryEntry[], last?: string) => openLinked(library, q(search), catalog, last);

describe('a link to a built robot', () => {
  let library: LibraryEntry[];
  beforeEach(() => void (library = [mine('mine:1', 'Porter'), mine('mine:2', 'Cart + Arm'), mine('mine:3', 'Heavy', 5), preset]));

  it('puts a robot the user doesn’t have on top of their list', () => {
    const { library: next, id } = open('build=cart.arm.suction.50&name=Picker', library)!;
    expect(next.slice(1)).toEqual(library);
    expect(next[0]).toMatchObject({ id, title: 'Picker', group: 'mine', build: { tool: 'suction', at: { x: 0.05, y: 0, yaw: 0 }, load: 1 } });
    expect(open('build=cart.arm.suction', [preset])!.library[0].title).toBe('Cart + Arm');
    expect(open('build=cart.arm.suction', library)!.library[0].title).toBe('Cart + Arm 2');
  });

  it('opens the one the user has, by its name when several are alike', () => {
    expect(open('build=cart.arm..0.0.0.5000&name=Someone+else’s', library)).toEqual({ library, id: 'mine:3' });
    expect(open('build=cart.arm&name=Porter', library)!.id).toBe('mine:1');
    expect(open('build=cart.arm', library)!.id).toBe('mine:2');
    expect(open('build=cart.arm&name=Unheard+of', library)!.id).toBe('mine:1');
    expect(open('build=cart.arm&name=Porter', library, 'mine:2')!.id).toBe('mine:2');
    expect(open('build=cart.arm&name=Porter', library, 'mine:3')!.id).toBe('mine:1');
  });

  it('opens it again from what its own address says', () => {
    for (const e of library.slice(0, 3)) expect(open(String(new URLSearchParams(linkParams({ ...e, build: e.build! }, catalog))), library)!.id).toBe(e.id);
    expect(linkParams({ ...library[1], build: library[1].build! }, catalog)).toEqual([['build', 'cart.arm']]);
  });

  it('tells the robot the user has what the link is for, and forgets nothing for a link that doesn’t say', () => {
    const told = open('build=cart.arm&for=sand&name=Porter', library)!;
    expect(told.id).toBe('mine:1');
    expect(told.library.map((e) => e.build?.purpose)).toEqual(['sand', undefined, undefined, undefined]);
    expect(open('build=cart.arm&name=Porter', told.library)!.library[0].build!.purpose).toBe('sand');
    expect(open('build=cart.arm.suction&for=pick', library)!.library[0].build!.purpose).toBe('pick');
    expect(open('build=cart.arm.suction&for=juggling', library)!.library[0].build).not.toHaveProperty('purpose');
  });

  it('brings an arm that hangs in the air back onto the deck', () => {
    expect(open('build=cart.arm..1900.-1900', library)!.library[0].build!.at).toEqual({ x: 0.2, y: -0.1, yaw: 0 });
  });

  it('says why one can’t be opened, and opens nothing', () => {
    const says = (search: string, now: Catalog | null = catalog) => linkIssue(q(search), now);
    expect(says('robot=arm')).toBeNull();
    expect(says('build=cart.arm')).toBeNull();
    expect(says('build=cart')).toMatch(/incomplete/);
    expect(says('build=cart.arm', null)).toMatch(/didn’t load/);
    expect(says('build=submarine.arm')).toMatch(/a base that isn’t/);
    expect(says('build=cart.tentacle')).toMatch(/an arm that isn’t/);
    expect(says('build=cart.unlisted')).toMatch(/an arm that isn’t/);
    for (const search of ['', 'build=cart', 'build=cart.tentacle', 'build=constructor.arm']) expect(open(search, library), search).toBeNull();
    expect(openLinked(library, q('build=cart.arm'), null)).toBeNull();
  });
});

describe('a link to one robot of the library', () => {
  it('says so when the robot isn’t there, as with those the published site leaves out', () => {
    const says = (search: string, now: Catalog | null = catalog) => linkIssue(q(search), now);
    expect(says('robot=cad:ur15')).toBe('This link is for a robot that isn’t in the library.');
    expect(says('robot=prosthesis:gone')).toMatch(/isn’t in the library/);
    expect(says('robot=cad:arm', null)).toMatch(/didn’t load/);
    for (const search of ['robot=cad:arm', 'robot=arm', 'robot=preset:x', 'robot=mine:1', 'robot=', '']) expect(says(search), search).toBeNull();
  });
});
