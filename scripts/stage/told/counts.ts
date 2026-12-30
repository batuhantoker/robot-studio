/** What was counted, for reading in a terminal. */
import type { Did } from '@/app/site/trial/counts';
import type { Result } from '@/app/site/trial/run';
import { listed } from '@/core/site/file/words';
import type { Called } from '@/core/site/products/words';
import { counted } from '@/core/site/products/words';
import { clock, duration, hourly } from '@/core/site/run/counts/duration';
import { DONE } from '@/core/site/surface/finishes';

/** Columns as wide as their widest cell. `sides` has a letter for each: `l` where its text begins at the left, `r` for numbers. */
export function table(rows: readonly (readonly string[])[], sides: string): string {
  const wide = [...sides].map((_, i) => Math.max(...rows.map((row) => row[i].length)));
  return rows.map((row) => row.map((cell, i) => (sides[i] === 'l' ? cell.padEnd(wide[i]) : cell.padStart(wide[i]))).join('  ').trimEnd()).join('\n');
}

export const percent = (share: number): string => `${Math.round(100 * share)}%`;

/** In lines of a hundred letters at the most: what the first one begins with, and what the others do. */
export function wrapped(text: string, first = '', others = ''): string[] {
  const lines = [first];
  let empty = true;
  for (const word of text.split(' ')) {
    if (!empty && lines.at(-1)!.length + word.length >= 100) [empty] = [true, lines.push(others)];
    lines.push(`${lines.pop()}${empty ? '' : ' '}${word}`);
    empty = false;
  }
  return lines;
}

/** What went wrong while it ran, each in a line, besides what the verdict begins with. */
export const troubles = ({ touches, problems, verdict }: Result): string[] => [
  ...touches.map((t) => `${t.robot} touches ${t.touches} with its ${t.part}, ${t.at < 1 ? 'from the start' : `first after ${clock(t.at)}`}.`),
  ...problems.map((p) => (/[.!?]$/.test(p) ? p : `${p}.`)).filter((p) => !verdict.startsWith(p)),
];

/** Each with the shares of its time, and with what it counts where that isn't what goes out. */
function shares(all: readonly Did[], unit: Called): string {
  const off = all.some((d) => d.off > 0.005), row = (d: Did) => [d.name, d.parts && d.unit.many !== unit.many ? counted(d.parts, d.unit) : String(d.parts), percent(d.works), percent(d.waits), percent(d.blocked), ...(off ? [percent(d.off)] : [])];
  return table([['', unit.many, 'working', 'waiting', 'held up', ...(off ? ['off'] : [])], ...all.map(row)], off ? 'lrrrrr' : 'lrrrr');
}

/** What came of the last part that was worked on at each place for that. */
const lastTold = (all: readonly Did[]): string[] =>
  all.flatMap(({ name, last }) => (last ? [`${name}: the last part was ${listed(last.past.map((d) => `${percent(d.share)} ${DONE[d.does][1]}`))}, in ${duration(last.took)}.`] : []));

/** All about one stage. */
export function told(r: Result): string {
  const { robots, people, things, turned } = r, all = [...robots, ...people, ...things], wrong = troubles(r), last = lastTold(things);
  const parts = [`${r.came} came in`, `${r.went} went out`, ...(turned ? [`${turned} turned down`] : []), `${r.onTheWay} on the way`].join(', ');
  return [
    `${r.name}, ${r.minutes} min`, '',
    `${hourly(r.rate)} ${r.unit.many} an hour`,
    `${parts}${r.takes === null ? '' : `; one takes ${duration(r.takes)}`}`,
    r.verdict, '',
    ...(all.length ? [shares(all, r.unit), ''] : []),
    ...(last.length ? [...last, ''] : []),
    ...(wrong.length ? wrong : robots.length && !r.problems.length ? [`${robots.length > 1 ? 'The robots touch' : 'The robot touches'} nothing.`] : []),
    ...(r.eases || r.seeks.length ? ['Run it with --places to look for better places for them.'] : []),
  ].join('\n').trimEnd();
}

/** Several, side by side. */
export function compared(all: readonly Result[]): string {
  const rows = all.flatMap((r) => (r.robots.length ? r.robots : [null]).map((d, i) =>
    [...(i ? ['', '', ''] : [r.name, hourly(r.rate), String(r.went)]), ...(d ? [d.name, String(d.parts), percent(d.works)] : ['', '', ''])]));
  const wrong = all.flatMap((r) => troubles(r).map((t) => `${r.name}: ${t}`));
  return [
    `${[...new Set(all.map((r) => r.minutes))].join(', ')} min each`, '',
    table([['', 'an hour', 'out', 'robot', 'moves', 'working'], ...rows], 'lrrlrr'), '',
    ...all.map((r) => `${r.name}: ${r.verdict}`), ...(wrong.length ? ['', ...wrong] : []),
  ].join('\n');
}
