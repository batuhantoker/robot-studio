/** What the command takes. */
import { parseArgs } from 'node:util';
import { STAGES } from './source';
import { Wrong } from './wrong';

export const USAGE = `Runs stages without a browser and counts what gets done.

  npm run stage -- <stage> [<stage> …]

A stage is one of these: ${STAGES.join(', ')};
a file, or a link from the studio in quotes. Several run side by side.

  --minutes <n>    how long each one runs, 10 or more
  --results <file> also writes everything that was counted into a file

  --save <file>    writes the stage down as a file that you can change, and runs nothing
  --link           tells the address that opens the stage in your local studio, and runs nothing

  --kinds [kind]   what can stand on a stage, and its settings
  --robots [name]  the arms that can work on one
`;

export interface Asked {
  /** Stages; with `kinds` or `robots` what to look for. */
  words: string[];
  minutes?: number;
  results?: string;
  save?: string;
  link: boolean;
  kinds: boolean;
  robots: boolean;
  help: boolean;
}

const text = { type: 'string' } as const, given = { type: 'boolean', default: false } as const;
const OPTIONS = { minutes: text, results: text, save: text, link: given, kinds: given, robots: given, help: { ...given, short: 'h' } } as const;

const not = (why: string) => new Wrong([why, '', USAGE]);

function parsed(args: string[]) {
  try {
    return parseArgs({ args, allowPositionals: true, options: OPTIONS });
  } catch (e) {
    throw not(`${(e as Error).message.split('. ')[0].replace(/\.$/, '')}.`);
  }
}

export function readArgs(args: string[]): Asked {
  const { values, positionals: words } = parsed(args), minutes = values.minutes === undefined ? undefined : Number(values.minutes);
  if (Number.isNaN(minutes)) throw not(`--minutes takes a number, not “${values.minutes}”.`);
  if ((values.save || values.link) && words.length !== 1) throw not(`${values.save ? '--save' : '--link'} takes one stage.`);
  return { ...values, words, minutes };
}
