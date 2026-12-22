import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import type {
  MediaAvailability,
  MediaKind,
  PlaylistItemRecord,
  PlaylistRecord,
} from '../types';
import { assertNonDataUrlReference, nowIso } from '../utils';

interface PlaylistRow {
  id: string;
  name: string;
  description: string;
  cover_artwork_ref: string | null;
  created_at: string;
  updated_at: string;
}

interface PlaylistItemJoinedRow {
  id: string;
  playlist_id: string;
  media_id: string;
  media_type: MediaKind;
  position: number;
  last_known_path: string | null;
  last_known_title: string | null;
  last_known_subtitle: string | null;
  added_at: string;
  track_availability: MediaAvailability | null;
  video_availability: MediaAvailability | null;
}

function mapItemRow(row: PlaylistItemJoinedRow): PlaylistItemRecord {
  const joinedAvailability =
    row.media_type === 'audio' ? row.track_availability : row.video_availability;
  const currentAvailability: MediaAvailability | 'removed' = joinedAvailability ?? 'removed';

  return {
    id: row.id,
    playlistId: row.playlist_id,
    mediaId: row.media_id,
    mediaType: row.media_type,
    position: row.position,
    lastKnownPath: row.last_known_path,
    lastKnownTitle: row.last_known_title,
    lastKnownSubtitle: row.last_known_subtitle,
    addedAt: row.added_at,
    currentAvailability,
    isMissing: currentAvailability !== 'available',
  };
}

export interface AddPlaylistItemInput {
  id?: string;
  playlistId: string;
  mediaId: string;
  mediaType: MediaKind;
  lastKnownPath?: string | null;
  lastKnownTitle?: string | null;
  lastKnownSubtitle?: string | null;
  addedAt?: string;
}

