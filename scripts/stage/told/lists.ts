/** What there is to write a stage with: the kinds of things with their settings, and the arms. */
import type { Arm } from '@/app/site/compare/arms';
import { allowed } from '@/core/site/file/read';
import type { Field, Kind } from '@/core/site/kind';
import { GROUPS, kindOf } from '@/core/site/kinds';
import { PLACE } from '@/core/site/robots/fields';
import { table } from './counts';

/** "goes from 0.5 to 12 m", and how it comes. */
function field(name: string, f: Field): string[] {
  const its = f.type === 'item' ? 'names a thing' : allowed(f, {}, f.type === 'choice' && f.goods ? ['one of its own goods'] : []), start = f.type === 'item' ? '' : String(f.start);
  return [`  ${name}`, its, start && `(${start})`, `${f.label}${f.hint ? `: ${f.hint}` : ''}`];
}

const settings = ({ fields }: Pick<Kind, 'fields'>): string => table(Object.entries(fields).map(([name, f]) => field(name, f as Field)), 'llll');

/** One line for each kind; those that are asked for with all of their settings. */
export function kindsTold(asked: readonly string[]): string {
  if (asked.length) return asked.map((id) => { const kind = kindOf(id)!; return `${id}: ${kind.label}. ${kind.hint}${/[.!?]$/.test(kind.hint) ? '' : '.'}\n${settings(kind)}`; }).join('\n\n');
  const all = GROUPS.map((g) => `${g.label}\n${table(g.kinds.map((k) => [`  ${k.id}`, k.label, Object.keys(k.fields).join(' ')]), 'lll')}`);
  return `${all.join('\n\n')}\n\nA robot\n${settings(PLACE)}\n\nWhat a setting can be: npm run stage -- --kinds belt`;
}

export const armsTold = (arms: readonly Arm[]): string =>
  table([['robot', '', 'lifts', 'reaches'], ...arms.map((a) => [a.id, a.title, a.payload === null ? '' : `${a.payload} kg`, `${a.reach.toFixed(2)} m`])], 'llrr');
