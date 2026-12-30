/** Runs a stage without showing it, and counts what gets done as the app does. */
import { problems } from '../../../core/site/check/all';
import { left } from '../../../core/site/check/left';
import { type Problem, type Words, about } from '../../../core/site/check/problem';
import { stuck } from '../../../core/site/check/stuck';
import { Worker } from '../../../core/site/robots/work/worker';
import { lastOn } from '../../../core/site/run/counts/covered';
import { type Word, verdict } from '../../../core/site/run/counts/verdict';
import type { Site } from '../../../core/site/types';
import { type Counted, Counts, STRETCH } from './counts';
import { type Shelf, opened } from './open';
import { type Touch, Touches } from './touches';

/** About a frame of the app (s), a binary fraction so that times add up exactly, and how many of them lie between two looks at what touches. */
const FRAME = 1 / 64, LOOK = 3;
/** Nobody waits longer than this for a part to be done (min). */
const LONGEST = 60;

export interface Result extends Counted {
  name: string;
  minutes: number;
  /** What sets the pace, or what is missing. */
  verdict: string;
  touches: Touch[];
  problems: string[];
  /** Whether robots at a line leave something out that they may get to from other places. */
  eases: boolean;
  /** Of the robots that bring things those that don't get to all of them from where they stand, by their keys. */
  seeks: string[];
}

export interface Run {
  /** Ten or more. */
  minutes: number;
  /** It begins with a new part on this, and goes on until that is done. */
  until?: string;
  /** Another one gives the stage other luck. */
  seed?: number;
  /** It is about these robots: those that never meet one of them are only stood in for, and what they touch isn't looked at. */
  only?: readonly string[];
}

export async function trial(site: Site, shelf: Shelf | null, { minutes: least, until, seed, only }: Run): Promise<Result> {
  const { plant, crew, names, dispose } = await opened(site, shelf, { seed, only, ...(until && { behind: 0 }) }), counts = new Counts(plant, names), touches = new Touches(plant, crew), { nameOf } = counts, began = plant.time;
  let minutes = 0;
  while (minutes < least || (until && !lastOn(plant, until) && minutes < LONGEST)) {
    const now = Math.min(minutes < least ? least - minutes : STRETCH, STRETCH);
    for (let i = 0; i < (60 * now) / FRAME; i++) {
      plant.advance(FRAME);
      if (i % LOOK === 0) touches.look();
    }
    counts.add(now);
    minutes += now;
  }
  touches.dispose();
  dispose();
  // What stops a robot soon stops everyone before it, so that is what it comes down to.
  const short = left(plant), all = [...problems(plant.layout, new Map()), ...stuck(plant), ...short], isRobot = (p: Problem) => names.has(about(p)[0]), cause = all.find(isRobot);
  const said = (words: Words | readonly Word[]) => words.map((w) => (typeof w === 'string' ? w : 'name' in w ? w.name : nameOf('id' in w ? w.id : w.thing))).join('');
  return {
    name: site.name, minutes, ...counts.end(), verdict: said(cause?.words ?? verdict(plant).words),
    touches: touches.all.map((t) => ({ ...t, robot: nameOf(t.robot), touches: nameOf(t.touches), at: t.at - began })),
    problems: [...all.filter(isRobot), ...all.filter((p) => !isRobot(p))].map((p) => said(p.words)), eases: short.length > 0, seeks: all.flatMap(({ seeks }) => (seeks && plant.team.worker(seeks) instanceof Worker ? [seeks] : [])),
  };
}
