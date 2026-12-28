/** The robots of a stage that is sent: what goes along, and what they are where they arrive. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { wear } from '@/app/robots/tools/fitted';
import type { LibraryEntry } from '@/app/state/types';
import type { ArmPart, BasePart } from '@/core/build/parts/types';
import type { Placement, Settings, Site } from '@/core/site/types';
import { ARM, CART } from '../../../core/build/checks/parts';

vi.mock('@/core/build/parts/table', () => ({
  basePart: (id: string): BasePart | null => (id === 'cart' ? CART : null), armPart: (id: string): ArmPart | null => (id === 'arm' ? ARM : null),
}));
const { linkTo, received, sendable } = await import('@/app/site/link/sharing');
const { unpacked } = await import('@/app/site/link/text');
const { partsEntry } = await import('@/app/library/entries');

const catalog = { robots: [{ id: 'cart', title: 'Cart', maker: 'x', license: { spdx: 'MIT' } }, { id: 'arm', title: 'Arm', maker: 'x', license: { spdx: 'MIT' } }] } as Catalog;
const entry = (id: string, title: string, group: LibraryEntry['group']) => ({ id, title, group, ...(group === 'cad' && { catalogId: id.slice(4) }) }) as LibraryEntry;
const built = (id: string, title: string, load = 1) => partsEntry({ id, title, build: { base: 'cart', arm: 'arm', tool: null, at: { x: 0, y: 0, yaw: 0 }, load } }, catalog);
const at = { x: 1, y: -0.30000000000000004, yaw: Math.PI / 2 };
const stage = (...entries: (string | undefined)[]): Site =>
  ({ id: 's', name: 'Hall', items: [{ id: 'bench-1', kind: 'bench', at, set: {} }], robots: entries.map((e, i): Placement => ({ key: i ? `r${i + 1}` : 'main', ...(e && { entry: e }), at })) });
const entriesOf = (s: Site) => s.robots?.map((r) => r.entry);
/** The same with these settings for each robot. */
const given = (s: Site, ...sets: (Settings | undefined)[]): Site => ({ ...s, robots: s.robots!.map((r, i) => ({ ...r, ...(sets[i] && { set: sets[i] }) })) });
/** In sixty characters of a script that takes nine for each in an address. */
const LONG_NAME = '部'.repeat(60);

