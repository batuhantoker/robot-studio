// npx vitest run --config scripts/decks/vitest.config.mjs  (needs public/robots, or ROBOTS=<another library's folder>; rewrites src/core/build/parts/decks.json)
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

export default {
  root,
  resolve: { alias: { '@': `${root}src` } },
  optimizeDeps: { exclude: ['@mujoco/mujoco'] },
  test: { include: ['scripts/decks/*.test.ts'], environment: 'node', testTimeout: 600_000 },
};
