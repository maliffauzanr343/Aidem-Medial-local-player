import type Database from 'better-sqlite3';
import { nowIso, parseJsonOrNull } from '../utils';

interface SettingRow {
  key: string;
  value_json: string;
  updated_at: string;
}

export class SettingsRepository {
  private readonly db: Database.Database;
  private readonly getStmt: Database.Statement;
  private readonly upsertStmt: Database.Statement;
  private readonly listAllStmt: Database.Statement;
  private readonly deleteStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.db = db;
    this.getStmt = db.prepare(`SELECT key, value_json, updated_at FROM app_settings WHERE key = ?`);
    this.upsertStmt = db.prepare(`
      INSERT INTO app_settings (key, value_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value_json = excluded.value_json,
        updated_at = excluded.updated_at
    `);
    this.listAllStmt = db.prepare(`SELECT key, value_json, updated_at FROM app_settings ORDER BY key ASC`);
    this.deleteStmt = db.prepare(`DELETE FROM app_settings WHERE key = ?`);
  }

  public get<T>(key: string): T | null {
    const row = this.getStmt.get(key) as SettingRow | undefined;
    if (!row) return null;
    return parseJsonOrNull<T>(row.value_json);
  }

  public set<T>(key: string, value: T): void {
    this.upsertStmt.run(key, JSON.stringify(value), nowIso());
  }

  public setMany(entries: Record<string, unknown>): void {
    const run = this.db.transaction((pairs: Array<[string, unknown]>) => {
      const timestamp = nowIso();
      for (const [key, value] of pairs) {
        this.upsertStmt.run(key, JSON.stringify(value), timestamp);
      }
    });
    run(Object.entries(entries));
  }

  public getAll(): Record<string, unknown> {
    const rows = this.listAllStmt.all() as SettingRow[];
    const result: Record<string, unknown> = {};
    for (const row of rows) {
      result[row.key] = parseJsonOrNull(row.value_json);
    }
    return result;
  }

  public delete(key: string): boolean {
    return this.deleteStmt.run(key).changes > 0;
  }
}
