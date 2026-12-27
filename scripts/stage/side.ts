/** Several stages at once, each in a process of its own: what robots take of the memory is only given back with it. */
import { fork } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import type { Result } from '@/app/site/trial/run';
import type { Stage } from './source';

/** Tells the command that it is one of these. */
export const SIDE = '--side';

/** A heavy robot takes up to so much while it loads (bytes), and what is left of the computer is for its user. */
const EACH = 3e9;
const room = (): number => Math.max(1, Math.min(Math.floor(os.availableParallelism() / 2), Math.floor(os.totalmem() / EACH)));

function one(run: string, job: Stage): Promise<Result> {
  return new Promise((done, fail) => {
    const child = fork(run, [SIDE]);
    let result: Result | null = null, why = '';
    child.once('message', (said: { result?: Result; why?: string }) => ([result, why] = [said.result ?? null, said.why ?? '']));
    child.once('error', fail);
    child.once('exit', (code) => (result ? done(result) : fail(new Error(why || `It stopped with code ${code}.`))));
    child.send(job);
  });
}

/** In the order of the jobs; an error stands for one that failed. */
export async function sideBySide(root: string, jobs: readonly Stage[], many = room()): Promise<(Result | Error)[]> {
  const run = path.join(root, 'scripts', 'stage', 'run.mjs'), all: (Result | Error)[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(many, jobs.length) }, async () => {
    for (let i = next++; i < jobs.length; i = next++) all[i] = await one(run, jobs[i]).catch((e: Error) => e);
  }));
  return all;
}

/** In such a process: runs the stage it is sent, and says how it went. */
export async function besides(runs: (job: Stage) => Promise<Result>): Promise<number> {
  const job = await new Promise<Stage>((sent) => process.once('message', (m) => sent(m as Stage)));
  const said = await runs(job).then((result) => ({ result }), (e: Error) => ({ why: e.message }));
  await new Promise((done) => process.send!(said, done));
  process.disconnect?.();
  return 0;
}
