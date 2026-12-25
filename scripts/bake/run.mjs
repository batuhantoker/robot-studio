#!/usr/bin/env node
// Bakes preset castings into dist/bake after `vite build`. Only speeds up opening a robot: if this fails the app ships and meshes live.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bakeAll } from './all.mjs';
import { castingsVersion } from './version.mjs';

const DIST = fileURLToPath(new URL('../../dist', import.meta.url)), version = castingsVersion(), start = Date.now();

try {
  const files = await bakeAll(path.join(DIST, 'bake', version), ({ id, ms }) => console.log(`bake: ${id} ${(ms / 1000).toFixed(1)} s`));
  const bytes = files.reduce((n, f) => n + f.bytes, 0);
  console.log(`bake: ${files.length} presets, ${(bytes / 1e6).toFixed(1)} MB, ${((Date.now() - start) / 1000).toFixed(0)} s, in dist/bake/${version}`);
} catch (e) {
  fs.rmSync(path.join(DIST, 'bake'), { recursive: true, force: true });
  console.warn(`bake: FAILED, shipping without baked meshes; robots will mesh live. ${e?.stack ?? e}`);
}
process.exit(0);
