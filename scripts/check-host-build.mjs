#!/usr/bin/env node
/**
 * Verify that one plugin's TypeScript-emitted Host files match its build.
 *
 * Run from a plugin directory, as its `check:build` script does:
 *
 *   node ../../scripts/check-host-build.mjs
 *
 * The configured outDir is not written. A fresh compilation goes to a temporary
 * directory and each emitted file is compared with the committed runtime file.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';

const root = process.cwd();
const config = JSON.parse(readFileSync(join(root, 'tsconfig.host.json'), 'utf8'));
const configuredOutDir = config.compilerOptions?.outDir;
if (typeof configuredOutDir !== 'string' || configuredOutDir === '') {
  console.error('check-host-build: tsconfig.host.json must set compilerOptions.outDir');
  process.exit(1);
}
const outDir = resolve(root, configuredOutDir);
const require = createRequire(import.meta.url);
const tsc = join(dirname(require.resolve('typescript/package.json')), 'bin', 'tsc');
const temporary = mkdtempSync(join(tmpdir(), 'dsh-plugin-host-build-'));

/** Every file below `dir`, relative to it. */
function listFiles(dir, base = dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(full, base));
    else if (entry.isFile()) files.push(relative(base, full).split(sep).join('/'));
  }
  return files;
}

try {
  try {
    execFileSync(process.execPath, [tsc, '-p', join(root, 'tsconfig.host.json'), '--outDir', temporary], {
      cwd: root,
      stdio: 'pipe',
    });
  } catch (cause) {
    process.stdout.write(cause.stdout ?? '');
    process.stderr.write(cause.stderr ?? `${cause.message}\n`);
    process.exitCode = 1;
  }

  if (process.exitCode !== 1) {
    const stale = [];
    for (const file of listFiles(temporary)) {
      let current;
      try {
        current = readFileSync(join(outDir, file));
      } catch {
        current = undefined;
      }
      if (current === undefined || !current.equals(readFileSync(join(temporary, file)))) stale.push(file);
    }

    if (stale.length > 0) {
      for (const file of stale) {
        console.error(`${configuredOutDir}/${file} is missing or out of date; run "pnpm run build" to refresh it`);
      }
      process.exitCode = 1;
    } else {
      console.log(`${configuredOutDir} is up to date`);
    }
  }
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
