import type {
  AudioTrack,
  CustomArtworkEntry,
  CustomArtworkMap,
  LibraryScanResult,
  LibrarySnapshot,
  MediaFolder,
  Playlist,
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

/**
 * Electron-compatible media library service contract.
 * UI components depend strictly on this interface rather than concrete mock data.
 */
export interface MediaLibraryService {
  readonly isDesktopRuntime: boolean;
  readonly sourceKind: 'mock-preview' | 'electron-local';
  readonly sourceLabel: string;
  readonly artworkStorageLabel: string;

  loadLibrary(): Promise<LibrarySnapshot>;
  refreshLibrary(): Promise<LibrarySnapshot>;
  scanDirectories(options?: LibraryScanOptions): Promise<LibraryScanResult>;
  selectMusicDirectory(): Promise<string | null>;
  selectVideoDirectory(): Promise<string | null>;

  loadCustomArtwork(): Promise<CustomArtworkMap>;
  saveCustomArtwork(entry: CustomArtworkEntry): Promise<void>;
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
