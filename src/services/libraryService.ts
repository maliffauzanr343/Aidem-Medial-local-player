import type {
  AppSettings,
  AudioTrack,
  CustomArtworkEntry,
  CustomArtworkMap,
  CustomArtworkSaveInput,
  LibraryScanResult,
  LibrarySnapshot,
  MediaAvailability,
  MediaFolder,
  PlaybackContextSource,
  Playlist,
  PlaylistItemRef,
  QueueItem,
  RepeatMode,
  Video,
} from '../types/media';
import { isMediaAvailable, normalizeMediaPath } from '../utils/library';

export { isMediaAvailable, normalizeMediaPath };

/**
 * Removes duplicate media records sharing the same normalized file path.
 */
export function dedupeByFilePath<T extends { filePath: string }>(
  items: T[]
): { unique: T[]; duplicateCount: number } {
  const seen = new Set<string>();
  const unique: T[] = [];
  let duplicateCount = 0;

  for (const item of items) {
    const key = normalizeMediaPath(item.filePath);
    if (seen.has(key)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(key);
    unique.push(item);
  }

  return { unique, duplicateCount };
}

export interface LibraryScanOptions {
  musicDirectory?: string;
  videoDirectory?: string;
  scanSubfolders?: boolean;
}

export interface PersistedPlaybackState {
  currentMediaId: string | null;
  currentMediaType: 'audio' | 'video' | null;
  positionSec: number;
  volume: number; // UI scale: 0..100
  muted: boolean;
  shuffleEnabled: boolean;
  repeatMode: RepeatMode;
  playbackSpeed: number;
  context: PlaybackContextSource | null;
}

export interface PersistedRecentSearch {
  id: string;
  query: string;
  searchedAt: string;
}

export interface PersistedAppState {
  snapshot: LibrarySnapshot;
  customArtwork: CustomArtworkMap;
  playlists: Playlist[];
  queue: QueueItem[];
  settings: AppSettings | null;
  sidebarCollapsed: boolean | null;
  recentSearches: PersistedRecentSearch[];
  playbackState: PersistedPlaybackState | null;
}

/**
 * Optional SQLite persistence operations exposed only by the Electron adapter.
 * UI components never call window.aidemAPI directly.
 */
export interface AidemPersistenceAPI {
  loadPersistedState(): Promise<PersistedAppState>;

  upsertFolder(folder: MediaFolder): Promise<MediaFolder>;
  deleteFolder(id: string): Promise<boolean>;

  upsertTrack(track: AudioTrack): Promise<AudioTrack>;
  upsertTracks(tracks: AudioTrack[]): Promise<number>;
  updateTrackAvailability(id: string, availability: MediaAvailability): Promise<boolean>;
  updateTrackLastPlayed(id: string, playedAt?: string): Promise<boolean>;
  deleteTrack(id: string): Promise<boolean>;

  upsertVideo(video: Video): Promise<Video>;
  upsertVideos(videos: Video[]): Promise<number>;
  updateVideoResumePosition(id: string, resumePositionSec: number): Promise<boolean>;
  updateVideoAvailability(id: string, availability: MediaAvailability): Promise<boolean>;
  updateVideoLastPlayed(id: string, playedAt?: string): Promise<boolean>;
  deleteVideo(id: string): Promise<boolean>;

  setFavorite(mediaType: 'audio' | 'video', mediaId: string, favorite: boolean): Promise<boolean>;

  createPlaylist(playlist: Playlist): Promise<Playlist>;
  updatePlaylist(id: string, updates: { name?: string; description?: string }): Promise<Playlist | null>;
  deletePlaylist(id: string): Promise<boolean>;
  addPlaylistItem(playlistId: string, item: PlaylistItemRef): Promise<PlaylistItemRef>;
  removePlaylistItem(playlistId: string, itemId: string): Promise<boolean>;
  reorderPlaylistItems(playlistId: string, orderedItemIds: string[]): Promise<PlaylistItemRef[]>;

  saveSettings(settings: AppSettings): Promise<void>;
  saveSidebarCollapsed(collapsed: boolean): Promise<void>;

  recordRecentSearch(query: string, maxItems?: number): Promise<PersistedRecentSearch | null>;
  removeRecentSearch(id: string): Promise<boolean>;
  clearRecentSearches(): Promise<void>;

  replaceQueue(items: QueueItem[]): Promise<QueueItem[]>;
  clearQueue(): Promise<void>;

  savePlaybackState(state: PersistedPlaybackState): Promise<PersistedPlaybackState>;
}

/**
 * Electron-compatible media library service contract.
 * UI components depend strictly on this interface rather than concrete mock data.
 */
export interface MediaLibraryService {
  readonly isDesktopRuntime: boolean;
  readonly sourceKind: 'mock-preview' | 'electron-local';
  readonly sourceLabel: string;
  readonly artworkStorageLabel: string;
  readonly persistence?: AidemPersistenceAPI;

  loadLibrary(): Promise<LibrarySnapshot>;
  refreshLibrary(): Promise<LibrarySnapshot>;
  scanDirectories(options?: LibraryScanOptions): Promise<LibraryScanResult>;
  selectMusicDirectory(): Promise<string | null>;
  selectVideoDirectory(): Promise<string | null>;

  loadCustomArtwork(): Promise<CustomArtworkMap>;
  saveCustomArtwork(entry: CustomArtworkSaveInput): Promise<CustomArtworkEntry>;
  removeCustomArtwork(albumId: string): Promise<void>;
}

/**
 * Shared snapshot builder enforcing deduplication and unavailable-file counting.
 */
export function buildLibrarySnapshot(
  rawTracks: AudioTrack[],
  rawVideos: Video[],
  rawFolders: MediaFolder[],
  source: 'mock-preview' | 'electron-local',
  scannedAt: string | null = null,
  initialPlaylists?: Playlist[]
): LibrarySnapshot {
  const tracksDeduped = dedupeByFilePath(rawTracks);
  const videosDeduped = dedupeByFilePath(rawVideos);

  const unavailableCount =
    tracksDeduped.unique.filter((t) => !isMediaAvailable(t)).length +
    videosDeduped.unique.filter((v) => !isMediaAvailable(v)).length;

  return {
    tracks: tracksDeduped.unique,
    videos: videosDeduped.unique,
    folders: rawFolders,
    scannedAt,
    duplicateCount: tracksDeduped.duplicateCount + videosDeduped.duplicateCount,
    unavailableCount,
    source,
    initialPlaylists,
  };
}
