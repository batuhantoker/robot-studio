// While developing: serves the baked castings of the presets as the site does, from .cache/bake, which it fills in the background.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bakeAll } from './all.mjs';
import { castingsVersion } from './version.mjs';

const KEPT = fileURLToPath(new URL('../../.cache/bake', import.meta.url));

async function fill(version, log) {
  const out = path.join(KEPT, version), whole = path.join(out, 'whole');
  if (fs.existsSync(whole)) return;
  const start = Date.now();
  log.info('  Preparing the ready-made robots in the background: until then they take longer to open.');
  const files = await bakeAll(out);
  // The castings changed in the meantime: nobody can tell which of them these are.
  if (castingsVersion() !== version) return fs.rmSync(out, { recursive: true, force: true });
  fs.writeFileSync(whole, '');
  for (const old of fs.readdirSync(KEPT)) if (old !== version) fs.rmSync(path.join(KEPT, old), { recursive: true, force: true });
  log.info(`  ${files.length} ready-made robots prepared in ${((Date.now() - start) / 1000).toFixed(0)} s.`);
}

/** The file a page asks for. Its code is as new as the castings, so it gets the newest, though it names those the server began with. */
export function bakedAt(url = '', kept = KEPT, version = castingsVersion()) {
  const [, file] = /^\/[0-9a-f]+\/([0-9a-z]+\.bin)(?:\?|$)/.exec(url) ?? [];
  return file ? path.join(kept, version, file) : null;
}

export const serveBakes = () => ({
  name: 'serve-bakes',
  apply: 'serve',
  configureServer({ config, middlewares }) {
    // Tests and the bake itself have servers of their own.
    if (config.server.middlewareMode || process.env.VITEST) return;
    let filling = null;
    const prepare = () => {
      filling ??= fill(castingsVersion(), config.logger)
        .catch((e) => config.logger.warn(`  The ready-made robots could not be prepared, and take longer to open. ${e?.message ?? e}`))
        .finally(() => (filling = null));
    };
    prepare();
    middlewares.use('/bake', (req, res) => {
      const at = bakedAt(req.url);
      if (!at || !fs.existsSync(at)) {
        // Someone who works on the castings sees what they changed, not what was baked before; the next time it is ready-made again.
        if (at) prepare();
        return void res.writeHead(404).end();
      }
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(at).pipe(res);
    });
  },
});
