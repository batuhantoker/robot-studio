// npx vitest run --config scripts/feet/vitest.config.mjs  (needs public/robots, or ROBOTS=<another library's folder>; rewrites src/core/build/parts/feet.json, with ONLY=ur5e,so101 just those arms in it)
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
export default {
  root,
  resolve: { alias: { '@': `${root}src` } },
  optimizeDeps: { exclude: ['@mujoco/mujoco'] },
  test: { include: ['scripts/feet/*.test.ts'], environment: 'node', testTimeout: 600_000 },
};
