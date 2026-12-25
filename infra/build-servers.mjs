import { build } from 'esbuild';

/** Bundles each server into one file, so that it starts quickly and needs little memory. */
await build({
  entryPoints: {
    api: 'apps/api/src/server.ts',
    sync: 'apps/sync/src/server.ts',
    worker: 'apps/worker/src/server.ts',
    migrate: 'packages/db/src/migrate.ts',
  },
  outdir: 'dist/server',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  // Native code cannot be bundled.
  external: ['@node-rs/argon2'],
  // Some libraries still call `require`, which ES modules do not have.
  banner: {
    js: "import { createRequire as createRequireFn } from 'node:module'; const require = createRequireFn(import.meta.url);",
  },
});
