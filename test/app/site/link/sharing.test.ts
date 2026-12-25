/** The robots of a stage that is sent: what goes along, and what they are where they arrive. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import type { LibraryEntry } from '@/app/state/types';
import type { ArmPart, BasePart } from '@/core/build/parts/types';
import type { EffectorKind } from '@/core/robot/schema/types';
import type { Placement, Site } from '@/core/site/types';
import { ARM, CART } from '../../../core/build/checks/parts';

vi.mock('@/core/build/parts/table', () => ({
  basePart: (id: string): BasePart | null => (id === 'cart' ? CART : null), armPart: (id: string): ArmPart | null => (id === 'arm' ? ARM : null),
}));
/** What the arms wear in the browser the stage leaves. */
const worn: Record<string, EffectorKind> = {};
vi.mock('@/app/robots/tools/fitted', () => ({ fittedTool: (id: string) => worn[id] ?? null }));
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
/** In sixty characters of a script that takes nine for each in an address. */
const LONG_NAME = '部'.repeat(60);

describe('a stage that is sent', () => {
  let mine: LibraryEntry[], theirs: LibraryEntry[];
  beforeEach(() => {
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

  it('brings the tool an arm wears', async () => {
    worn.ur5e = 'suction';
    const got = await sent(stage('cad:ur5e', 'preset:x'), theirs), junk = received(stage('cad:ur5e&tool=laser', 'preset:x&tool=suction', 'cad:gone&tool=suction'), theirs, catalog);
    delete worn.ur5e;
    expect(got).toMatchObject({ missing: 0, site: stage('cad:ur5e', 'preset:x'), tools: new Map([['ur5e', 'suction']]) });
    expect([junk.tools.size, junk.missing, entriesOf(junk.site)]).toEqual([0, 1, ['cad:ur5e', 'preset:x', 'cad:gone']]);
  });

  it('leaves out a robot that is only in this browser, but not its place', async () => {
    const site = stage('mine:4', 'cad:ur5e');
    expect(sendable(site, mine, catalog)).toEqual({ site: stage(undefined, 'cad:ur5e'), without: ['My arm'] });
    expect(entriesOf(site)).toEqual(['mine:4', 'cad:ur5e']);
    expect(await sent(site, theirs)).toEqual({ site: stage(undefined, 'cad:ur5e'), library: theirs, tools: new Map(), missing: 0, without: ['My arm'] });
  });

  it('brings the job of a robot and its stand, and leaves them with its place when it can’t come itself', async () => {
    const set = { from: 'bench-1', stand: 0.4 }, given = (...entries: (string | undefined)[]): Site => { const s = stage(...entries); return { ...s, robots: s.robots!.map((r) => ({ ...r, set })) }; };
    const { site: got, missing, without } = await sent(given('cad:ur5e', 'mine:4'), theirs);
    expect([got.robots, missing, without]).toEqual([given('cad:ur5e', undefined).robots, 0, ['My arm']]);
    worn.ur5e = 'suction';
    const wearing = await sent(given('cad:ur5e'), theirs);
    delete worn.ur5e;
    expect([wearing.site.robots, [...wearing.tools]]).toEqual([given('cad:ur5e').robots, [['ur5e', 'suction']]]);
  });

  it('counts the robots that aren’t there where it arrives', async () => {
    expect((await sent(stage('cad:ur5e', 'mine:1'), [])).missing).toBe(1);
    expect((await sent(stage('mine:1', undefined), theirs, null)).missing).toBe(1);
    expect(received(stage('build=cart.tentacle', 'build=<b>&name=', 'constructor'), theirs, catalog)).toMatchObject({ library: theirs, missing: 3 });
  });

  it('is as it was without robots', async () => {
    const { robots: _, ...bare } = stage();
    expect(await sent(bare, theirs)).toEqual({ site: bare, library: theirs, tools: new Map(), missing: 0, without: [] });
  });
});
