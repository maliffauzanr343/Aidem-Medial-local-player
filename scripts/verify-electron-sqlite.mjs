import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const electronBinary = require('electron');

if (typeof electronBinary !== 'string') {
  console.error('Could not resolve Electron executable path.');
  process.exit(1);
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aidem-electron-sqlite-'));
const tempDbPath = path.join(tempDir, 'aidem.db');

const checkCode = `
const Database = require('better-sqlite3');
const dbPath = process.argv[1];
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('busy_timeout = 5000');
const row = db.prepare('SELECT sqlite_version() AS sqliteVersion').get();
const journalMode = db.pragma('journal_mode', { simple: true });
db.close();
console.log(JSON.stringify({
  electron: process.versions.electron,
  node: process.versions.node,
  modulesAbi: process.versions.modules,
  napi: process.versions.napi,
  sqliteVersion: row.sqliteVersion,
  journalMode,
  platform: process.platform,
  arch: process.arch,
}));
`;

try {
  const result = spawnSync(electronBinary, ['-e', checkCode, tempDbPath], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    encoding: 'utf8',
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);

  if (result.status !== 0) {
    console.error(`Electron runtime verification failed (exit ${result.status ?? 'null'}).`);
    process.exit(result.status ?? 1);
  }
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
