/** The command as it is run in a terminal. */
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { unpacked } from '@/app/site/link/text';
import { listed } from '@/core/site/file/words';
import { type SiteFile, fileOf, textOf } from '@/core/site/file/write';
import { products } from '@/core/site/products/all';
import { pack } from '../../support/pack';
import { both, line as lineOf } from '../../support/site/car/line';

const dir = mkdtempSync(path.join(tmpdir(), 'stage '));
afterAll(() => rmSync(dir, { recursive: true }));

const stage = (...args: string[]) => new Promise<{ code: number; out: string; err: string }>((done) => {
  execFile(process.execPath, [path.resolve('scripts/stage/run.mjs'), ...args], { cwd: tmpdir(), env: { ...process.env, INIT_CWD: dir } }, (e, out, err) => done({ code: e ? Number(e.code) : 0, out, err }));
});
const read = (name: string) => JSON.parse(readFileSync(path.join(dir, name), 'utf8'));

/** Metal blocks go from one belt to another. */
const LOW = { width: 0.3, height: 0.65 }, blocks: SiteFile['things'] = { 'infeed-1': { place: [-2.05, 0.5], what: 'blank', every: 8, ...LOW }, 'belt-1': { place: [-1, 0.5], length: 1.2, ...LOW }, 'belt-2': { place: [1.1, 0.5], length: 1, ...LOW }, 'outfeed-1': { place: [2.05, 0.5], ...LOW } };
const line: SiteFile = { name: 'By hand', things: { 'infeed-1': { place: [-3, 0], what: 'box', every: 5 }, 'belt-1': { place: [-1.55, 0], length: 2 }, 'outfeed-1': { place: [-0.1, 0] } } };
writeFileSync(path.join(dir, 'line.json'), JSON.stringify(line));
writeFileSync(path.join(dir, 'slow.json'), JSON.stringify({ stage: 'line.json', things: { 'infeed-1': { every: 10 } } }));
writeFileSync(path.join(dir, 'wrong.json'), JSON.stringify({ stage: 'line.json', things: { 'belt-1': { speed: 9 }, 'belt-2': {} } }));

