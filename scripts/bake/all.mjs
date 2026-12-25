// Bakes the castings of all presets into a folder, in a few processes at once.
import { fork } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const WORKER = fileURLToPath(new URL('./worker.mjs', import.meta.url));

/** `onEach` hears of every preset as soon as its file is there. */
export async function bakeAll(out, onEach = () => {}) {
  fs.mkdirSync(out, { recursive: true });
  let queue = null;
  const done = [];
  const workers = Array.from({ length: Math.min(4, os.availableParallelism()) }, () => new Promise((resolve, reject) => {
    const worker = fork(WORKER, [out], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    worker.on('message', (said) => {
      queue ??= [...said.all];
      if (said.id) {
        done.push(said);
        onEach(said);
      }
      const next = queue.shift();
      if (next) worker.send(next);
      else worker.disconnect();
    });
    worker.on('error', reject);
    worker.on('exit', (code) => (code ? reject(new Error(`a worker stopped with ${code}`)) : resolve()));
  }));
  await Promise.all(workers);
  return done;
}
