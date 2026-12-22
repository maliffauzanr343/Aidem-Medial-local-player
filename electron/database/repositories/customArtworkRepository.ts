import type Database from 'better-sqlite3';
import type { CustomAlbumArtworkRecord } from '../types';
import { assertNonDataUrlReference, nowIso } from '../utils';

interface CustomArtworkRow {
  album_id: string;
  file_path: string;
  mime_type: string;
  file_name: string;
  file_size_bytes: number;
  created_at: string;
  updated_at: string;
}

function mapRow(row: CustomArtworkRow): CustomAlbumArtworkRecord {
  return {
    albumId: row.album_id,
    filePath: row.file_path,
    mimeType: row.mime_type,
    fileName: row.file_name,
    fileSizeBytes: row.file_size_bytes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class CustomArtworkRepository {
  private readonly upsertStmt: Database.Statement;
  private readonly getByAlbumIdStmt: Database.Statement;
  private readonly listAllStmt: Database.Statement;
  private readonly deleteStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.upsertStmt = db.prepare(`
      INSERT INTO custom_album_artwork (
        album_id, file_path, mime_type, file_name, file_size_bytes, created_at, updated_at
      ) VALUES (
        @album_id, @file_path, @mime_type, @file_name, @file_size_bytes, @created_at, @updated_at
      )
      ON CONFLICT(album_id) DO UPDATE SET
        file_path = excluded.file_path,
        mime_type = excluded.mime_type,
        file_name = excluded.file_name,
        file_size_bytes = excluded.file_size_bytes,
        updated_at = excluded.updated_at
    `);
    this.getByAlbumIdStmt = db.prepare(
      `SELECT * FROM custom_album_artwork WHERE album_id = ?`,
    );
    this.listAllStmt = db.prepare(
      `SELECT * FROM custom_album_artwork ORDER BY updated_at DESC`,
    );
    this.deleteStmt = db.prepare(
      `DELETE FROM custom_album_artwork WHERE album_id = ?`,
    );
  }

  public upsert(record: CustomAlbumArtworkRecord): CustomAlbumArtworkRecord {
    assertNonDataUrlReference(record.filePath, 'custom_album_artwork.filePath');
    const timestamp = nowIso();
    this.upsertStmt.run({
      album_id: record.albumId,
      file_path: record.filePath,
      mime_type: record.mimeType,
      file_name: record.fileName,
      file_size_bytes: Math.max(0, record.fileSizeBytes),
      created_at: record.createdAt ?? timestamp,
      updated_at: timestamp,
    });
    return this.getByAlbumId(record.albumId)!;
  }

  public getByAlbumId(albumId: string): CustomAlbumArtworkRecord | null {
    const row = this.getByAlbumIdStmt.get(albumId) as CustomArtworkRow | undefined;
    return row ? mapRow(row) : null;
  }

  public listAll(): CustomAlbumArtworkRecord[] {
    return (this.listAllStmt.all() as CustomArtworkRow[]).map(mapRow);
  }

  public delete(albumId: string): boolean {
    return this.deleteStmt.run(albumId).changes > 0;
  }
}
