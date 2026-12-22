import type Database from 'better-sqlite3';
import type { ArtworkPalette, FolderMediaType, MediaFolderRecord } from '../types';
import { normalizeMediaPath, nowIso, parseJsonOrNull } from '../utils';

interface MediaFolderRow {
  id: string;
  name: string;
  path: string;
  normalized_path: string;
  parent_id: string | null;
  media_type: FolderMediaType;
  is_root: number;
  date_modified: string;
  cover_artwork_json: string | null;
  created_at: string;
  updated_at: string;
}

function mapRow(row: MediaFolderRow): MediaFolderRecord {
  return {
    id: row.id,
    name: row.name,
    path: row.path,
    parentId: row.parent_id,
    mediaType: row.media_type,
    isRoot: row.is_root === 1,
    dateModified: row.date_modified,
    coverArtwork: parseJsonOrNull<ArtworkPalette>(row.cover_artwork_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class MediaFoldersRepository {
  private readonly upsertStmt: Database.Statement;
  private readonly getByIdStmt: Database.Statement;
  private readonly getByPathStmt: Database.Statement;
  private readonly listAllStmt: Database.Statement;
  private readonly listByParentStmt: Database.Statement;
  private readonly listRootStmt: Database.Statement;
  private readonly listByMediaTypeStmt: Database.Statement;
  private readonly deleteStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.upsertStmt = db.prepare(`
      INSERT INTO media_folders (
        id, name, path, normalized_path, parent_id, media_type, is_root,
        date_modified, cover_artwork_json, created_at, updated_at
      ) VALUES (
        @id, @name, @path, @normalized_path, @parent_id, @media_type, @is_root,
        @date_modified, @cover_artwork_json, @created_at, @updated_at
      )
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        path = excluded.path,
        normalized_path = excluded.normalized_path,
        parent_id = excluded.parent_id,
        media_type = excluded.media_type,
        is_root = excluded.is_root,
        date_modified = excluded.date_modified,
        cover_artwork_json = excluded.cover_artwork_json,
        updated_at = excluded.updated_at
    `);
    this.getByIdStmt = db.prepare(`SELECT * FROM media_folders WHERE id = ?`);
    this.getByPathStmt = db.prepare(`SELECT * FROM media_folders WHERE normalized_path = ?`);
    this.listAllStmt = db.prepare(`SELECT * FROM media_folders ORDER BY name COLLATE NOCASE ASC`);
    this.listByParentStmt = db.prepare(
      `SELECT * FROM media_folders WHERE parent_id = ? ORDER BY name COLLATE NOCASE ASC`,
    );
    this.listRootStmt = db.prepare(
      `SELECT * FROM media_folders WHERE parent_id IS NULL ORDER BY name COLLATE NOCASE ASC`,
    );
    this.listByMediaTypeStmt = db.prepare(
      `SELECT * FROM media_folders WHERE media_type = ? ORDER BY name COLLATE NOCASE ASC`,
    );
    this.deleteStmt = db.prepare(`DELETE FROM media_folders WHERE id = ?`);
  }

  public upsert(record: MediaFolderRecord): MediaFolderRecord {
    const timestamp = nowIso();
    this.upsertStmt.run({
      id: record.id,
      name: record.name,
      path: record.path,
      normalized_path: normalizeMediaPath(record.path),
      parent_id: record.parentId,
      media_type: record.mediaType,
      is_root: record.isRoot ? 1 : 0,
      date_modified: record.dateModified,
      cover_artwork_json: record.coverArtwork ? JSON.stringify(record.coverArtwork) : null,
      created_at: record.createdAt ?? timestamp,
      updated_at: timestamp,
    });
    return this.getById(record.id)!;
  }

  public getById(id: string): MediaFolderRecord | null {
    const row = this.getByIdStmt.get(id) as MediaFolderRow | undefined;
    return row ? mapRow(row) : null;
  }

  public getByPath(folderPath: string): MediaFolderRecord | null {
    const row = this.getByPathStmt.get(normalizeMediaPath(folderPath)) as MediaFolderRow | undefined;
    return row ? mapRow(row) : null;
  }

  public listAll(): MediaFolderRecord[] {
    return (this.listAllStmt.all() as MediaFolderRow[]).map(mapRow);
  }

  public listByParent(parentId: string | null): MediaFolderRecord[] {
    const rows = (
      parentId === null ? this.listRootStmt.all() : this.listByParentStmt.all(parentId)
    ) as MediaFolderRow[];
    return rows.map(mapRow);
  }

  public listByMediaType(mediaType: FolderMediaType): MediaFolderRecord[] {
    return (this.listByMediaTypeStmt.all(mediaType) as MediaFolderRow[]).map(mapRow);
  }

  public delete(id: string): boolean {
    return this.deleteStmt.run(id).changes > 0;
  }
}
