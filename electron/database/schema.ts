import type Database from 'better-sqlite3';

export interface Migration {
  version: number;
  name: string;
  sql: string;
  up?: (db: Database.Database) => void;
}

const INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS media_folders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  normalized_path TEXT NOT NULL UNIQUE,
  parent_id TEXT REFERENCES media_folders(id) ON DELETE SET NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('audio', 'video', 'mixed')) DEFAULT 'mixed',
  is_root INTEGER NOT NULL CHECK (is_root IN (0, 1)) DEFAULT 0,
  date_modified TEXT NOT NULL,
  cover_artwork_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_folders_parent_id ON media_folders(parent_id);
CREATE INDEX IF NOT EXISTS idx_media_folders_media_type ON media_folders(media_type);

CREATE TABLE IF NOT EXISTS tracks (
  id TEXT PRIMARY KEY,
  file_path TEXT NOT NULL,
  normalized_path TEXT NOT NULL UNIQUE,
  folder_id TEXT REFERENCES media_folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  album TEXT NOT NULL,
  album_artist TEXT,
  year INTEGER NOT NULL DEFAULT 0,
  genre TEXT NOT NULL DEFAULT '',
  track_number INTEGER NOT NULL DEFAULT 0,
  format TEXT NOT NULL CHECK (format IN ('FLAC', 'MP3', 'M4A', 'WAV', 'OPUS', 'OGG', 'AAC', 'OTHER')),
  bitrate_kbps INTEGER NOT NULL DEFAULT 0 CHECK (bitrate_kbps >= 0),
  sample_rate_hz INTEGER NOT NULL DEFAULT 0 CHECK (sample_rate_hz >= 0),
  duration_sec REAL NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  file_size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  availability TEXT NOT NULL CHECK (availability IN ('available', 'missing', 'inaccessible')) DEFAULT 'available',
  artwork_ref TEXT CHECK (artwork_ref IS NULL OR lower(ltrim(artwork_ref)) NOT LIKE 'data:%'),
  artwork_palette_json TEXT,
  date_added TEXT NOT NULL,
  last_played TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tracks_title ON tracks(title COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_tracks_folder_id ON tracks(folder_id);
CREATE INDEX IF NOT EXISTS idx_tracks_availability ON tracks(availability);
CREATE INDEX IF NOT EXISTS idx_tracks_date_added ON tracks(date_added DESC);

CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  file_path TEXT NOT NULL,
  normalized_path TEXT NOT NULL UNIQUE,
  folder_id TEXT REFERENCES media_folders(id) ON DELETE SET NULL,
  folder_label TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  duration_sec REAL NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  file_size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  resume_position_sec REAL NOT NULL DEFAULT 0 CHECK (resume_position_sec >= 0),
  resolution TEXT NOT NULL DEFAULT '1080p',
  codec TEXT NOT NULL DEFAULT 'H.264',
  format TEXT NOT NULL CHECK (format IN ('MKV', 'MP4', 'WEBM', 'MOV', 'AVI', 'OTHER')),
  has_subtitles INTEGER NOT NULL CHECK (has_subtitles IN (0, 1)) DEFAULT 0,
  subtitle_languages_json TEXT NOT NULL DEFAULT '[]',
  availability TEXT NOT NULL CHECK (availability IN ('available', 'missing', 'inaccessible')) DEFAULT 'available',
  artwork_ref TEXT CHECK (artwork_ref IS NULL OR lower(ltrim(artwork_ref)) NOT LIKE 'data:%'),
  artwork_palette_json TEXT,
  date_added TEXT NOT NULL,
  last_played TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_videos_title ON videos(title COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_videos_folder_id ON videos(folder_id);
CREATE INDEX IF NOT EXISTS idx_videos_availability ON videos(availability);
CREATE INDEX IF NOT EXISTS idx_videos_date_added ON videos(date_added DESC);

CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY,
  media_type TEXT NOT NULL CHECK (media_type IN ('audio', 'video')),
  media_id TEXT NOT NULL,
  track_id TEXT REFERENCES tracks(id) ON DELETE CASCADE,
  video_id TEXT REFERENCES videos(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE (media_type, media_id),
  CHECK (
    (media_type = 'audio' AND track_id IS NOT NULL AND track_id = media_id AND video_id IS NULL) OR
    (media_type = 'video' AND video_id IS NOT NULL AND video_id = media_id AND track_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_favorites_media_type ON favorites(media_type);
CREATE INDEX IF NOT EXISTS idx_favorites_track_id ON favorites(track_id);
CREATE INDEX IF NOT EXISTS idx_favorites_video_id ON favorites(video_id);

CREATE TABLE IF NOT EXISTS playlists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_artwork_ref TEXT CHECK (cover_artwork_ref IS NULL OR lower(ltrim(cover_artwork_ref)) NOT LIKE 'data:%'),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_playlists_name ON playlists(name COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS playlist_items (
  id TEXT PRIMARY KEY,
  playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  media_id TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('audio', 'video')),
  position INTEGER NOT NULL CHECK (position >= 0),
  last_known_path TEXT,
  last_known_title TEXT,
  last_known_subtitle TEXT,
  added_at TEXT NOT NULL,
  UNIQUE (playlist_id, media_type, media_id)
);

CREATE INDEX IF NOT EXISTS idx_playlist_items_order ON playlist_items(playlist_id, position ASC);
CREATE INDEX IF NOT EXISTS idx_playlist_items_media_ref ON playlist_items(media_type, media_id);

CREATE TABLE IF NOT EXISTS custom_album_artwork (
  album_id TEXT PRIMARY KEY,
  file_path TEXT NOT NULL CHECK (lower(ltrim(file_path)) NOT LIKE 'data:%'),
  mime_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recent_searches (
  id TEXT PRIMARY KEY,
  query TEXT NOT NULL,
  normalized_query TEXT NOT NULL UNIQUE,
  searched_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_recent_searches_searched_at ON recent_searches(searched_at DESC);

CREATE TABLE IF NOT EXISTS queue_items (
  id TEXT PRIMARY KEY,
  media_id TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('audio', 'video')),
  section TEXT NOT NULL CHECK (section IN ('up-next', 'play-later')),
  position INTEGER NOT NULL CHECK (position >= 0),
  added_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_queue_items_section_order ON queue_items(section, position ASC);
CREATE INDEX IF NOT EXISTS idx_queue_items_media_ref ON queue_items(media_type, media_id);

CREATE TABLE IF NOT EXISTS playback_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  current_media_id TEXT,
  current_media_type TEXT CHECK (current_media_type IS NULL OR current_media_type IN ('audio', 'video')),
  position_sec REAL NOT NULL DEFAULT 0 CHECK (position_sec >= 0),
  volume REAL NOT NULL DEFAULT 0.8 CHECK (volume >= 0 AND volume <= 1),
  is_muted INTEGER NOT NULL CHECK (is_muted IN (0, 1)) DEFAULT 0,
  shuffle_enabled INTEGER NOT NULL CHECK (shuffle_enabled IN (0, 1)) DEFAULT 0,
  repeat_mode TEXT NOT NULL CHECK (repeat_mode IN ('off', 'all', 'once')) DEFAULT 'off',
  playback_rate REAL NOT NULL DEFAULT 1.0 CHECK (playback_rate > 0),
  context_json TEXT,
  updated_at TEXT NOT NULL,
  CHECK (
    (current_media_id IS NULL AND current_media_type IS NULL) OR
    (current_media_id IS NOT NULL AND current_media_type IS NOT NULL)
  )
);
`;

export const INITIAL_MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: '001_initial_schema',
    sql: INITIAL_SCHEMA_SQL,
  },
];
