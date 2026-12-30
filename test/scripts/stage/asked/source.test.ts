/** What somebody can ask the command for: ready-made stages, links, files that start from others, and robots by the names people use. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Catalog, CatalogRobot } from '@/app/library/catalog';
import { packed } from '@/app/site/link/text';
import { listed } from '@/core/site/file/words';
import type { SiteFile } from '@/core/site/file/write';
import { READY, siteOf } from '@/core/site/ready/all';
import { stageFor } from '../../../../scripts/stage/asked/source';
import type { Wrong } from '../../../../scripts/stage/wrong';

const dir = mkdtempSync(path.join(tmpdir(), 'stage-'));
afterAll(() => rmSync(dir, { recursive: true }));

const robot = (id: string, title: string): CatalogRobot => ({ id, title, maker: '', dof: 6, description: '', xml: '', files: [], chain: null, license: { spdx: null, file: null, source: '' } });
const library = async () => ({ robots: [
  robot('armor-ur10e', 'Universal Robots UR10e'), robot('armor-ur-series', 'Universal Robots UR15'), robot('ur5e', 'Universal Robots UR5e'), robot('armor-ur5e', 'Universal Robots UR5e'),
  robot('armor-kuka-kr16', 'KUKA KR 16-2'), robot('armor-husky', 'Clearpath Husky'),
] }) as Catalog;

const write = (name: string, file: unknown) => writeFileSync(path.join(dir, name), typeof file === 'string' ? file : JSON.stringify(file));
const ask = (what: string, minutes?: number) => stageFor(what, dir, library, minutes);
const wrong = (what: string, minutes?: number) => ask(what, minutes).then(() => [], (e: Wrong) => e.all);
/** What becomes of a robot by this name on the packing line. */
async function named(name: string): Promise<string | readonly string[]> {
  write('named.json', { stage: 'packing', robots: { main: { robot: name } } });
  return ask('named.json').then(({ site: { robots: [its] = [] } }) => [its.entry, its.set!.tool].filter(Boolean).join(' with '), (e: Wrong) => e.all);
}

