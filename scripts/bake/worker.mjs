// One of the processes that bake: it says which presets there are, then bakes those it is sent, into the folder it was started with.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), out = process.argv[2];
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { bakePreset, toBake } = await server.ssrLoadModule('/src/app/library/presets/bake.ts');

process.on('message', (id) => {
  const start = Date.now(), { key, data } = bakePreset(id), file = path.join(out, `${key}.bin`);
  // Level and header fixed, so the same mesh is the same bytes on any machine.
  const packed = gzipSync(data, { level: 9 });
  // Under its name only once it is whole: it may be asked for at any time.
  fs.writeFileSync(`${file}.part`, packed);
  fs.renameSync(`${file}.part`, file);
  process.send({ id, ms: Date.now() - start, bytes: packed.length });
});
process.on('disconnect', () => process.exit(0));
process.send({ all: toBake() });
