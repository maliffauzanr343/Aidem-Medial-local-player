import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import {
  DatabaseVersionError,
  createDatabaseBackup,
  getBackupsDirectory,
  runMigrations,
} from './migrations';
import { createRepositories, type AidemRepositories } from './repositories';
import { INITIAL_MIGRATIONS, type Migration } from './schema';
import type { DatabaseHealthStatus, DatabaseInitResult } from './types';
import { getSqliteErrorCode, nowIso } from './utils';

const CORRUPTION_ERROR_CODES = new Set([
  'SQLITE_CORRUPT',
  'SQLITE_NOTADB',
  'SQLITE_CORRUPT_VTAB',
]);

const ACCESS_ERROR_CODES = new Set(['EACCES', 'EPERM', 'EROFS']);

export class DatabaseAccessError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'DatabaseAccessError';
  }
}

export interface OpenDatabaseOptions {
  dbPath: string;
  migrations?: readonly Migration[];
  busyTimeoutMs?: number;
  allowRecoveryFromCorruption?: boolean;
}

export class AidemDatabaseManager {
  public readonly dbPath: string;
  public readonly repositories: AidemRepositories;
  public readonly initResult: DatabaseInitResult;

  private db: Database.Database | null;
  private closed = false;

  constructor(
    db: Database.Database,
    dbPath: string,
    initResult: DatabaseInitResult,
  ) {
    this.db = db;
    this.dbPath = dbPath;
    this.initResult = initResult;
    this.repositories = createRepositories(db);
  }

  public getConnection(): Database.Database {
    if (!this.db || this.closed) {
      throw new Error('Database connection is closed.');
    }
    return this.db;
  }

  public isOpen(): boolean {
    return this.db !== null && !this.closed;
  }

  public backup(reasonLabel = 'manual'): string {
    if (this.dbPath === ':memory:') {
      throw new Error('Cannot write file backup for an in-memory database.');
    }
    return createDatabaseBackup(this.getConnection(), this.dbPath, reasonLabel);
  }

  public getPragmas(): {
    foreignKeys: number;
    journalMode: string;
    synchronous: number;
    busyTimeout: number;
  } {
    const db = this.getConnection();
    return {
      foreignKeys: db.pragma('foreign_keys', { simple: true }) as number,
      journalMode: String(db.pragma('journal_mode', { simple: true })).toLowerCase(),
      synchronous: db.pragma('synchronous', { simple: true }) as number,
      busyTimeout: db.pragma('busy_timeout', { simple: true }) as number,
    };
  }

  public close(): void {
    if (this.closed || !this.db) return;
    this.closed = true;

    const db = this.db;
    this.db = null;

    try {
      if (this.dbPath !== ':memory:') {
        db.pragma('wal_checkpoint(TRUNCATE)');
      }
    } catch {
      // Best-effort checkpoint; still close the connection cleanly.
    }

    try {
      db.close();
    } catch {
      // Avoid throwing during app shutdown.
    }
  }
}

function configurePragmas(db: Database.Database, busyTimeoutMs: number, isMemory: boolean): void {
  db.pragma('foreign_keys = ON');
  db.pragma(`busy_timeout = ${Math.max(1000, Math.floor(busyTimeoutMs))}`);
  if (!isMemory) {
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = NORMAL');
  }
  db.pragma('temp_store = MEMORY');
}

function checkIntegrity(db: Database.Database): boolean {
  try {
    const result = db.pragma('quick_check(1)', { simple: true });
    return result === 'ok';
  } catch {
    return false;
  }
}

function isCorruptionError(error: unknown): boolean {
  const code = getSqliteErrorCode(error);
  if (code && CORRUPTION_ERROR_CODES.has(code)) return true;
  if (error instanceof Error && /file is not a database|database disk image is malformed/i.test(error.message)) {
    return true;
  }
  return false;
}

function isAccessError(error: unknown): boolean {
  const code = getSqliteErrorCode(error);
  if (code && ACCESS_ERROR_CODES.has(code)) return true;
  if (error instanceof Error && /unable to open database file|readonly database/i.test(error.message)) {
    return true;
  }
  return false;
}