describe('the stage somebody asks for', () => {
  it('is a ready-made one, with the robot that the library has for it', async () => {
    const [first, second] = [await ask('packing'), await stageFor('packing', dir, async () => ({ robots: [robot('armor-kawasaki-rs025n', 'Kawasaki RS025N')] }) as Catalog)];
    const who = ({ site }: typeof first) => site.robots!.map((r) => [r.entry, r.set!.tool]);
    expect([first.site.name, first.minutes, who(first), who(second)]).toEqual(['Packing line', 10, [['cad:armor-kuka-kr16', 'vacuum_pad']], [['cad:armor-kawasaki-rs025n', 'vacuum_pad']]]);
  });

  it('is what a link of the studio has in it', async () => {
    const site = siteOf(READY.find((r) => r.id === 'machining')!, 'x', 'Mine'), { site: now } = await ask(`https://studio.example/#stage=${await packed(site)}`);
    expect([now.name, now.items.length, now.robots!.length]).toEqual(['Mine', site.items.length, 1]);
    expect(await wrong('https://studio.example/#stage=1abc')).toEqual(['This link is incomplete, so there is no stage in it. In a terminal it has to stand in quotes.']);
  });

  it('is a file, and one that starts from another is called after itself unless it has a name', async () => {
    write('line.json', { name: 'Line', minutes: 30, things: { 'belt-1': { place: [0, 0], speed: 0.2 } } } satisfies SiteFile);
    write('fast.json', { stage: 'line.json', things: { 'belt-1': { speed: 1 } } } satisfies SiteFile);
    write('named-fast.json', { stage: 'fast.json', name: 'As fast as it goes', minutes: 20 } satisfies SiteFile);
    const all = await Promise.all([ask('line.json'), ask('fast.json'), ask('named-fast.json'), ask('fast.json', 60)]);
    expect(all.map(({ site, minutes }) => [site.name, site.items[0].set.speed, minutes])).toEqual([['Line', 0.2, 30], ['fast', 1, 30], ['As fast as it goes', 1, 20], ['fast', 1, 60]]);
  });

  it('is told apart from what can’t be one', async () => {
    write('a.json', { stage: 'b.json' });
    write('b.json', { stage: 'a.json' });
    write('broken.json', '{ "things": ');
    expect(await wrong('a.json')).toEqual(['a.json starts from itself.']);
    expect(await wrong('broken.json')).toEqual([expect.stringMatching(/^broken\.json can’t be read as JSON: .+\.$/)]);
    expect(await wrong('packng')).toEqual([`There is no stage or file called “packng”. The ready-made stages are ${listed(READY.map((r) => r.id))}.`]);
    expect(await wrong('packing', 5)).toEqual(['A stage runs for 10 minutes or more, not 5.']);
    write('null.json', 'null');
    write('on.json', { stage: 'odd.json' });
    write('odd.json', { stage: 'packing', things: 5 });
    expect(await wrong('null.json')).toEqual(['A stage is written down as { "things": { … }, "robots": { … } }.']);
    expect(await wrong('on.json')).toEqual([expect.stringMatching(/^odd\.json: “things” is a list of them by name: /)]);
    write('soon.json', { stage: 'packing', minutes: 'ten' });
    expect(await wrong('soon.json')).toEqual(['A stage runs for 10 minutes or more, not "ten".']);
  });

  it('needs no library where there are no robots', async () => {
    write('belt.json', { things: { 'belt-1': { place: [0, 0] } } });
    write('hall.json', { stage: 'empty', things: { 'belt-1': { place: [0, 0] } } });
    const asked = () => Promise.reject(new Error('asked')), all = await Promise.all(['belt.json', 'hall.json'].map((f) => stageFor(f, dir, asked)));
    expect(all.map(({ site }) => site.items.map((i) => i.id))).toEqual([['belt-1'], ['hall-1', 'gate-1', 'lane-1', 'belt-1']]);
    await expect(stageFor('packing', dir, asked)).rejects.toThrow('asked');
  });
});

describe('a robot', () => {
  it.each([
    ['armor-ur10e', 'armor-ur10e'], ['cad:armor-ur10e', 'armor-ur10e'], ['UR15', 'armor-ur-series'], ['kuka kr 16', 'armor-kuka-kr16'], ['ur5e', 'ur5e'],
  ])('goes by its id or by a name that only one has: %s', async (name, id) => {
    expect(await named(name)).toBe(`cad:${id} with vacuum_pad`);
  });

  it('can be one of the presets, which every library has', async () => {
    expect(await named('preset:iiwa14')).toBe('preset:iiwa14 with vacuum_pad');
  });

  it('is asked for once more when its name could be several, or is a little off', async () => {
    expect(await named('UR5e')).toEqual(['main: “UR5e” could be ur5e or armor-ur5e.']);
    expect(await named('armor-ur3e')).toEqual([expect.stringMatching(/^main: the library has no robot “armor-ur3e”\. It has .*armor-ur10e.*\.$/)]);
    for (const name of ['Atlas', 'preset:nothing', 'mine:ur5e']) expect(await named(name)).toEqual([`main: the library has no robot “${name}”. Those it has are listed with --robots.`]);
  });

  it('can be one that was built, by its address', async () => {
    expect(await named('http://localhost:5173/?build=armor-husky.ur5e.suction&for=pick&name=My%20picker')).toBe('build=armor-husky.ur5e.suction&for=pick&name=My picker');
    expect(await named('build=armor-husky.ur5e.suction')).toBe('build=armor-husky.ur5e.suction');
    expect(await named('build=husky.ur5')).toEqual(['main: the library has no base called “husky”.', 'main: the library has no arm called “ur5”.']);
    expect(await named('build=armor-husky')).toEqual(['main: build=armor-husky is incomplete. It is build=<base>.<arm>.<tool>, as in the address of a robot that you built.']);
  });
});
