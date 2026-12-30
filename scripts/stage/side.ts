/** Several stages or robots at once, each in a process of its own: what robots take of the memory is only given back with it. */
import { fork } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import type { Gives } from '@/app/site/compare/freed';
import type { Attempt, Tried } from '@/app/site/compare/tried';
import type { Result } from '@/app/site/trial/run';
import type { Stuck } from '@/app/site/trial/spots';
import type { Found } from '@/core/site/robots/spot/line/station';
import type { Site } from '@/core/site/types';
import type { Stage } from './asked/source';

/** All who work at a place of a line, for whom better places are looked for. */
export interface AtLine {
  site: Site;
  on: string;
}

/** What such a process works out, and what comes of it. */
export type Job = Stage | Attempt | AtLine | Stuck;
type Of<J extends Job> = J extends Attempt ? Tried : J extends AtLine ? Found | null : J extends Stuck ? Gives : Result;
export type Runs = (job: Job) => Promise<Of<Job>>;

/** Tells the command that it is one of these. */
export const SIDE = '--side';

/** A heavy robot takes up to so much while it loads (bytes), and what is left of the computer is for its user. */
const EACH = 3e9;
const room = (): number => Math.max(1, Math.min(Math.floor(os.availableParallelism() / 2), Math.floor(os.totalmem() / EACH)));

function one<J extends Job>(run: string, job: J): Promise<Of<J>> {
  return new Promise((done, fail) => {
    const child = fork(run, [SIDE], { serialization: 'advanced' });
    let said: { result: Of<J> } | { why: string } | null = null;
    child.once('message', (m) => (said = m as typeof said));
    child.once('error', fail);
    child.once('exit', (code) => (said && 'result' in said ? done(said.result) : fail(new Error(said?.why || `It stopped with code ${code}.`))));
    child.send(job);
  });
}

/** In the order of the jobs; an error stands for one that failed. `told` hears how many are done. */
export async function sideBySide<J extends Job>(root: string, jobs: readonly J[], told?: (done: number) => void, many = room()): Promise<(Of<J> | Error)[]> {
  const run = path.join(root, 'scripts', 'stage', 'run.mjs'), all: (Of<J> | Error)[] = [];
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(many, jobs.length) }, async () => {
    for (let i = next++; i < jobs.length; i = next++) {
      all[i] = await one(run, jobs[i]).catch((e: Error) => e);
      told?.(++done);
    }
  }));
  return all;
}

/** In such a process: does the job it is sent, and says how it went. */
export async function besides(runs: Runs): Promise<number> {
  const job = await new Promise<Job>((sent) => process.once('message', (m) => sent(m as Job)));
  const said = await runs(job).then((result) => ({ result }), (e: Error) => ({ why: e.message }));
  await new Promise((done) => process.send!(said, done));
  process.disconnect?.();
  return 0;
}
