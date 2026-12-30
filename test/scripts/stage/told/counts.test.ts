/** What the command prints: numbers under each other, the cause first, and nothing twice. */
import { describe, expect, it } from 'vitest';
import type { Did } from '@/app/site/trial/counts';
import type { Result } from '@/app/site/trial/run';
import { PART } from '@/core/site/products/words';
import { USAGE, readArgs } from '../../../../scripts/stage/asked/args';
import { compared, table, told } from '../../../../scripts/stage/told/counts';
import { armsTold, kindsTold } from '../../../../scripts/stage/told/lists';

const CARS = { one: 'car', many: 'cars' }, PIECES = { one: 'piece', many: 'pieces' };
const did = (name: string, parts: number, works: number, more: Partial<Did> = {}): Did => ({ id: name, name, parts, unit: PART, works, waits: 1 - works, blocked: 0, off: 0, says: '', ...more });
const result = (more: Partial<Result> = {}): Result => ({
  name: 'Line', minutes: 10, unit: PART, rate: 119.6, came: 21, went: 20, turned: 0, onTheWay: 3, takes: 75, verdict: 'Mill sets the pace: 30 s a part.',
  robots: [did('UR10e', 40, 0.424)], people: [did('Operator', 7, 0.5)], things: [did('Mill', 20, 1)], touches: [], problems: [], eases: false, seeks: [], ...more,
});

describe('one stage', () => {
  it('is told from the pace down to every thing', () => {
    expect(told(result()).split('\n')).toEqual([
      'Line, 10 min', '', '120 parts an hour', '21 came in, 20 went out, 3 on the way; one takes 75 s', 'Mill sets the pace: 30 s a part.', '',
      '          parts  working  waiting  held up',
      'UR10e        40      42%      58%       0%',
      'Operator      7      50%      50%       0%',
      'Mill         20     100%       0%       0%', '',
      'The robot touches nothing.',
    ]);
  });

  it('counts cars where those go out, and says of the rest what that is', () => {
    const lines = told(result({ unit: CARS, robots: [did('IRB 6640', 6, 0.5, { unit: CARS })], people: [did('Passer-by', 0, 1)], things: [did('Left panels', 20, 0.2, { unit: PIECES })] })).split('\n');
    expect(lines[2]).toBe('120 cars an hour');
    expect(lines.slice(6, 10).map((l) => l.slice(0, 22).trimEnd())).toEqual(['                  cars', 'IRB 6640             6', 'Passer-by            0', 'Left panels  20 pieces']);
  });

  it('tells what came of the last part where one is worked on all over', () => {
    const last = { past: [{ does: 'sand', took: 200, share: 0.991 }, { does: 'paint', took: 60, share: 0.45 }], took: 290 } as const, lines = told(result({ rate: 6.51, things: [did('Part holder', 3, 0.9, { last: { ...last, past: [...last.past] } })] })).split('\n');
    expect([lines[2], ...lines.slice(-3)]).toEqual(['6.5 parts an hour', 'Part holder: the last part was 99% sanded and 45% painted, in 4:50 min.', '', 'The robot touches nothing.']);
  });

  it('says what went wrong, but not what the verdict has said', () => {
    const verdict = 'UR10e can’t reach Mill.', text = told(result({ verdict, turned: 2, takes: null, touches: [{ robot: 'UR10e', part: 'forearm', touches: 'Fence', at: 75 }, { robot: 'UR10e', part: 'base', touches: 'Rack', at: 1 / 64 }], problems: [verdict, 'Operator waits'], things: [did('Press', 0, 0, { off: 1, waits: 0 })] }));
    expect(text).toContain('21 came in, 20 went out, 2 turned down, 3 on the way\n');
    expect(text).toMatch(/held up +off\n/);
    expect(text.split('\n').slice(-3)).toEqual(['UR10e touches Fence with its forearm, first after 1:15 min.', 'UR10e touches Rack with its base, from the start.', 'Operator waits.']);
    expect(told(result({ verdict, problems: [verdict] })).endsWith('0%')).toBe(true);
    expect(told(result({ robots: [], people: [], things: [] })).endsWith('a part.')).toBe(true);
  });

  it('says what robots at a line leave out, what that comes down to first, and what helps', () => {
    const [weld, doors] = ['Only 83% of a car on Welding gets welded.', 'Only 2 of 3 pieces get onto a car on Doors.'], text = told(result({ verdict: `${weld} Another place or a larger arm may get to more.`, problems: [weld, doors], eases: true }));
    expect(text.split('\n').slice(-2)).toEqual([doors, 'Run it with --places to look for better places for them.']);
    expect(told(result({ seeks: ['main'] })).split('\n').slice(-2)).toEqual(['The robot touches nothing.', 'Run it with --places to look for better places for them.']);
  });
});

it('several stages stand side by side, each robot in a line', () => {
  expect(compared([result(), result({ name: 'Two arms', robots: [did('UR10e', 9, 0.1), did('KR 16', 11, 0.2)], problems: ['KR 16 waits'] }), result({ name: 'By hand', robots: [] })]).split('\n')).toEqual([
    '10 min each', '',
    '          an hour  out  robot  moves  working',
    'Line          120   20  UR10e     40      42%',
    'Two arms      120   20  UR10e      9      10%',
    '                        KR 16     11      20%',
    'By hand       120   20', '',
    'Line: Mill sets the pace: 30 s a part.', 'Two arms: Mill sets the pace: 30 s a part.', 'By hand: Mill sets the pace: 30 s a part.', '', 'Two arms: KR 16 waits.',
  ]);
});

it('columns are as wide as their widest cell', () => {
  expect(table([['a', '1'], ['long', '100']], 'lr')).toBe('a       1\nlong  100');
});

it('lists what a stage can be written with', () => {
  expect(kindsTold([])).toMatch(/Conveyors\n  belt +Belt +length width height speed hold\n/);
  expect(kindsTold(['belt']).split('\n').slice(0, 2)).toEqual(['belt: Belt. Carries parts straight on.', expect.stringMatching(/^ {2}length +goes from 0\.5 to 12 m +\(2\) +Length$/)]);
  expect(armsTold([{ id: 'ur5e', title: 'UR5e', payload: 5, reach: 0.974 }, { id: 'x', title: 'X', payload: null, reach: 1 }])).toBe('robot        lifts  reaches\nur5e   UR5e   5 kg   0.97 m\nx      X             1.00 m');
});

it('takes stages and options in any order, and says which it doesn’t know', () => {
  expect(readArgs(['--minutes', '60', 'packing', '--results', 'out.json', 'my.json'])).toMatchObject({ words: ['packing', 'my.json'], minutes: 60, results: 'out.json', link: false, help: false });
  expect(readArgs(['-h'])).toMatchObject({ words: [], minutes: undefined, help: true });
  const why = (...args: string[]) => { try { return readArgs(args); } catch (e) { return (e as Error).message; } };
  expect(why('packing', '--minuts', '5')).toBe(`Unknown option '--minuts'.\n\n${USAGE}`);
  expect(why('packing', '--minutes', 'ten')).toBe(`--minutes takes a number, not “ten”.\n\n${USAGE}`);
  expect([why('a', 'b', '--save', 'c.json'), why('--link')]).toEqual([`--save takes one stage.\n\n${USAGE}`, `--link takes one stage.\n\n${USAGE}`]);
});
