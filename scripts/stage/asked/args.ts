/** What the command takes. */
import { parseArgs } from 'node:util';
import { Wrong } from '../wrong';
import { STAGES } from './source';

export const USAGE = `Runs stages without a browser and counts what gets done.

  npm run stage -- <stage> [<stage> …]
  npm run stage -- <stage> --compare [<robot> …]

A stage is one of these: ${STAGES.join(', ')};
a file, or a link from the studio in quotes. Several run side by side.

  --minutes <n>    how long each one runs, 10 or more
  --results <file> also writes everything that was counted into a file

  --places         first puts robots that can’t get to everything where they can, and those at a line
                   where they get to the most of what is built there, which may take a longer place
                   or a second stop

  --compare        which arm does the job of the stage’s robot best, and what each one costs:
                   tries those that are named, or all there are, each at its best place
  --for <robot>    whose job it is about, where several robots have one

  --save <file>    writes the stage down as a file that you can change, and runs nothing;
                   with --places or --compare it has what was found
  --link           tells the address that opens the stage in your local studio, and runs nothing

  --kinds [kind]   what can stand on a stage, and its settings
  --robots [name]  the arms that can work on one
  --products [one] what lines can build, and how one is written down to start your own from;
                   with --save it is a stage that builds that
  --goods          what lies on conveyors, shelves and pallets, and how one of your own is written down
`;

export interface Asked {
  /** Stages; with `compare` one of them and the robots to try, with `kinds`, `robots` or `products` what to look for. */
  words: string[];
  minutes?: number;
  results?: string;
  save?: string;
  places: boolean;
  compare: boolean;
  for?: string;
  link: boolean;
  kinds: boolean;
  robots: boolean;
  products: boolean;
  goods: boolean;
  help: boolean;
}

const text = { type: 'string' } as const, given = { type: 'boolean', default: false } as const;
const OPTIONS = { minutes: text, results: text, save: text, places: given, compare: given, for: text, link: given, kinds: given, robots: given, products: given, goods: given, help: { ...given, short: 'h' } } as const;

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
  if (values.for && !values.compare) throw not('--for goes with --compare.');
  if (values.link && values.compare) throw not('--link and --compare don’t go together. Take --save, and then the link of that file.');
  if (values.places && values.compare) throw not('--places and --compare don’t go together. Take --places with --save, and then compare with that file.');
  if (values.places && words.length !== 1) throw not('--places takes one stage.');
  if ((values.save || values.link) && !values.compare && words.length !== 1) throw not(`${values.save ? '--save' : '--link'} takes one ${values.products ? 'product' : 'stage'}.`);
  return { ...values, words, minutes };
}
