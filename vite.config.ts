import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
// @ts-expect-error The build scripts are plain JavaScript.
import { serveBakes } from './scripts/bake/serve.mjs';
// @ts-expect-error The build scripts are plain JavaScript.
import { castingsVersion } from './scripts/bake/version.mjs';

/** The list of robots lies with another host: the page asks for it while its script is still on the way. */
function asksForRobots(): Plugin {
  let href = '';
  return {
    name: 'asks-for-robots',
    apply: 'build',
    configResolved({ env }) {
      if (env.VITE_ROBOTS_BASE) href = `${env.VITE_ROBOTS_BASE}index.json`;
    },
    transformIndexHtml: () => (href ? [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: '', href }, injectTo: 'head' }] : []),
  };
}

export default defineConfig({
  define: { __CASTINGS__: JSON.stringify(castingsVersion()) },
  plugins: [serveBakes(), asksForRobots()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  optimizeDeps: { exclude: ['@mujoco/mujoco'] },
  // Robots load piece by piece in a worker as well.
  worker: { format: 'es' },
  build: {
    // public/ only holds locally fetched third-party robots; never ship them.
    copyPublicDir: false,
    chunkSizeWarningLimit: 1600,
  },
  test: { include: ['test/**/*.test.ts'], testTimeout: 60_000, hookTimeout: 60_000 },
});
