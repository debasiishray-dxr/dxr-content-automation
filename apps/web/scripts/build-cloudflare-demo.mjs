import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import * as path from 'node:path';

/**
 * Builds the isolated static Demo Preview for Cloudflare Pages (apps/web/out).
 *
 * Temporarily moves server-only App Router paths out of src/app during the export:
 * - src/app/api (NestJS streaming proxy route handler)
 * - src/app/(dashboard)/drafts/[id] (dynamic UUID route; demo uses /drafts/edit?id=...)
 *
 * Both directories are ALWAYS restored in the finally block so production code is never deleted.
 */
const webRoot = path.resolve(import.meta.dirname, '..');
const backupRoot = path.join(webRoot, '.static-export-backup');

const tempMoves = [
  {
    src: path.join(webRoot, 'src', 'app', 'api'),
    dst: path.join(backupRoot, 'api'),
  },
  {
    src: path.join(webRoot, 'src', 'app', '(dashboard)', 'drafts', '[id]'),
    dst: path.join(backupRoot, 'drafts-id'),
  },
];

rmSync(backupRoot, { recursive: true, force: true });
mkdirSync(backupRoot, { recursive: true });

const moved = [];
let exitCode = 1;

try {
  for (const item of tempMoves) {
    if (existsSync(item.src)) {
      renameSync(item.src, item.dst);
      moved.push(item);
    }
  }

  // Ensure stale route types from a previous standalone build don't break export typecheck.
  rmSync(path.join(webRoot, '.next', 'types'), { recursive: true, force: true });

  const nextBin = path.join(webRoot, 'node_modules', '.bin', 'next');
  const result = spawnSync(nextBin, ['build'], {
    cwd: webRoot,
    stdio: 'inherit',
    env: {
      ...process.env,
      STATIC_EXPORT: 'true',
      NEXT_PUBLIC_DEMO_MODE: 'true',
    },
  });

  exitCode = result.status ?? 1;
} finally {
  for (const item of moved.reverse()) {
    if (existsSync(item.dst)) {
      renameSync(item.dst, item.src);
    }
  }
  rmSync(backupRoot, { recursive: true, force: true });
}

if (exitCode === 0) {
  const indexHtml = path.join(webRoot, 'out', 'index.html');
  if (!existsSync(indexHtml)) {
    console.error('Static export completed without producing apps/web/out/index.html.');
    process.exit(1);
  }
  console.log('\nCloudflare Pages static demo export ready at: apps/web/out');
}

process.exit(exitCode);
