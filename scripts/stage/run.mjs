#!/usr/bin/env node
// Runs stages without a browser, by the app's own code. What it takes is in asked/args.ts, and: npm run stage -- --help
import { fileURLToPath } from 'node:url';
import { loadEnv, runnerImport } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { module } = await runnerImport(`${root}scripts/stage/main.ts`, { configFile: false, root, logLevel: 'error', resolve: { alias: { '@': `${root}src` } } });
process.exitCode = await module.main(process.argv.slice(2), { root, pack: loadEnv('production', root).VITE_ROBOTS_BASE });