describe('npm run stage', () => {
  it('runs a stage and tells how it went', async () => {
    const { code, out, err } = await stage('line.json', '--results', 'out.json');
    expect([code, err, out.split('\n').slice(0, 4)]).toEqual([0, '', ['By hand, 10 min', '', '720 parts an hour', '120 came in, 120 went out, 3 on the way; one takes 13 s']]);
    expect(read('out.json')).toMatchObject([{ name: 'By hand', minutes: 10, went: 120, robots: [], touches: [] }]);
  });

  it('runs several side by side, in the order they were asked for', async () => {
    const { code, out } = await stage('slow.json', 'line.json', '--minutes', '20');
    expect([code, out.split('\n').slice(0, 5)]).toEqual([0, ['20 min each', '', '         an hour  out  robot  moves  working', 'slow         360  120', 'By hand      720  240']]);
  });

  it('runs nothing while something is wrong, and says all that is', async () => {
    const { code, out, err } = await stage('wrong.json', 'line.json', 'lin.json');
    expect([code, out, err.trim().split('\n')]).toEqual([1, '', [
      'wrong.json: belt-1: speed goes from 0.05 to 1 m/s, not 9.', 'wrong.json: belt-2 needs a place, as in "place": [x, y] or [x, y, turn], in metres and degrees.', expect.stringMatching(/^lin\.json: There is no stage or file called “lin\.json”/),
    ]]);
  });

  it('writes a stage down, and tells the address that opens it', async () => {
    const [saved, linked] = await Promise.all([stage('slow.json', '--save', 'all.json'), stage('slow.json', '--link')]);
    expect([saved.code, saved.out]).toEqual([0, 'slow is in all.json now. Run it with: npm run stage -- all.json\n']);
    // A belt is 2 m long unless it is told otherwise.
    expect(read('all.json')).toEqual({ name: 'slow', things: { ...line.things, 'infeed-1': { ...line.things!['infeed-1'], every: 10 }, 'belt-1': { place: [-1.55, 0] } } });
    // What somebody has written is theirs.
    const again = await stage('line.json', '--save', 'all.json');
    expect([again.code, again.err, read('all.json').name]).toEqual([1, 'all.json is there already. Take another name, or delete it first.\n', 'slow']);
    const [, text] = linked.out.trim().split('http://localhost:5173/#stage=');
    expect((await unpacked(text))!.items.map((i) => [i.id, i.set.every])).toEqual([['infeed-1', 10], ['belt-1', undefined], ['outfeed-1', undefined]]);
  });

  it('shows how a product is written down, and makes a stage of it', async () => {
    const [all, one, saved, unknown] = await Promise.all([stage('--products'), stage('--products', 'car'), stage('--products', 'cabinet', '--save', 'own.json'), stage('--products', 'bus')]);
    expect([all.code, one.code, saved.code, unknown.code]).toEqual([0, 0, 0, 1]);
    expect(all.out).toMatch(/^product[^]+\ncar [^]+\ncabinet /);
    expect(JSON.parse(one.out)).toMatchObject({ stage: 'cars', products: { 'own-car': { like: 'car', size: [4, 1.8, 1.3] } }, builds: 'own-car' });
    expect(saved.out).toBe('Own cabinet plant is in own.json now. Run it with: npm run stage -- own.json\n');
    expect(Object.keys(read('own.json').products['own-cabinet'].parts)).toContain('door');
    expect(unknown.err).toBe(`There is no product called “bus”. There are ${listed(products().map((p) => p.id))}.\n`);
  });

  it('explains itself', async () => {
    const [help, none, kinds, unknown] = await Promise.all([stage('--help'), stage(), stage('--kinds', 'belt', 'mill'), stage('--kinds', 'belts')]);
    expect([help.code, none.code, kinds.code, unknown.code]).toEqual([0, 1, 0, 1]);
    expect(help.out).toMatch(/^Runs stages without a browser/);
    expect(none.err).toBe(help.out);
    expect(kinds.out).toMatch(/^belt: Belt\.[^]+\n\nmill: CNC mill\./);
    expect(unknown.err).toBe('There is no kind of thing called “belts”.\n');
  });

  it.skipIf(!pack)('tries other arms in the place of a robot, and writes down the stage with the best one', async () => {
    writeFileSync(path.join(dir, 'arm.json'), JSON.stringify({ name: 'By arm', things: blocks, robots: { main: { robot: 'armor-ur10e', tool: 'parallel', place: [0, -3], from: 'belt-1', to: 'belt-2' } } }));
    const { code, out, err } = await stage('arm.json', '--compare', 'm1013', 'irb-120', '--save', 'best.json', '--results', 'arms.json');
    expect([code, err]).toEqual([0, '']);
    expect(out).toMatch(/^By arm: from Belt to Belt 2, 10 min each\n\n +an hour[^\n]+\nDoosan Robotics M1013 +4\d\d [^]+\nOnly the Doosan Robotics M1013 can do it\.\nWith it: Everything keeps up\.[^]+\n1 can’t do it:\n {2}[^\n]+: ABB IRB 120\.\n\nBy arm is in best\.json now\. Run it with: npm run stage -- best\.json\n$/);
    const arms = read('arms.json'), { main } = read('best.json').robots;
    expect(arms.map((a: { arm: string }) => a.arm)).toEqual(['armor-abb-irb120', 'armor-doosan-m1013']);
    expect(main).toEqual({ robot: 'armor-doosan-m1013', tool: 'parallel', place: arms[1].place, from: 'belt-1', to: 'belt-2', stand: arms[1].stand });
    // Nobody waits for something that can't be kept.
    const again = await stage('arm.json', '--compare', '--save', 'best.json');
    expect([again.code, again.out, again.err]).toEqual([1, '', 'best.json is there already. Take another name, or delete it first.\n']);
  });

  it.skipIf(!pack)('finds better places for robots at a line, and writes down the stage with them', async () => {
    const { x: _, ...own } = lineOf('roof', { length: 8 }, both('armor-fanuc-r2000ic-165f', [0, 2.8], { stand: 0.6, tool: 'weld_gun' }));
    writeFileSync(path.join(dir, 'welds.json'), textOf({ ...fileOf({ ...own, name: 'Welds' }), products: { suv: { like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] } }, builds: 'suv' }));
    const { code, out, err } = await stage('welds.json', '--places', '--save', 'better.json');
    expect([code, err]).toEqual([0, '']);
    expect(out).toMatch(/^All of an SUV gets done on Station now\.[^\n]*\n\n +before +now\nStation +\d\d% +100%\n\nWelds is in better\.json now\./);
    const [was, is] = ['welds.json', 'better.json'].map((name) => read(name).robots.main);
    expect([is.robot, is.on, JSON.stringify(is.place) !== JSON.stringify(was.place)]).toEqual([was.robot, was.on, true]);
    // It is asked for once a file can be written, where a robot has something to do, and not beside a comparison.
    const no = await Promise.all([stage('welds.json', '--places', '--save', 'better.json'), stage('line.json', '--places'), stage('welds.json', '--places', '--compare')]);
    expect(no.map(({ code, err }) => [code, err.split('\n')[0]])).toEqual([[1, 'better.json is there already. Take another name, or delete it first.'], [1, 'No robot brings things or works at a line on this stage, so there are no better places to look for.'], [1, '--places and --compare don’t go together. Take --places with --save, and then compare with that file.']]);
  });

  it.skipIf(!pack)('puts robots that don’t get to everything where they do, and only those', async () => {
    const job = { robot: 'armor-ur10e', tool: 'parallel' }, over = { from: 'belt-1', to: 'belt-2' }, more = Object.fromEntries(Object.entries(blocks!).map(([id, thing]) => [id.replace(/\d/, (n) => `${Number(n) + 2}`), { ...thing, place: [thing!.place![0], 6.5] }]));
    writeFileSync(path.join(dir, 'far.json'), JSON.stringify({ name: 'Far', things: { ...blocks, ...more }, robots: { main: { ...job, ...over, place: [0, -3] }, r2: { ...job, from: 'belt-3', to: 'belt-4', place: [0, 6.2, 90], stand: 0.6 } } }));
    const { code, out, err } = await stage('far.json', '--places', '--save', 'near.json'), [was, is] = ['far.json', 'near.json'].map((name) => read(name).robots);
    expect([code, err, is.r2]).toEqual([0, '', was.r2]);
    expect(out).toMatch(/^Universal Robots UR10e gets to everything from its new place\.\n\n +place +stand\n[^\n]+\[[^\]]+\] [^\n]*\n\nFar is in near\.json now\./);
    expect(out).toContain(` ${JSON.stringify(is.main.place).replaceAll(',', ', ')} `);
    expect({ ...is.main, place: was.main.place, stand: undefined }).toEqual({ ...was.main, stand: undefined });
    // From there on nobody has to move, and before it the command says what helps.
    const [now, before] = await Promise.all([stage('near.json', '--places'), stage('far.json')]);
    expect(now.out).toMatch(/^Robots that bring things get to everything from where they stand\.\n\nFar, 10 min\n\n9\d\d parts an hour\n/);
    expect(before.out).toMatch(/ can’t reach Belt\.\n[^]*Run it with --places to look for better places for them\.\n$/);
  });

  it.skipIf(!pack)('runs one with a robot of the library', async () => {
    const { code, out } = await stage('packing');
    expect([code, out]).toEqual([0, expect.stringMatching(/^Packing line, 10 min\n\n3\d\d parts an hour\n[^]+\nKUKA KR 16-2 +5\d +3\d%[^]+\nThe robot touches nothing\.\n$/)]);
  });
});
