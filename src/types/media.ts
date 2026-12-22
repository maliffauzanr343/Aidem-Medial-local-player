import type { AidemDesktopDatabaseAPI } from '../../electron/ipc/contracts';

export type NavigationRoute =
  | 'home'
  | 'music'
  | 'videos'
  | 'playlists'
  | 'queue'
  | 'settings';

export type MusicTab = 'songs' | 'albums' | 'artists';
export type ViewMode = 'grid' | 'list';
export type ThemeMode = 'dark' | 'light';
export type RepeatMode = 'off' | 'all' | 'once';
export type SortDirection = 'asc' | 'desc';
export type SongSortField = 'title' | 'artist' | 'album' | 'duration' | 'dateAdded';
export type VideoSortField = 'title' | 'duration' | 'dateAdded';
export type MediaAvailability = 'available' | 'missing' | 'inaccessible';
export type ToastVariant = 'info' | 'success' | 'warning' | 'error';
export type AddToPlaylistResult = 'added' | 'duplicate' | 'error';

export interface ArtworkPalette {
  id: string;
  primary: string;
  secondary: string;
  accent: string;
  variant: 'vinyl' | 'wave' | 'horizon' | 'prism' | 'arch' | 'orb' | 'grid' | 'strata';
}

export interface CustomArtworkEntry {
  albumId: string;
  dataUrl: string;
  mimeType: string;
  fileName: string;
  updatedAt: string;
}

export interface CustomArtworkSaveInput {
  albumId: string;
  mimeType: string;
  fileName: string;
  updatedAt: string;
  bytes?: Uint8Array | ArrayBuffer;
  dataUrl?: string;
}

export type CustomArtworkMap = Record<string, CustomArtworkEntry>;

/**
 * Shared fields across every local library media record.
 */
export interface BaseMediaRecord {
  id: string;
  filePath: string;
  displayName?: string;
  dateAdded: string;
  lastPlayed?: string;
  durationSec: number;
  fileSizeBytes: number;
  availability?: MediaAvailability;
  artwork?: ArtworkPalette;
}

export interface AudioTrack extends BaseMediaRecord {
  type: 'audio';
  title: string;
  artist: string;
  album: string;
  albumArtist?: string;
  year: number;
  genre: string;
  trackNumber: number;
  format: 'FLAC' | 'MP3' | 'M4A' | 'WAV' | 'OPUS';
  bitrateKbps: number;
  sampleRateHz: number;
  isFavorite: boolean;
}

export interface Album {
  id: string;
  title: string;
  artist: string;
  year: number;
  genre: string;
  trackCount: number;
  totalDurationSec: number;
  artwork?: ArtworkPalette;
  dateAdded: string;
}

export interface Artist {
  id: string;
  name: string;
  albumCount: number;
  trackCount: number;
  genres: string[];
  artwork?: ArtworkPalette;
}

export interface MediaFolder {
  id: string;
  name: string;
  path: string;
  parentId: string | null;
  mediaType?: 'audio' | 'video';
  itemCount?: number;
  dateModified: string;
  coverArtwork?: ArtworkPalette;
}

export interface Video extends BaseMediaRecord {
  type: 'video';
  title: string;
  folderId: string | null; // null indicates root video directory
  folderLabel: string;
  resumePositionSec: number;
  resolution: '4K' | '1440p' | '1080p' | '720p';
  codec: 'HEVC' | 'H.264' | 'AV1' | 'VP9';
  format: 'MKV' | 'MP4' | 'WEBM' | 'MOV';
  hasSubtitles: boolean;
  subtitleLanguages: string[];
}

// Backwards-compatible aliases used across existing views
export type Track = AudioTrack;
export type AlbumSummary = Album;
export type ArtistSummary = Artist;
export type VideoFolder = MediaFolder;
export type VideoItem = Video;
export type MediaItem = AudioTrack | Video;

export interface LibrarySnapshot {
  tracks: AudioTrack[];
  videos: Video[];
  folders: MediaFolder[];
  scannedAt: string | null;
  duplicateCount: number;
  unavailableCount: number;
  source: 'mock-preview' | 'electron-local';
  initialPlaylists?: Playlist[];
}

export interface LibraryScanResult extends LibrarySnapshot {
  addedCount: number;
  skippedDuplicates: number;
  inaccessiblePaths: string[];
}

export interface PlaylistItemRef {
  id: string;
  mediaId: string;
  mediaType: 'audio' | 'video';
  addedAt: string;
  lastKnownPath?: string;
  lastKnownTitle?: string;
  lastKnownSubtitle?: string;
  isMissing?: boolean;
  currentAvailability?: MediaAvailability | 'removed';
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  items: PlaylistItemRef[];
}

export interface QueueItem {
  id: string;
  mediaId: string;
  mediaType: 'audio' | 'video';
  section: 'up-next' | 'play-later';
}

export type PlaybackContextSource =
  | { kind: 'album'; albumId?: string; artist?: string; label: string }
  | { kind: 'artist'; label: string }
  | { kind: 'playlist'; playlistId: string; label: string }
  | { kind: 'library'; label: string }
  | { kind: 'single'; label: string };

export interface MusicNavigationFilter {
  tab: MusicTab;
  albumId?: string;
  album?: string;
  artist?: string;
}

export interface AppSettings {
  library: {
    musicDirectory: string;
    videoDirectory: string;
    scanSubfolders: boolean;
    watchFolders: boolean;
    autoExtractMetadata: boolean;
  };
  appearance: {
    theme: ThemeMode;
    language: 'en' | 'id';
    rememberSidebarState: boolean;
    startCollapsed: boolean;
  };
  playback: {
    autoResizeRatio: 'fit' | 'fill' | 'original' | '16:9' | '4:3';
    volumeBoostPercent: number;
    rewindDurationSec: number;
    fastForwardDurationSec: number;
    defaultPlaybackSpeed: number;
    subtitleLanguage: string;
    subtitleFontScale: 'small' | 'medium' | 'large';
  };
  interaction: {
    onScreenControls: boolean;
    swipeToSeek: boolean;
    swipeToAdjustVolume: boolean;
    scrollToSeek: boolean;
    doubleClickFullscreen: boolean;
    controlAutoHideSec: number;
  };
}

export interface DesktopRuntimeInfo {
  platform: string;
  arch: string;
  electronVersion: string;
  appVersion: string;
  runtimeLabel: string;
}

export type {
  AidemDesktopDatabaseAPI,
  IpcErrorCode,
  IpcErrorInfo,
  IpcResult,
  SaveArtworkInput,
  StoredArtworkDTO,
} from '../../electron/ipc/contracts';

/**
 * Contract exposed by Electron preload script via contextBridge.
 * Renderer never imports Node.js directly.
 */
export interface AidemIPCBridge {
  isDesktopRuntime: boolean;
  runtimeLabel: string;
  getRuntimeInfo?: () => Promise<DesktopRuntimeInfo>;
  db?: AidemDesktopDatabaseAPI;
  selectDirectory?: (kind: 'music' | 'video') => Promise<string | null>;
  scanLibrary?: (
    kind: 'music' | 'video' | 'all',
    directories?: { music?: string; video?: string; scanSubfolders?: boolean }
  ) => Promise<LibraryScanResult>;
  refreshLibrary?: () => Promise<LibrarySnapshot>;
  loadMediaIntoPlayer?: (filePath: string) => Promise<void>;
  loadCustomArtwork?: () => Promise<CustomArtworkMap>;
  saveCustomArtwork?: (entry: CustomArtworkEntry) => Promise<void>;
  removeCustomArtwork?: (albumId: string) => Promise<void>;
}
