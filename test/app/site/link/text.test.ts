/** Whole stages as short texts: there and back, long after, damaged, and made to do harm. */
import { deflateSync, inflateSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { onGrid } from '@/core/site/edit/place';
import { out } from '@/core/site/frames';
import { GROUPS } from '@/core/site/kinds';
import type { LooseData } from '@/core/site/loose/data';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { readSite } from '@/core/site/saved';
import type { Setting, Site, Spot } from '@/core/site/types';
import { SHORT } from '@/app/site/link/short-names';
import { packed, unpacked } from '@/app/site/link/text';
import { item, site } from '../../../support/site/made';

// The walker goes round corners and names another item, and no list of short names has heard of it.
vi.mock('@/core/site/people/all', async () => ({ PEOPLE: [{ ...(await import('../../../support/site/stages/walker')).walker, path: [[0, 0], [1, 0]] }] }));

const KINDS = GROUPS.flatMap((g) => g.kinds);
/** Who names another item, and what they can name: too rare among all the others. */
const PAIR = KINDS.filter((k) => ['walker', 'bench'].includes(k.id));
const NAMES = ['Main line', 'Ablage Süd', '部品置き場 2', 'حزام ناقل', '👩‍🔧 Karl', 'a "b" \\ c\n', '<b>&amp;', 'cut \ud83d', '__proto__', '0'];
const FORM = '1';
/** Made on the day links were. */
const FIRST = '1eJxVjz1OxDAQha8STUH1Yo3_2A3S9jR0dJYLZ9diozhGGCKgRByBK1BwA3o4CwW3QM5qJXbKmfe-N8_RqJ-6OxV6Al2GlGKjm6_P5vf14-ftheCcQauZIc8ZDKc7UJ9CHgmGIZWw3sMxqJXCmu7_rOloktDCQK_xUOboQVdhyE0acqTFqyqJGcYy3AosjPWoxpWHUxKKD3zFJ6MIJGkRMpSHo8eQxlgOq7ZjhrMS1Me83beKKtPVk1QWxEKf4tgQ2hqlmX0t5WgKQ156WkbF0TbsLuZil7-pqGM49fOQdptQptvS7uf78VlU1VkOU9xcl-_3m1gOFk2wC_4Pivhg4w';
const text = (plain: string | Buffer) => FORM + deflateSync(plain).toString('base64url');

/** Anything the studio could have on its stage: on the grid, joined, dragged by hand. */
function anySite(seed: number): Site {
  const r = rng(seed), upTo = (n: number) => Math.floor(r() * n), one = <T>(all: readonly T[]): T => all[upTo(all.length)];
  const turn = () => one([0, Math.PI / 2, -Math.PI / 2, Math.PI, 1, (upTo(360) * Math.PI) / 180 - Math.PI, r() * 6 - 3]);
  const at = (far = 10): Spot => {
    const v = () => one([upTo(200 * far) / 100 - far, onGrid(r() * 2 * far - far), r() * 2 * far - far, upTo(far)]) + 0;
    return one([{ x: 0, y: 0, yaw: 0 }, { x: v(), y: v(), yaw: turn() }, out({ x: v(), y: v(), yaw: turn() }, { x: 1.45, y: 0, yaw: 0 })]);
  };
  const items: unknown[] = [], ids: string[] = [];
  for (let i = 0, n = upTo(40); i < n; i++) {
    const kind = one(r() < 0.5 ? PAIR : KINDS), next = ids.filter((d) => d.startsWith(`${kind.id}-`)).length + 1, id = `${kind.id}-${r() < 0.8 ? next : 1000 + upTo(9e5)}`;
    const set = Object.entries(kind.fields).filter(() => r() < 0.5).map(([k, f]): [string, Setting] => [k,
      f.type === 'number' ? one([f.min, f.min + Math.round((r() * (f.max - f.min)) / f.step) * f.step, f.min + r() * (f.max - f.min)])
        : f.type === 'switch' ? r() < 0.5 : f.type === 'choice' ? one(f.options)[0] : one(['bench-1', 'bench-2', ...ids])]);
    items.push({ id, kind: kind.id, at: at(), set: Object.fromEntries(set), name: r() < 0.3 ? one(NAMES) : '', path: Array.from({ length: 2 + upTo(6) }, () => [at(3).x, at(3).y]) });
    ids.push(id);
  }
  const job = () => ({ ...(r() < 0.5 && { tool: one(['none', 'sander']) }), ...(r() < 0.8 && { from: one(['belt-1', ...ids]) }), ...(r() < 0.4 && { at: 'press-1' }), ...(r() < 0.8 && { to: one(['pallet-1', ...ids]) }), ...(r() < 0.6 && { stand: one([0.4, 0.05 + 0.05 * upTo(20), 1.2]) }) });
  const robots = Array.from({ length: upTo(5) }, (_, i) => ({ key: i ? `r${i + 1}` : 'main', at: at(), ...(r() < 0.8 && { entry: one(['cad:ur5e', 'build=cart.arm&name=Träger 部品', 'preset:x']) }), ...(r() < 0.5 && { set: job() }) }));
  return readSite({ id: `s${seed}`, name: one(NAMES), items, robots })!;
}

describe('a stage as a text', () => {
  it('comes back as it went in, whatever stands on it', async () => {
    let paths = 0, names = 0, goes = 0, unexact = 0, jobs = 0;
    for (let seed = 1; seed <= 800; seed++) {
      const s = anySite(seed), t = await packed(s);
      expect(t).toMatch(/^1[\w-]*[a-z\d]$/i);
      expect(await unpacked(t), `site ${seed}`).toEqual(s);
      jobs += (s.robots ?? []).filter((r) => r.set).length;
      for (const i of s.items) [paths, names, goes, unexact] = [paths + +!!i.path, names + +!!i.name, goes + +('to' in i.set), unexact + +(i.at.x * 100 !== Math.round(i.at.x * 100))];
    }
    expect(Math.min(paths, names, goes, unexact, jobs)).toBeGreaterThan(300);
  });

  it('is short: a line of sixty belts takes a few hundred characters', async () => {
    const belts = Array.from({ length: 60 }, (_, i) => item(`belt-${i + 1}`, onGrid(i * 2), 1.6, 0, i % 3 ? {} : { length: 2.5 }));
    expect((await packed(site(...belts))).length).toBeLessThan(700);
  });

  it('opens links that are out there', async () => {
    const sent: Site = {
      id: 'k3x9q2ab', name: 'Halle 3 · 部品',
      items: [
        item('infeed-1', -3, 1.6, 0, { what: 'blank', every: 12.5 }), { ...item('belt-1', -1.5499999999999998, 1.6, 0, { length: 3.4, hold: true }), name: 'Main line' },
        item('belt-7', 2.4, 1, Math.PI / 4, { speed: 0.45 }), item('bench-2', 2, -1.2000000000000002, 1), item('walker-1', 0, 0, -Math.PI / 2, { to: 'bench-2' }, [[0, 0], [1.25, 0.30000000000000004], [-2, 3]]),
      ],
      robots: [{ key: 'main', entry: 'cad:ur5e', at: { x: 0.4, y: 0.5, yaw: Math.PI / 2 } }, { key: 'r2', entry: 'build=armor-husky.ur5e&name=Träger', at: { x: 0, y: 0, yaw: 0 } }, { key: 'r3', at: { x: 5, y: 0, yaw: 0 } }],
    };
    expect(await unpacked(FIRST)).toEqual(sent);
  });

  it('never changes a short name that is out there', () => {
    expect(SHORT.join(' ')).toMatch(/^belt length height operator infeed outfeed curve speed width look rollers slope merge split mill lathe press sealer inspection carrier passer bench rack shelf pallet trolley cabinet hall gate column lane area fence curtain bollard rail sign depth hold what every angle side radius rise sends cycle auto size from at to pace walks stops bays levels layers filled stocked type opens open stands walls floor door style color rails on wide low hatched guard gap load boxes cartons totes trays panel lamp vice stand high swap holder part lean tool truck dock stays/);
    expect(new Set(SHORT).size).toBe(SHORT.length);
  });

  it('takes along what the stage builds of its own', async () => {
    const suv: OwnData = { like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] }, rack: OwnData = { name: 'Rack', colors: ['red'], parts: { frame: { size: [0.8, 0.6, 1.8], at: [0, 0, 0], mass: 30 } } };
    const all = readSite({ ...site(item('station-1', 0, 0, 0, { product: idOf(suv) }), item('station-2', 0, 9, 0, { product: idOf(rack) }), item('station-3', 0, 18, 0, { product: 'cabinet' })), products: { [idOf(suv)]: suv, [idOf(rack)]: rack } })!, t = await packed(all);
    expect([await unpacked(t), all.products]).toEqual([all, { [idOf(suv)]: suv, [idOf(rack)]: rack }]);
    // Without any the text is what it always was.
    const { products: _, ...plain } = all;
    expect(inflateSync(Buffer.from((await packed({ ...plain, items: [] })).slice(1), 'base64url')).toString()).toBe(JSON.stringify([all.id, all.name, [], []]));
  });

  it('takes along its own goods, with products of its own or without', async () => {
    const crate: LooseData = { like: 'tote', name: 'Crate', size: [0.5, 0.4, 0.3], mass: 12, color: '#d9822b' }, suv: OwnData = { like: 'car', name: 'SUV' };
    const feeds = readSite({ ...site(item('infeed-1', 0, 0, 0, { what: idOf(crate) }), item('pallet-1', 0, 9, 0, { load: idOf(crate), layers: 2 })), goods: { [idOf(crate)]: crate } })!, both = { ...feeds, products: { [idOf(suv)]: suv } };
    const plain = async (s: Site) => JSON.parse(inflateSync(Buffer.from((await packed(s)).slice(1), 'base64url')).toString()).slice(4);
    expect([await unpacked(await packed(feeds)), feeds.goods, await unpacked(await packed(both))]).toEqual([feeds, { [idOf(crate)]: crate }, both]);
    expect([await plain(feeds), await plain(both)]).toEqual([[0, { [idOf(crate)]: crate }], [{ [idOf(suv)]: suv }, { [idOf(crate)]: crate }]]);
  });

  it('reads full names, and leaves out what it doesn’t know', async () => {
    const rows = [['belt', 100, '0.30000000000000004', 900, ['length', 3, 'colour', 1]], ['teapot', 1], [999, 1], [0], [0, 5, 0, 0, 0, 0, 0, 7, 'later'], 3, null];
    expect(await unpacked(text(JSON.stringify(['a', 'Hall', rows, [['main', 0, 0, 0, 'cad:x', 'later'], ['r2', 100]], 'later'])))).toEqual({
      id: 'a', name: 'Hall',
      items: [item('belt-1', 1, 0.30000000000000004, Math.PI / 2, { length: 3 }), item('belt-2'), item('belt-7', 0.05)],
      robots: [{ key: 'main', entry: 'cad:x', at: { x: 0, y: 0, yaw: 0 } }, { key: 'r2', at: { x: 1, y: 0, yaw: 0 } }],
    });
  });
});

