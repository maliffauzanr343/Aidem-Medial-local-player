import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import type { RecentSearchRecord } from '../types';
import { normalizeSearchQuery, nowIso } from '../utils';

interface RecentSearchRow {
  id: string;
  query: string;
  normalized_query: string;
  searched_at: string;
}

function mapRow(row: RecentSearchRow): RecentSearchRecord {
  return {
    id: row.id,
    query: row.query,
    searchedAt: row.searched_at,
  };
}

export class RecentSearchesRepository {
  private readonly db: Database.Database;
  private readonly upsertStmt: Database.Statement;
  private readonly getByNormalizedStmt: Database.Statement;
  private readonly listStmt: Database.Statement;
  private readonly pruneStmt: Database.Statement;
  private readonly deleteStmt: Database.Statement;
  private readonly clearStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.db = db;
    this.upsertStmt = db.prepare(`
      INSERT INTO recent_searches (id, query, normalized_query, searched_at)
      VALUES (@id, @query, @normalized_query, @searched_at)
      ON CONFLICT(normalized_query) DO UPDATE SET
        query = excluded.query,
        searched_at = excluded.searched_at
    `);
    this.getByNormalizedStmt = db.prepare(
      `SELECT * FROM recent_searches WHERE normalized_query = ?`,
    );
    this.listStmt = db.prepare(
      `SELECT * FROM recent_searches ORDER BY searched_at DESC LIMIT ?`,
    );
    this.pruneStmt = db.prepare(`
      DELETE FROM recent_searches
      WHERE id NOT IN (
        SELECT id FROM recent_searches ORDER BY searched_at DESC LIMIT ?
      )
    `);
    this.deleteStmt = db.prepare(`DELETE FROM recent_searches WHERE id = ?`);
    this.clearStmt = db.prepare(`DELETE FROM recent_searches`);
  }

  public record(query: string, maxItems = 10): RecentSearchRecord | null {
    const trimmed = query.trim();
    const normalized = normalizeSearchQuery(trimmed);
    if (!normalized) return null;

    const run = this.db.transaction(() => {
      this.upsertStmt.run({
        id: crypto.randomUUID(),
        query: trimmed,
        normalized_query: normalized,
        searched_at: nowIso(),
      });
      this.pruneStmt.run(Math.max(1, maxItems));
      return mapRow(this.getByNormalizedStmt.get(normalized) as RecentSearchRow);
    });
    return run();
  }

  public list(limit = 10): RecentSearchRecord[] {
    return (this.listStmt.all(Math.max(1, limit)) as RecentSearchRow[]).map(mapRow);
  }

  public remove(id: string): boolean {
    return this.deleteStmt.run(id).changes > 0;
  }

  public clear(): void {
    this.clearStmt.run();
  }
}
