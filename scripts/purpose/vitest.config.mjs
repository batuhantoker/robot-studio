// npx vitest run --config scripts/purpose/vitest.config.mjs  (needs public/robots, or ROBOTS=<another library's folder>; writes .cache/purpose.md)
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

export default {
  root,
  resolve: { alias: { '@': `${root}src` } },
  test: { include: ['scripts/purpose/*.test.ts'], environment: 'node', testTimeout: 600_000 },
};
