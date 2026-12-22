import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import type { FavoriteRecord, MediaKind } from '../types';
import { nowIso } from '../utils';

interface FavoriteRow {
  id: string;
  media_type: MediaKind;
  media_id: string;
  created_at: string;
}

function mapRow(row: FavoriteRow): FavoriteRecord {
  return {
    id: row.id,
    mediaType: row.media_type,
    mediaId: row.media_id,
    createdAt: row.created_at,
  };
}

export class FavoritesRepository {
  private readonly db: Database.Database;
  private readonly insertStmt: Database.Statement;
  private readonly deleteStmt: Database.Statement;
  private readonly getStmt: Database.Statement;
  private readonly listByTypeStmt: Database.Statement;
  private readonly listAllStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.db = db;
    this.insertStmt = db.prepare(`
      INSERT INTO favorites (id, media_type, media_id, track_id, video_id, created_at)
      VALUES (@id, @media_type, @media_id, @track_id, @video_id, @created_at)
      ON CONFLICT(media_type, media_id) DO NOTHING
    `);
    this.deleteStmt = db.prepare(
      `DELETE FROM favorites WHERE media_type = ? AND media_id = ?`,
    );
    this.getStmt = db.prepare(
      `SELECT id, media_type, media_id, created_at FROM favorites WHERE media_type = ? AND media_id = ?`,
    );
    this.listByTypeStmt = db.prepare(
      `SELECT id, media_type, media_id, created_at FROM favorites WHERE media_type = ? ORDER BY created_at DESC`,
    );
    this.listAllStmt = db.prepare(
      `SELECT id, media_type, media_id, created_at FROM favorites ORDER BY created_at DESC`,
    );
  }

  public add(mediaType: MediaKind, mediaId: string): FavoriteRecord {
    this.insertStmt.run({
      id: crypto.randomUUID(),
      media_type: mediaType,
      media_id: mediaId,
      track_id: mediaType === 'audio' ? mediaId : null,
      video_id: mediaType === 'video' ? mediaId : null,
      created_at: nowIso(),
    });
    return mapRow(this.getStmt.get(mediaType, mediaId) as FavoriteRow);
  }

  public remove(mediaType: MediaKind, mediaId: string): boolean {
    return this.deleteStmt.run(mediaType, mediaId).changes > 0;
  }

  public isFavorite(mediaType: MediaKind, mediaId: string): boolean {
    return Boolean(this.getStmt.get(mediaType, mediaId));
  }

  public toggle(mediaType: MediaKind, mediaId: string): boolean {
    const run = this.db.transaction(() => {
      if (this.isFavorite(mediaType, mediaId)) {
        this.remove(mediaType, mediaId);
        return false;
      }
      this.add(mediaType, mediaId);
      return true;
    });
    return run();
  }

  public listByType(mediaType: MediaKind): FavoriteRecord[] {
    return (this.listByTypeStmt.all(mediaType) as FavoriteRow[]).map(mapRow);
  }

  public listAll(): FavoriteRecord[] {
    return (this.listAllStmt.all() as FavoriteRow[]).map(mapRow);
  }
}
