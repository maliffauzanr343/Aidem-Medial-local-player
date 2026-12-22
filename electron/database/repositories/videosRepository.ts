import type Database from 'better-sqlite3';
import type { ArtworkPalette, MediaAvailability, VideoFormat, VideoRecord } from '../types';
import {
  assertNonDataUrlReference,
  normalizeMediaPath,
  nowIso,
  parseJsonArray,
  parseJsonOrNull,
} from '../utils';

interface VideoRow {
  id: string;
  file_path: string;
  normalized_path: string;
  folder_id: string | null;
  folder_label: string;
  title: string;
  duration_sec: number;
  file_size_bytes: number;
  resume_position_sec: number;
  resolution: string;
  codec: string;
  format: VideoFormat;
  has_subtitles: number;
  subtitle_languages_json: string;
  availability: MediaAvailability;
  artwork_ref: string | null;
  artwork_palette_json: string | null;
  date_added: string;
  last_played: string | null;
  created_at: string;
  updated_at: string;
}

function mapRow(row: VideoRow): VideoRecord {
  return {
    id: row.id,
    filePath: row.file_path,
    folderId: row.folder_id,
    folderLabel: row.folder_label,
    title: row.title,
    durationSec: row.duration_sec,
    fileSizeBytes: row.file_size_bytes,
    resumePositionSec: row.resume_position_sec,
    resolution: row.resolution,
    codec: row.codec,
    format: row.format,
    hasSubtitles: row.has_subtitles === 1,
    subtitleLanguages: parseJsonArray(row.subtitle_languages_json),
    availability: row.availability,
    artworkRef: row.artwork_ref,
    artworkPalette: parseJsonOrNull<ArtworkPalette>(row.artwork_palette_json),
    dateAdded: row.date_added,
    lastPlayed: row.last_played,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class VideosRepository {
  private readonly db: Database.Database;
  private readonly upsertStmt: Database.Statement;
  private readonly getByIdStmt: Database.Statement;
  private readonly getByPathStmt: Database.Statement;
  private readonly listAllStmt: Database.Statement;
  private readonly listByFolderStmt: Database.Statement;
  private readonly listRootStmt: Database.Statement;
  private readonly updateResumeStmt: Database.Statement;
  private readonly updateAvailabilityStmt: Database.Statement;
  private readonly updateLastPlayedStmt: Database.Statement;
  private readonly deleteStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.db = db;
    this.upsertStmt = db.prepare(`
      INSERT INTO videos (
        id, file_path, normalized_path, folder_id, folder_label, title,
        duration_sec, file_size_bytes, resume_position_sec, resolution, codec,
        format, has_subtitles, subtitle_languages_json, availability,
        artwork_ref, artwork_palette_json, date_added, last_played,
        created_at, updated_at
      ) VALUES (
        @id, @file_path, @normalized_path, @folder_id, @folder_label, @title,
        @duration_sec, @file_size_bytes, @resume_position_sec, @resolution, @codec,
        @format, @has_subtitles, @subtitle_languages_json, @availability,
        @artwork_ref, @artwork_palette_json, @date_added, @last_played,
        @created_at, @updated_at
      )
      ON CONFLICT(id) DO UPDATE SET
        file_path = excluded.file_path,
        normalized_path = excluded.normalized_path,
        folder_id = excluded.folder_id,
        folder_label = excluded.folder_label,
        title = excluded.title,
        duration_sec = excluded.duration_sec,
        file_size_bytes = excluded.file_size_bytes,
        resume_position_sec = excluded.resume_position_sec,
        resolution = excluded.resolution,
        codec = excluded.codec,
        format = excluded.format,
        has_subtitles = excluded.has_subtitles,
        subtitle_languages_json = excluded.subtitle_languages_json,
        availability = excluded.availability,
        artwork_ref = excluded.artwork_ref,
        artwork_palette_json = excluded.artwork_palette_json,
        date_added = excluded.date_added,
        last_played = excluded.last_played,
        updated_at = excluded.updated_at
    `);
    this.getByIdStmt = db.prepare(`SELECT * FROM videos WHERE id = ?`);
    this.getByPathStmt = db.prepare(`SELECT * FROM videos WHERE normalized_path = ?`);
    this.listAllStmt = db.prepare(`SELECT * FROM videos ORDER BY title COLLATE NOCASE ASC`);
    this.listByFolderStmt = db.prepare(
      `SELECT * FROM videos WHERE folder_id = ? ORDER BY title COLLATE NOCASE ASC`,
    );
    this.listRootStmt = db.prepare(
      `SELECT * FROM videos WHERE folder_id IS NULL ORDER BY title COLLATE NOCASE ASC`,
    );
    this.updateResumeStmt = db.prepare(
      `UPDATE videos SET resume_position_sec = ?, updated_at = ? WHERE id = ?`,
    );
    this.updateAvailabilityStmt = db.prepare(
      `UPDATE videos SET availability = ?, updated_at = ? WHERE id = ?`,
    );
    this.updateLastPlayedStmt = db.prepare(
      `UPDATE videos SET last_played = ?, updated_at = ? WHERE id = ?`,
    );
    this.deleteStmt = db.prepare(`DELETE FROM videos WHERE id = ?`);
  }

  private bindRecord(record: VideoRecord, timestamp: string) {
    if (record.artworkRef) {
      assertNonDataUrlReference(record.artworkRef, 'artworkRef');
    }
    return {
      id: record.id,
      file_path: record.filePath,
      normalized_path: normalizeMediaPath(record.filePath),
      folder_id: record.folderId,
      folder_label: record.folderLabel,
      title: record.title,
      duration_sec: record.durationSec,
      file_size_bytes: record.fileSizeBytes,
      resume_position_sec: record.resumePositionSec,
      resolution: record.resolution,
      codec: record.codec,
      format: record.format,
      has_subtitles: record.hasSubtitles ? 1 : 0,
      subtitle_languages_json: JSON.stringify(record.subtitleLanguages),
      availability: record.availability,
      artwork_ref: record.artworkRef ?? null,
      artwork_palette_json: record.artworkPalette ? JSON.stringify(record.artworkPalette) : null,
      date_added: record.dateAdded,
      last_played: record.lastPlayed ?? null,
      created_at: record.createdAt ?? timestamp,
      updated_at: timestamp,
    };
  }

  public upsert(record: VideoRecord): VideoRecord {
    this.upsertStmt.run(this.bindRecord(record, nowIso()));
    return this.getById(record.id)!;
  }

  public upsertMany(records: readonly VideoRecord[]): void {
    const run = this.db.transaction((items: readonly VideoRecord[]) => {
      const timestamp = nowIso();
      for (const item of items) {
        this.upsertStmt.run(this.bindRecord(item, timestamp));
      }
    });
    run(records);
  }

  public getById(id: string): VideoRecord | null {
    const row = this.getByIdStmt.get(id) as VideoRow | undefined;
    return row ? mapRow(row) : null;
  }

  public getByPath(filePath: string): VideoRecord | null {
    const row = this.getByPathStmt.get(normalizeMediaPath(filePath)) as VideoRow | undefined;
    return row ? mapRow(row) : null;
  }

  public listAll(): VideoRecord[] {
    return (this.listAllStmt.all() as VideoRow[]).map(mapRow);
  }

  public listByFolder(folderId: string | null): VideoRecord[] {
    const rows = (
      folderId === null ? this.listRootStmt.all() : this.listByFolderStmt.all(folderId)
    ) as VideoRow[];
    return rows.map(mapRow);
  }

  public updateResumePosition(id: string, resumePositionSec: number): boolean {
    const clamped = Math.max(0, resumePositionSec);
    return this.updateResumeStmt.run(clamped, nowIso(), id).changes > 0;
  }

  public updateAvailability(id: string, availability: MediaAvailability): boolean {
    return this.updateAvailabilityStmt.run(availability, nowIso(), id).changes > 0;
  }

  public updateLastPlayed(id: string, playedAt = nowIso()): boolean {
    return this.updateLastPlayedStmt.run(playedAt, nowIso(), id).changes > 0;
  }

  public delete(id: string): boolean {
    return this.deleteStmt.run(id).changes > 0;
  }
}
