import esbuild from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';

const outDir = path.resolve('dist-electron');

await fs.rm(outDir, { recursive: true, force: true });
await fs.mkdir(outDir, { recursive: true });

const sharedOptions = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron', 'better-sqlite3'],
  sourcemap: true,
  logLevel: 'info',
};

await Promise.all([
  esbuild.build({
    ...sharedOptions,
    entryPoints: [path.resolve('electron/main.ts')],
    outfile: path.join(outDir, 'main.cjs'),
  }),
  esbuild.build({
    ...sharedOptions,
    entryPoints: [path.resolve('electron/preload.ts')],
    outfile: path.join(outDir, 'preload.cjs'),
  }),
]);