export class PlaylistsRepository {
  private readonly db: Database.Database;
  private readonly insertPlaylistStmt: Database.Statement;
  private readonly getPlaylistStmt: Database.Statement;
  private readonly listPlaylistsStmt: Database.Statement;
  private readonly updatePlaylistStmt: Database.Statement;
  private readonly deletePlaylistStmt: Database.Statement;
  private readonly touchPlaylistStmt: Database.Statement;
  private readonly listItemsStmt: Database.Statement;
  private readonly listAllItemsStmt: Database.Statement;
  private readonly nextPositionStmt: Database.Statement;
  private readonly insertItemStmt: Database.Statement;
  private readonly deleteItemStmt: Database.Statement;
  private readonly updateItemPositionStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.db = db;
    this.insertPlaylistStmt = db.prepare(`
      INSERT INTO playlists (id, name, description, cover_artwork_ref, created_at, updated_at)
      VALUES (@id, @name, @description, @cover_artwork_ref, @created_at, @updated_at)
    `);
    this.getPlaylistStmt = db.prepare(`SELECT * FROM playlists WHERE id = ?`);
    this.listPlaylistsStmt = db.prepare(`SELECT * FROM playlists ORDER BY name COLLATE NOCASE ASC`);
    this.updatePlaylistStmt = db.prepare(`
      UPDATE playlists
      SET name = @name, description = @description, cover_artwork_ref = @cover_artwork_ref, updated_at = @updated_at
      WHERE id = @id
    `);
    this.deletePlaylistStmt = db.prepare(`DELETE FROM playlists WHERE id = ?`);
    this.touchPlaylistStmt = db.prepare(`UPDATE playlists SET updated_at = ? WHERE id = ?`);
    this.listItemsStmt = db.prepare(`
      SELECT
        pi.id, pi.playlist_id, pi.media_id, pi.media_type, pi.position,
        pi.last_known_path, pi.last_known_title, pi.last_known_subtitle, pi.added_at,
        t.availability AS track_availability,
        v.availability AS video_availability
      FROM playlist_items pi
      LEFT JOIN tracks t ON pi.media_type = 'audio' AND pi.media_id = t.id
      LEFT JOIN videos v ON pi.media_type = 'video' AND pi.media_id = v.id
      WHERE pi.playlist_id = ?
      ORDER BY pi.position ASC, pi.added_at ASC
    `);
    this.listAllItemsStmt = db.prepare(`
      SELECT
        pi.id, pi.playlist_id, pi.media_id, pi.media_type, pi.position,
        pi.last_known_path, pi.last_known_title, pi.last_known_subtitle, pi.added_at,
        t.availability AS track_availability,
        v.availability AS video_availability
      FROM playlist_items pi
      LEFT JOIN tracks t ON pi.media_type = 'audio' AND pi.media_id = t.id
      LEFT JOIN videos v ON pi.media_type = 'video' AND pi.media_id = v.id
      ORDER BY pi.playlist_id ASC, pi.position ASC, pi.added_at ASC
    `);
    this.nextPositionStmt = db.prepare(
      `SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM playlist_items WHERE playlist_id = ?`,
    );
    this.insertItemStmt = db.prepare(`
      INSERT INTO playlist_items (
        id, playlist_id, media_id, media_type, position,
        last_known_path, last_known_title, last_known_subtitle, added_at
      ) VALUES (
        @id, @playlist_id, @media_id, @media_type, @position,
        @last_known_path, @last_known_title, @last_known_subtitle, @added_at
      )
    `);
    this.deleteItemStmt = db.prepare(
      `DELETE FROM playlist_items WHERE playlist_id = ? AND id = ?`,
    );
    this.updateItemPositionStmt = db.prepare(
      `UPDATE playlist_items SET position = ? WHERE playlist_id = ? AND id = ?`,
    );
  }

  public create(input: {
    id?: string;
    name: string;
    description?: string;
    coverArtworkRef?: string | null;
  }): PlaylistRecord {
    if (input.coverArtworkRef) {
      assertNonDataUrlReference(input.coverArtworkRef, 'coverArtworkRef');
    }
    const id = input.id ?? crypto.randomUUID();
    const timestamp = nowIso();
    this.insertPlaylistStmt.run({
      id,
      name: input.name.trim(),
      description: (input.description ?? '').trim(),
      cover_artwork_ref: input.coverArtworkRef ?? null,
      created_at: timestamp,
      updated_at: timestamp,
    });
    return this.getById(id)!;
  }

  public getById(id: string): PlaylistRecord | null {
    const row = this.getPlaylistStmt.get(id) as PlaylistRow | undefined;
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      coverArtworkRef: row.cover_artwork_ref,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      items: this.getItems(id),
    };
  }

  public listAll(): PlaylistRecord[] {
    const playlists = this.listPlaylistsStmt.all() as PlaylistRow[];
    const items = (this.listAllItemsStmt.all() as PlaylistItemJoinedRow[]).map(mapItemRow);
    const itemsByPlaylist = new Map<string, PlaylistItemRecord[]>();

    for (const item of items) {
      const bucket = itemsByPlaylist.get(item.playlistId);
      if (bucket) {
        bucket.push(item);
      } else {
        itemsByPlaylist.set(item.playlistId, [item]);
      }
    }

    return playlists.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      coverArtworkRef: row.cover_artwork_ref,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      items: itemsByPlaylist.get(row.id) ?? [],
    }));
  }

  public update(
    id: string,
    updates: { name?: string; description?: string; coverArtworkRef?: string | null },
  ): PlaylistRecord | null {
    const existing = this.getPlaylistStmt.get(id) as PlaylistRow | undefined;
    if (!existing) return null;

    const nextCover =
      updates.coverArtworkRef !== undefined ? updates.coverArtworkRef : existing.cover_artwork_ref;
    if (nextCover) {
      assertNonDataUrlReference(nextCover, 'coverArtworkRef');
    }

    this.updatePlaylistStmt.run({
      id,
      name: updates.name !== undefined ? updates.name.trim() : existing.name,
      description: updates.description !== undefined ? updates.description.trim() : existing.description,
      cover_artwork_ref: nextCover,
      updated_at: nowIso(),
    });
    return this.getById(id);
  }

  public delete(id: string): boolean {
    return this.deletePlaylistStmt.run(id).changes > 0;
  }

  public getItems(playlistId: string): PlaylistItemRecord[] {
    return (this.listItemsStmt.all(playlistId) as PlaylistItemJoinedRow[]).map(mapItemRow);
  }

  public addItem(input: AddPlaylistItemInput): PlaylistItemRecord {
    const run = this.db.transaction(() => {
      const posRow = this.nextPositionStmt.get(input.playlistId) as { next_pos: number };
      const id = input.id ?? crypto.randomUUID();
      const timestamp = input.addedAt ?? nowIso();

      this.insertItemStmt.run({
        id,
        playlist_id: input.playlistId,
        media_id: input.mediaId,
        media_type: input.mediaType,
        position: posRow.next_pos,
        last_known_path: input.lastKnownPath ?? null,
        last_known_title: input.lastKnownTitle ?? null,
        last_known_subtitle: input.lastKnownSubtitle ?? null,
        added_at: timestamp,
      });

      this.touchPlaylistStmt.run(nowIso(), input.playlistId);
      return this.getItems(input.playlistId).find((item) => item.id === id)!;
    });
    return run();
  }

  public removeItem(playlistId: string, itemId: string): boolean {
    const run = this.db.transaction(() => {
      const deleted = this.deleteItemStmt.run(playlistId, itemId).changes > 0;
      if (!deleted) return false;

      const remaining = this.getItems(playlistId);
      remaining.forEach((item, index) => {
        if (item.position !== index) {
          this.updateItemPositionStmt.run(index, playlistId, item.id);
        }
      });
      this.touchPlaylistStmt.run(nowIso(), playlistId);
      return true;
    });
    return run();
  }

  public reorderItems(playlistId: string, orderedItemIds: readonly string[]): PlaylistItemRecord[] {
    const run = this.db.transaction(() => {
      const existing = this.getItems(playlistId);
      const existingIds = new Set(existing.map((item) => item.id));
      const seen = new Set<string>();
      const finalOrder: string[] = [];

      for (const id of orderedItemIds) {
        if (existingIds.has(id) && !seen.has(id)) {
          seen.add(id);
          finalOrder.push(id);
        }
      }
      for (const item of existing) {
        if (!seen.has(item.id)) {
          finalOrder.push(item.id);
        }
      }

      finalOrder.forEach((itemId, index) => {
        this.updateItemPositionStmt.run(index, playlistId, itemId);
      });
      this.touchPlaylistStmt.run(nowIso(), playlistId);
      return this.getItems(playlistId);
    });
    return run();
  }
}
