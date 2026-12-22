import type Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import type { Migration } from './schema';
import type { SchemaMigrationRecord } from './types';
import { nowIso, sha256 } from './utils';

const MAX_RETAINED_BACKUPS = 10;

export class DatabaseVersionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseVersionError';
  }
}

export interface MigrationRunResult {
  appliedVersions: number[];
  backupPath: string | null;
}

const CREATE_SCHEMA_MIGRATIONS_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  checksum TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
`;

function validateMigrations(migrations: readonly Migration[]): Migration[] {
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  const seenVersions = new Set<number>();
  const seenNames = new Set<string>();

  for (const migration of sorted) {
    if (!Number.isInteger(migration.version) || migration.version <= 0) {
      throw new Error(`Invalid migration version: ${migration.version}`);
    }
    if (seenVersions.has(migration.version)) {
      throw new Error(`Duplicate migration version: ${migration.version}`);
    }
    if (seenNames.has(migration.name)) {
      throw new Error(`Duplicate migration name: ${migration.name}`);
    }
    seenVersions.add(migration.version);
    seenNames.add(migration.name);
  }

  return sorted;
}

function migrationChecksum(migration: Migration): string {
  return sha256(`${migration.version}:${migration.name}:${migration.sql}`);
}

function hasExistingUserTables(db: Database.Database): boolean {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != 'schema_migrations'`,
    )
    .get() as { count: number };
  return row.count > 0;
}

function hasExistingSchemaMigrationsTable(db: Database.Database): boolean {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count FROM sqlite_master
       WHERE type = 'table' AND name = 'schema_migrations'`,
    )
    .get() as { count: number };
  return row.count > 0;
}

export function getBackupsDirectory(dbPath: string): string {
  return path.join(path.dirname(dbPath), 'backups');
}

function pruneOldBackups(backupsDir: string, maxRetained = MAX_RETAINED_BACKUPS): void {
  if (!fs.existsSync(backupsDir)) return;
  const entries = fs
    .readdirSync(backupsDir)
    .filter((name) => name.endsWith('.db'))
    .map((name) => {
      const fullPath = path.join(backupsDir, name);
      const stat = fs.statSync(fullPath);
      return { fullPath, mtimeMs: stat.mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  for (const stale of entries.slice(maxRetained)) {
    try {
      fs.unlinkSync(stale.fullPath);
    } catch {
      // Non-fatal cleanup error.
    }
  }
}

export function createDatabaseBackup(
  db: Database.Database,
  dbPath: string,
  reasonLabel: string,
): string {
  const backupsDir = getBackupsDirectory(dbPath);
  fs.mkdirSync(backupsDir, { recursive: true });

  const baseName = path.basename(dbPath, path.extname(dbPath));
  const safeTimestamp = nowIso().replace(/[:.]/g, '-');
  const safeReason = reasonLabel.replace(/[^a-zA-Z0-9._-]/g, '_');
  const backupPath = path.join(backupsDir, `${baseName}.${safeReason}.${safeTimestamp}.db`);

  db.prepare('VACUUM INTO ?').run(backupPath);
  pruneOldBackups(backupsDir);
  return backupPath;
}

export function listAppliedMigrations(db: Database.Database): SchemaMigrationRecord[] {
  if (!hasExistingSchemaMigrationsTable(db)) return [];
  const rows = db
    .prepare(
      `SELECT version, name, checksum, applied_at
       FROM schema_migrations
       ORDER BY version ASC`,
    )
    .all() as Array<{
    version: number;
    name: string;
    checksum: string;
    applied_at: string;
  }>;

  return rows.map((row) => ({
    version: row.version,
    name: row.name,
    checksum: row.checksum,
    appliedAt: row.applied_at,
  }));
}

export function runMigrations(
  db: Database.Database,
  dbPath: string,
  migrations: readonly Migration[],
  options: { backupBeforeMigrate?: boolean } = {},
): MigrationRunResult {
  const sorted = validateMigrations(migrations);
  const existingDbOnDisk =
    dbPath !== ':memory:' &&
    fs.existsSync(dbPath) &&
    fs.statSync(dbPath).size > 0;
  const hadDataBefore =
    existingDbOnDisk &&
    (hasExistingSchemaMigrationsTable(db) || hasExistingUserTables(db));

  db.exec(CREATE_SCHEMA_MIGRATIONS_SQL);

  const applied = listAppliedMigrations(db);
  const appliedByVersion = new Map(applied.map((row) => [row.version, row]));

  const maxKnownVersion = sorted.length > 0 ? sorted[sorted.length - 1].version : 0;
  const maxAppliedVersion = applied.length > 0 ? applied[applied.length - 1].version : 0;

  if (maxAppliedVersion > maxKnownVersion) {
    throw new DatabaseVersionError(
      `Database schema version (${maxAppliedVersion}) is newer than supported version (${maxKnownVersion}).`,
    );
  }

  for (const migration of sorted) {
    const existing = appliedByVersion.get(migration.version);
    if (!existing) continue;
    const expectedChecksum = migrationChecksum(migration);
    if (existing.checksum !== expectedChecksum) {
      throw new DatabaseVersionError(
        `Migration checksum mismatch for v${migration.version} (${migration.name}).`,
      );
    }
  }

  const pending = sorted.filter((migration) => !appliedByVersion.has(migration.version));
  if (pending.length === 0) {
    return { appliedVersions: [], backupPath: null };
  }

  let backupPath: string | null = null;
  if ((options.backupBeforeMigrate ?? true) && hadDataBefore) {
    const targetVersion = pending[pending.length - 1].version;
    backupPath = createDatabaseBackup(db, dbPath, `pre-migrate-v${maxAppliedVersion}-to-v${targetVersion}`);
  }

  const insertMigration = db.prepare(
    `INSERT INTO schema_migrations (version, name, checksum, applied_at)
     VALUES (?, ?, ?, ?)`,
  );

  const appliedVersions: number[] = [];

  for (const migration of pending) {
    const applyOne = db.transaction(() => {
      if (migration.sql.trim()) {
        db.exec(migration.sql);
      }
      if (migration.up) {
        migration.up(db);
      }
      insertMigration.run(
        migration.version,
        migration.name,
        migrationChecksum(migration),
        nowIso(),
      );
    });
    applyOne();
    appliedVersions.push(migration.version);
  }

  return { appliedVersions, backupPath };
}
