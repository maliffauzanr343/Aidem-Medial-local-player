import type Database from 'better-sqlite3';
import type { MediaKind, PlaybackContextData, PlaybackStateRecord, RepeatMode } from '../types';
import { nowIso, parseJsonOrNull } from '../utils';

interface PlaybackStateRow {
  id: number;
  current_media_id: string | null;
  current_media_type: MediaKind | null;
  position_sec: number;
  volume: number;
  is_muted: number;
  shuffle_enabled: number;
  repeat_mode: RepeatMode;
  playback_rate: number;
  context_json: string | null;
  updated_at: string;
}

function defaultState(): PlaybackStateRecord {
  return {
    currentMediaId: null,
    currentMediaType: null,
    positionSec: 0,
    volume: 0.8,
    isMuted: false,
    shuffleEnabled: false,
    repeatMode: 'off',
    playbackRate: 1,
    context: null,
    updatedAt: nowIso(),
  };
}

function mapRow(row: PlaybackStateRow): PlaybackStateRecord {
  return {
    currentMediaId: row.current_media_id,
    currentMediaType: row.current_media_type,
    positionSec: row.position_sec,
    volume: row.volume,
    isMuted: row.is_muted === 1,
    shuffleEnabled: row.shuffle_enabled === 1,
    repeatMode: row.repeat_mode,
    playbackRate: row.playback_rate,
    context: parseJsonOrNull<PlaybackContextData>(row.context_json),
    updatedAt: row.updated_at,
  };
}

export class PlaybackStateRepository {
  private readonly getStmt: Database.Statement;
  private readonly upsertStmt: Database.Statement;
  private readonly deleteStmt: Database.Statement;

  constructor(db: Database.Database) {
    this.getStmt = db.prepare(`SELECT * FROM playback_state WHERE id = 1`);
    this.upsertStmt = db.prepare(`
      INSERT INTO playback_state (
        id, current_media_id, current_media_type, position_sec, volume,
        is_muted, shuffle_enabled, repeat_mode, playback_rate, context_json, updated_at
      ) VALUES (
        1, @current_media_id, @current_media_type, @position_sec, @volume,
        @is_muted, @shuffle_enabled, @repeat_mode, @playback_rate, @context_json, @updated_at
      )
      ON CONFLICT(id) DO UPDATE SET
        current_media_id = excluded.current_media_id,
        current_media_type = excluded.current_media_type,
        position_sec = excluded.position_sec,
        volume = excluded.volume,
        is_muted = excluded.is_muted,
        shuffle_enabled = excluded.shuffle_enabled,
        repeat_mode = excluded.repeat_mode,
        playback_rate = excluded.playback_rate,
        context_json = excluded.context_json,
        updated_at = excluded.updated_at
    `);
    this.deleteStmt = db.prepare(`DELETE FROM playback_state WHERE id = 1`);
  }

  public get(): PlaybackStateRecord {
    const row = this.getStmt.get() as PlaybackStateRow | undefined;
    return row ? mapRow(row) : defaultState();
  }

  public save(state: Omit<PlaybackStateRecord, 'updatedAt'>): PlaybackStateRecord {
    const hasMedia = state.currentMediaId !== null && state.currentMediaType !== null;
    this.upsertStmt.run({
      current_media_id: hasMedia ? state.currentMediaId : null,
      current_media_type: hasMedia ? state.currentMediaType : null,
      position_sec: Math.max(0, state.positionSec),
      volume: Math.min(1, Math.max(0, state.volume)),
      is_muted: state.isMuted ? 1 : 0,
      shuffle_enabled: state.shuffleEnabled ? 1 : 0,
      repeat_mode: state.repeatMode,
      playback_rate: state.playbackRate > 0 ? state.playbackRate : 1,
      context_json: state.context ? JSON.stringify(state.context) : null,
      updated_at: nowIso(),
    });
    return this.get();
  }

  public reset(): PlaybackStateRecord {
    this.deleteStmt.run();
    return this.get();
  }
}
