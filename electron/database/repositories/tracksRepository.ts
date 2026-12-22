import type Database from 'better-sqlite3';
import type { ArtworkPalette, AudioFormat, MediaAvailability, TrackRecord } from '../types';
import {
  assertNonDataUrlReference,
  normalizeMediaPath,
  nowIso,
  parseJsonOrNull,
} from '../utils';

interface TrackRow {
  id: string;
  file_path: string;
  normalized_path: string;
  folder_id: string | null;
  title: string;
  artist: string;
  album: string;
  album_artist: string | null;
  year: number;
  genre: string;
  track_number: number;
  format: AudioFormat;
  bitrate_kbps: number;
  sample_rate_hz: number;
  duration_sec: number;
  file_size_bytes: number;
  availability: MediaAvailability;
  artwork_ref: string | null;
  artwork_palette_json: string | null;
  date_added: string;
  last_played: string | null;
  created_at: string;
  updated_at: string;
}

function mapRow(row: TrackRow): TrackRecord {
  return {
    id: row.id,
    filePath: row.file_path,
    folderId: row.folder_id,
    title: row.title,
    artist: row.artist,
    album: row.album,
    albumArtist: row.album_artist,
    year: row.year,
    genre: row.genre,
    trackNumber: row.track_number,
    format: row.format,
    bitrateKbps: row.bitrate_kbps,
    sampleRateHz: row.sample_rate_hz,
    durationSec: row.duration_sec,
    fileSizeBytes: row.file_size_bytes,
    availability: row.availability,
    artworkRef: row.artwork_ref,
    artworkPalette: parseJsonOrNull<ArtworkPalette>(row.artwork_palette_json),
    dateAdded: row.date_added,
    lastPlayed: row.last_played,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class TracksRepository {
  private readonly db: Database.Database;
  private readonly upsertStmt: Database.Statement;
  private readonly getByIdStmt: Database.Statement;
  private readonly getByPathStmt: Database.Statement;
  private readonly listAllStmt: Database.Statement;
  private readonly listByAlbumStmt: Database.Statement;
  private readonly listByArtistStmt: Database.Statement;
  private readonly updateAvailabilityStmt: Database.Statement;
  private readonly updateLastPlayedStmt: Database.Statement;
  private readonly deleteStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.db = db;
    this.upsertStmt = db.prepare(`
      INSERT INTO tracks (
        id, file_path, normalized_path, folder_id, title, artist, album, album_artist,
        year, genre, track_number, format, bitrate_kbps, sample_rate_hz, duration_sec,
        file_size_bytes, availability, artwork_ref, artwork_palette_json,
        date_added, last_played, created_at, updated_at
      ) VALUES (
        @id, @file_path, @normalized_path, @folder_id, @title, @artist, @album, @album_artist,
        @year, @genre, @track_number, @format, @bitrate_kbps, @sample_rate_hz, @duration_sec,
        @file_size_bytes, @availability, @artwork_ref, @artwork_palette_json,
        @date_added, @last_played, @created_at, @updated_at
      )
      ON CONFLICT(id) DO UPDATE SET
        file_path = excluded.file_path,
        normalized_path = excluded.normalized_path,
        folder_id = excluded.folder_id,
        title = excluded.title,
        artist = excluded.artist,
        album = excluded.album,
        album_artist = excluded.album_artist,
        year = excluded.year,
        genre = excluded.genre,
        track_number = excluded.track_number,
        format = excluded.format,
        bitrate_kbps = excluded.bitrate_kbps,
        sample_rate_hz = excluded.sample_rate_hz,
        duration_sec = excluded.duration_sec,
        file_size_bytes = excluded.file_size_bytes,
        availability = excluded.availability,
        artwork_ref = excluded.artwork_ref,
        artwork_palette_json = excluded.artwork_palette_json,
        date_added = excluded.date_added,
        last_played = excluded.last_played,
        updated_at = excluded.updated_at
    `);
    this.getByIdStmt = db.prepare(`SELECT * FROM tracks WHERE id = ?`);
    this.getByPathStmt = db.prepare(`SELECT * FROM tracks WHERE normalized_path = ?`);
    this.listAllStmt = db.prepare(`SELECT * FROM tracks ORDER BY title COLLATE NOCASE ASC`);
    this.listByAlbumStmt = db.prepare(
      `SELECT * FROM tracks WHERE album = ? COLLATE NOCASE ORDER BY track_number ASC, title COLLATE NOCASE ASC`,
    );
    this.listByArtistStmt = db.prepare(
      `SELECT * FROM tracks WHERE artist = ? COLLATE NOCASE ORDER BY album COLLATE NOCASE ASC, track_number ASC`,
    );
    this.updateAvailabilityStmt = db.prepare(
      `UPDATE tracks SET availability = ?, updated_at = ? WHERE id = ?`,
    );
    this.updateLastPlayedStmt = db.prepare(
      `UPDATE tracks SET last_played = ?, updated_at = ? WHERE id = ?`,
    );
    this.deleteStmt = db.prepare(`DELETE FROM tracks WHERE id = ?`);
  }

  private bindRecord(record: TrackRecord, timestamp: string) {
    if (record.artworkRef) {
      assertNonDataUrlReference(record.artworkRef, 'artworkRef');
    }
    return {
      id: record.id,
      file_path: record.filePath,
      normalized_path: normalizeMediaPath(record.filePath),
      folder_id: record.folderId,
      title: record.title,
      artist: record.artist,
      album: record.album,
      album_artist: record.albumArtist ?? null,
      year: record.year,
      genre: record.genre,
      track_number: record.trackNumber,
      format: record.format,
      bitrate_kbps: record.bitrateKbps,
      sample_rate_hz: record.sampleRateHz,
      duration_sec: record.durationSec,
      file_size_bytes: record.fileSizeBytes,
      availability: record.availability,
      artwork_ref: record.artworkRef ?? null,
      artwork_palette_json: record.artworkPalette ? JSON.stringify(record.artworkPalette) : null,
      date_added: record.dateAdded,
      last_played: record.lastPlayed ?? null,
      created_at: record.createdAt ?? timestamp,
      updated_at: timestamp,
    };
  }

  public upsert(record: TrackRecord): TrackRecord {
    this.upsertStmt.run(this.bindRecord(record, nowIso()));
    return this.getById(record.id)!;
  }

  public upsertMany(records: readonly TrackRecord[]): void {
    const run = this.db.transaction((items: readonly TrackRecord[]) => {
      const timestamp = nowIso();
      for (const item of items) {
        this.upsertStmt.run(this.bindRecord(item, timestamp));
      }
    });
    run(records);
  }

  public getById(id: string): TrackRecord | null {
    const row = this.getByIdStmt.get(id) as TrackRow | undefined;
    return row ? mapRow(row) : null;
  }

  public getByPath(filePath: string): TrackRecord | null {
    const row = this.getByPathStmt.get(normalizeMediaPath(filePath)) as TrackRow | undefined;
    return row ? mapRow(row) : null;
  }

  public listAll(): TrackRecord[] {
    return (this.listAllStmt.all() as TrackRow[]).map(mapRow);
  }

  public listByAlbum(album: string): TrackRecord[] {
    return (this.listByAlbumStmt.all(album) as TrackRow[]).map(mapRow);
  }

  public listByArtist(artist: string): TrackRecord[] {
    return (this.listByArtistStmt.all(artist) as TrackRow[]).map(mapRow);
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