describe('a text that isn’t a stage', () => {
  /** More than any of them takes on a slow computer (ms). */
  const LONG = 500;

  /** With the milliseconds of the processor it took, as the computer may be busy with other things. A slow one is tried again. */
  async function timed(t: string, tries = 3): Promise<[Site | null, number]> {
    const from = process.cpuUsage(), got = await unpacked(t), { user, system } = process.cpuUsage(from), ms = (user + system) / 1000;
    return ms < LONG || tries < 2 ? [got, ms] : timed(t, tries - 1);
  }

  it('is nothing when a link was cut or changed on its way', async () => {
    const r = rng(5), at = (s: string) => Math.floor(r() * s.length), any = () => 'ABCXYZabcxyz0189-_'[Math.floor(r() * 18)];
    for (let i = 0; i < 400; i++) {
      const s = anySite(i + 1), t = await packed(s), k = at(t);
      const wrong = [t.slice(0, k), t.slice(0, k) + any() + t.slice(k + 1), t.slice(0, k) + any() + t.slice(k), t.slice(0, k) + t.slice(k + 2), t.slice(0, k) + t.slice(k).toLowerCase()][i % 5];
      const [got, ms] = await timed(wrong);
      // The last character may hold bits that nobody reads.
      expect(got === null || JSON.stringify(got) === JSON.stringify(s), `${i}: ${wrong}`).toBe(true);
      expect(ms).toBeLessThan(LONG);
    }
  });

  it('does no harm when it was made to', async () => {
    const many = (s: string, n: number) => s.repeat(n), row = (more: string) => text(`["a","b",[[0,1,1,1,${more}]]]`);
    const nothing = ['', FORM, '2', 'null', `${FORM}!!`, `${FORM}A`, FORM + many('A', 1e6), many('1', 3e6), text(''), text('null'), text('7'), text('{"length":3}'), text('["a","b",{"length":9e9}]'), text(Buffer.alloc(1e8)), text(many('[', 1e6) + many(']', 1e6)), text(many('[', 19e5)), text(`"${many('a', 2e6)}"`), `${text('["a","b",[]]')}AAAA`];
    for (const t of nothing) {
      const [got, ms] = await timed(t);
      expect(got, t.slice(0, 40)).toBeNull();
      expect(ms, t.slice(0, 40)).toBeLessThan(LONG);
    }
    const odd = [
      text(`["a","b",[${many('[0],', 4e5)}0]]`), row(`[${many('1,1,', 4e5)}1,1]`), row(`0,0,[${many('1,', 9e5)}1]`), row(`[${Array.from({ length: 1e5 }, (_, i) => `"${i}",1`).join()}]`),
      text(`["a","${many('n', 19e5)}",[[0]]]`), text('["a","b",[[{"toString":1}],[0,{"valueOf":1}],[0,1e999,0,0],[0,[],{}],[0,1,1,1,["__proto__",{"x":1},"length",{"a":1}]]],[[{}],["main",null],["main",0,0,0,{"a":1}]]]'),
    ];
    for (const t of odd) {
      const [got, ms] = await timed(t);
      expect(got === null || got.items.length <= 400, t.slice(0, 40)).toBe(true);
      expect(got && readSite(got)).toEqual(got);
      expect(ms, t.slice(0, 40)).toBeLessThan(LONG);
    }
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it('is nothing when it is noise', async () => {
    const r = rng(9), noise = (n: number) => Buffer.from(Array.from({ length: n }, () => Math.floor(r() * 256)));
    for (let i = 0; i < 100; i++) for (const t of [FORM + noise(1 + i * 7).toString('base64url'), text(noise(1 + i * 7))]) expect(await unpacked(t)).toBeNull();
  });
});