describe('a stage that is sent', () => {
  let mine: LibraryEntry[], theirs: LibraryEntry[];
  beforeEach(() => {
    wear('ur5e', null);
    mine = [built('mine:1', 'Porter'), built('mine:2', 'Cart + Arm', 5), built('mine:3', LONG_NAME, 2), entry('mine:4', 'My arm', 'mine'), entry('cad:ur5e', 'UR5e', 'cad')];
    theirs = [entry('cad:ur5e', 'UR5e', 'cad'), entry('preset:x', 'X', 'preset')];
    vi.stubGlobal('location', { origin: 'https://studio.example', pathname: '/', search: '?robot=cad:ur5e' });
  });

  /** From one browser to another, through the link. */
  async function sent(site: Site, to: LibraryEntry[], list: Catalog | null = catalog) {
    const { link, without } = await linkTo(site, mine, catalog), [address, text] = link.split('#stage=');
    expect(address).toBe('https://studio.example/');
    return { ...received((await unpacked(text))!, to, list), without };
  }

  it('brings robots of the library by their id, and those built from parts as new ones of the user', async () => {
    const got = await sent(stage('cad:ur5e', 'mine:1', 'mine:2', 'mine:3'), theirs), [heavy, plain, porter] = got.library;
    expect(got).toMatchObject({ missing: 0, without: [], site: { ...stage(), robots: stage('cad:ur5e', porter.id, plain.id, heavy.id).robots } });
    expect(got.library.slice(3)).toEqual(theirs);
    expect([porter, plain, heavy].map((e) => [e.title, e.group, e.build?.load])).toEqual([['Porter', 'mine', 1], ['Cart + Arm', 'mine', 5], [LONG_NAME, 'mine', 2]]);
  });

  it('brings what a robot is for, whether it has a name of its own or not', async () => {
    mine = mine.map((e) => (e.build ? { ...e, build: { ...e.build, purpose: 'sand' } } : e));
    const got = await sent(stage('mine:1', 'mine:2'), theirs);
    expect(got.missing).toBe(0);
    expect(got.library.slice(0, 2).map((e) => [e.title, e.build?.purpose])).toEqual([['Cart + Arm', 'sand'], ['Porter', 'sand']]);
    expect((await sent(stage('mine:1', 'mine:2'), mine)).library).toBe(mine);
  });

  it('takes the robot the user has already, also when it stands there twice', async () => {
    const back = await sent(stage('mine:1', 'mine:1', 'mine:3'), mine);
    expect(back.library).toBe(mine);
    expect(entriesOf(back.site)).toEqual(['mine:1', 'mine:1', 'mine:3']);
    const twice = await sent(stage('mine:1', 'mine:1'), theirs);
    expect(twice.library).toHaveLength(theirs.length + 1);
    expect(new Set(entriesOf(twice.site)).size).toBe(1);
  });

  it('brings the tool of each arm: that of its place, else what arms like it wear in this browser, also if that is none', async () => {
    const arms = stage('cad:ur5e', 'cad:ur5e', 'cad:ur5e'), own = given(arms, undefined, { tool: 'sander' }, { tool: 'none' });
    expect((await sent(own, theirs)).site).toEqual(given(arms, { tool: 'none' }, { tool: 'sander' }, { tool: 'none' }));
    wear('ur5e', 'suction');
    expect((await sent(own, theirs)).site).toEqual(given(arms, { tool: 'suction' }, { tool: 'sander' }, { tool: 'none' }));
  });

  it('says nothing of a tool where the robot has its own, and leaves that of one it doesn’t know as it is', async () => {
    const all = stage('mine:1', 'preset:x', 'cad:gone'), got = await sent(given(all, { tool: 'sander', stand: 0.4 }, { tool: 'sander' }, { tool: 'sander' }), [...theirs, ...mine]);
    expect([got.missing, got.site.robots!.map((r) => r.set)]).toEqual([1, [{ stand: 0.4 }, { tool: 'sander' }, { tool: 'sander' }]]);
    mine.push(entry('preset:x', 'X', 'preset'));
    expect((await sent(given(stage('preset:x'), { tool: 'sander' }), theirs)).site).toEqual(stage('preset:x'));
  });

  it('brings that of an arm of the studio’s own, or leaves it with the place of one that can’t come', async () => {
    const drawn = (id: string, group: LibraryEntry['group'], effector: string) => ({ ...entry(id, 'Drawn', group), spec: { effector } }) as LibraryEntry;
    mine = [drawn('preset:x', 'preset', 'suction'), drawn('mine:5', 'mine', 'scanner')];
    const got = await sent(given(stage('preset:x', 'preset:x', 'mine:5'), undefined, { tool: 'sander' }), theirs);
    expect(got.site).toEqual(given(stage('preset:x', 'preset:x', undefined), { tool: 'suction' }, { tool: 'sander' }, { tool: 'scanner' }));
  });

  it('leaves out a robot that is only in this browser, but not its place', async () => {
    const site = stage('mine:4', 'cad:ur5e');
    const left = given(stage(undefined, 'cad:ur5e'), undefined, { tool: 'none' });
    expect(sendable(site, mine, catalog)).toEqual({ site: left, without: ['My arm'] });
    expect(entriesOf(site)).toEqual(['mine:4', 'cad:ur5e']);
    expect(await sent(site, theirs)).toEqual({ site: left, library: theirs, missing: 0, without: ['My arm'] });
  });

  it('brings the job of a robot and its stand, and leaves them with its place when it can’t come itself', async () => {
    const set = { tool: 'suction', from: 'bench-1', stand: 0.4 }, { tool: _, ...job } = set;
    const { site: got, missing, without } = await sent(given(stage('cad:ur5e', 'mine:4'), set, set), theirs);
    expect([got, missing, without]).toEqual([given(stage('cad:ur5e', undefined), set, job), 0, ['My arm']]);
  });

  it('counts the robots that aren’t there where it arrives', async () => {
    expect((await sent(stage('cad:ur5e', 'mine:1'), [])).missing).toBe(1);
    expect((await sent(stage('mine:1', undefined), theirs, null)).missing).toBe(1);
    expect(received(stage('build=cart.tentacle', 'build=<b>&name=', 'constructor'), theirs, catalog)).toMatchObject({ library: theirs, missing: 3 });
  });

  it('is as it was without robots', async () => {
    const { robots: _, ...bare } = stage();
    expect(await sent(bare, theirs)).toEqual({ site: bare, library: theirs, missing: 0, without: [] });
  });
});