function quarantineCorruptFiles(dbPath: string): string | null {
  if (!fs.existsSync(dbPath)) return null;
  const stamp = nowIso().replace(/[:.]/g, '-');
  const quarantinePath = `${dbPath}.corrupt-${stamp}`;
  fs.renameSync(dbPath, quarantinePath);

  for (const suffix of ['-wal', '-shm']) {
    const sidecar = `${dbPath}${suffix}`;
    if (fs.existsSync(sidecar)) {
      try {
        fs.renameSync(sidecar, `${quarantinePath}${suffix}`);
      } catch {
        // Sidecar cleanup is best-effort.
      }
    }
  }

  return quarantinePath;
}

function restoreLatestValidBackup(dbPath: string): string | null {
  const backupsDir = getBackupsDirectory(dbPath);
  if (!fs.existsSync(backupsDir)) return null;

  const candidates = fs
    .readdirSync(backupsDir)
    .filter((name) => name.endsWith('.db'))
    .map((name) => {
      const fullPath = path.join(backupsDir, name);
      return { fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  for (const candidate of candidates) {
    let probe: Database.Database | null = null;
    try {
      probe = new Database(candidate.fullPath, { readonly: true, fileMustExist: true });
      const ok = checkIntegrity(probe);
      probe.close();
      probe = null;

      if (ok) {
        fs.copyFileSync(candidate.fullPath, dbPath);
        return candidate.fullPath;
      }
    } catch {
      try {
        probe?.close();
      } catch {
        // Ignore close failure on broken backup candidate.
      }
    }
  }

  return null;
}

export function openAidemDatabase(options: OpenDatabaseOptions): AidemDatabaseManager {
  const {
    dbPath,
    migrations = INITIAL_MIGRATIONS,
    busyTimeoutMs = 5000,
    allowRecoveryFromCorruption = true,
  } = options;

  const isMemory = dbPath === ':memory:';
  if (!isMemory) {
    try {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    } catch (error) {
      throw new DatabaseAccessError(
        `Unable to create database directory for ${dbPath}.`,
        error,
      );
    }
  }

  const openAndMigrate = (
    status: DatabaseHealthStatus,
    warning?: string,
  ): AidemDatabaseManager => {
    let db: Database.Database | null = null;
    try {
      db = new Database(dbPath, { fileMustExist: false });
      configurePragmas(db, busyTimeoutMs, isMemory);

      if (!isMemory && fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0) {
        if (!checkIntegrity(db)) {
          throw Object.assign(new Error('SQLite quick_check failed for existing database file.'), {
            code: 'SQLITE_CORRUPT',
          });
        }
      }

      const migrationResult = runMigrations(db, dbPath, migrations, {
        backupBeforeMigrate: !isMemory,
      });

      return new AidemDatabaseManager(db, dbPath, {
        dbPath,
        backupPath: migrationResult.backupPath,
        migrationsApplied: migrationResult.appliedVersions,
        status,
        warning,
      });
    } catch (error) {
      try {
        db?.close();
      } catch {
        // Ignore close failure during error unwinding.
      }
      throw error;
    }
  };

  try {
    return openAndMigrate('ok');
  } catch (error) {
    if (error instanceof DatabaseVersionError) {
      throw error;
    }

    if (!isMemory && isAccessError(error)) {
      throw new DatabaseAccessError(
        `Database file at ${dbPath} is inaccessible. Existing data was not modified.`,
        error,
      );
    }

    if (!isMemory && allowRecoveryFromCorruption && isCorruptionError(error)) {
      const quarantinedPath = quarantineCorruptFiles(dbPath);
      const restoredFrom = restoreLatestValidBackup(dbPath);
      if (restoredFrom) {
        return openAndMigrate(
          'recovered-from-backup',
          `Corrupted database moved to ${quarantinedPath}; restored from ${restoredFrom}.`,
        );
      }
      return openAndMigrate(
        'quarantined-recreated',
        `Corrupted database moved to ${quarantinedPath}; created a fresh database.`,
      );
    }

    throw error;
  }
}
