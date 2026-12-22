export type MediaAvailability = 'available' | 'missing' | 'inaccessible';
export type MediaKind = 'audio' | 'video';
export type FolderMediaType = 'audio' | 'video' | 'mixed';
export type AudioFormat = 'FLAC' | 'MP3' | 'M4A' | 'WAV' | 'OPUS' | 'OGG' | 'AAC' | 'OTHER';
export type VideoFormat = 'MKV' | 'MP4' | 'WEBM' | 'MOV' | 'AVI' | 'OTHER';
export type QueueSection = 'up-next' | 'play-later';
export type RepeatMode = 'off' | 'all' | 'once';

export interface ArtworkPalette {
  id: string;
  primary: string;
  secondary: string;
  accent: string;
  variant: 'vinyl' | 'wave' | 'horizon' | 'prism' | 'arch' | 'orb' | 'grid' | 'strata';
}

export interface SchemaMigrationRecord {
  version: number;
  name: string;
  checksum: string;
  appliedAt: string;
}

export interface MediaFolderRecord {
  id: string;
  name: string;
  path: string;
  parentId: string | null;
  mediaType: FolderMediaType;
  isRoot: boolean;
  dateModified: string;
  coverArtwork?: ArtworkPalette | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TrackRecord {
  id: string;
  filePath: string;
  folderId: string | null;
  title: string;
  artist: string;
  album: string;
  albumArtist?: string | null;
  year: number;
  genre: string;
  trackNumber: number;
  format: AudioFormat;
  bitrateKbps: number;
  sampleRateHz: number;
  durationSec: number;
  fileSizeBytes: number;
  availability: MediaAvailability;
  artworkRef?: string | null;
  artworkPalette?: ArtworkPalette | null;
  dateAdded: string;
  lastPlayed?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface VideoRecord {
  id: string;
  filePath: string;
  folderId: string | null;
  folderLabel: string;
  title: string;
  durationSec: number;
  fileSizeBytes: number;
  resumePositionSec: number;
  resolution: string;
  codec: string;
  format: VideoFormat;
  hasSubtitles: boolean;
  subtitleLanguages: string[];
  availability: MediaAvailability;
  artworkRef?: string | null;
  artworkPalette?: ArtworkPalette | null;
  dateAdded: string;
  lastPlayed?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface FavoriteRecord {
  id: string;
  mediaType: MediaKind;
  mediaId: string;
  createdAt: string;
}

export interface PlaylistItemRecord {
  id: string;
  playlistId: string;
  mediaId: string;
  mediaType: MediaKind;
  position: number;
  lastKnownPath?: string | null;
  lastKnownTitle?: string | null;
  lastKnownSubtitle?: string | null;
  addedAt: string;
  isMissing?: boolean;
  currentAvailability?: MediaAvailability | 'removed';
}

export interface PlaylistRecord {
  id: string;
  name: string;
  description: string;
  coverArtworkRef?: string | null;
  createdAt: string;
  updatedAt: string;
  items: PlaylistItemRecord[];
}

export interface CustomAlbumArtworkRecord {
  albumId: string;
  filePath: string;
  mimeType: string;
  fileName: string;
  fileSizeBytes: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface RecentSearchRecord {
  id: string;
  query: string;
  searchedAt: string;
}

export interface QueueItemRecord {
  id: string;
  mediaId: string;
  mediaType: MediaKind;
  section: QueueSection;
  position: number;
  addedAt: string;
}

export interface PlaybackContextData {
  kind: 'album' | 'artist' | 'playlist' | 'library' | 'single';
  label: string;
  albumId?: string;
  artist?: string;
  playlistId?: string;
}

export interface PlaybackStateRecord {
  currentMediaId: string | null;
  currentMediaType: MediaKind | null;
  positionSec: number;
  volume: number;
  isMuted: boolean;
  shuffleEnabled: boolean;
  repeatMode: RepeatMode;
  playbackRate: number;
  context: PlaybackContextData | null;
  updatedAt: string;
}

export type DatabaseHealthStatus =
  | 'ok'
  | 'recovered-from-backup'
  | 'quarantined-recreated';

export interface DatabaseInitResult {
  dbPath: string;
  backupPath: string | null;
  migrationsApplied: number[];
  status: DatabaseHealthStatus;
  warning?: string;
}
