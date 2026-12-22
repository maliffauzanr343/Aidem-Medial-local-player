import { CUSTOM_ARTWORK_STORAGE_KEY } from '../constants/defaults';
import {
  MOCK_PLAYLISTS,
  MOCK_TRACKS,
  MOCK_VIDEO_FOLDERS,
  MOCK_VIDEOS,
} from '../data/mockLibrary';
import type {
  CustomArtworkEntry,
  CustomArtworkMap,
  CustomArtworkSaveInput,
  LibraryScanResult,
  LibrarySnapshot,
} from '../types/media';
import {
  buildLibrarySnapshot,
  isMediaAvailable,
  type LibraryScanOptions,
  type MediaLibraryService,
} from './libraryService';

function readStoredArtworkMap(): CustomArtworkMap {
  try {
    const raw = localStorage.getItem(CUSTOM_ARTWORK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as CustomArtworkMap;
  } catch {
    return {};
  }
}

function writeStoredArtworkMap(map: CustomArtworkMap): void {
  localStorage.setItem(CUSTOM_ARTWORK_STORAGE_KEY, JSON.stringify(map));
}

function bytesToDataUrl(bytes: Uint8Array | ArrayBuffer, mimeType: string): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < view.length; i += chunkSize) {
    binary += String.fromCharCode(...view.subarray(i, i + chunkSize));
  }
  const base64 = btoa(binary);
  return `data:${mimeType};base64,${base64}`;
}

/**
 * Preview-only mock library adapter.
 * Clearly separated from Electron filesystem access so UI code never claims
 * mock data represents real files scanned from disk.
 */
export const mockLibraryAdapter: MediaLibraryService = {
  isDesktopRuntime: false,
  sourceKind: 'mock-preview',
  sourceLabel: 'Preview mock dataset (Electron filesystem not attached)',
  artworkStorageLabel:
    'Stored locally in browser preview storage, separate from audio files.',

  async loadLibrary(): Promise<LibrarySnapshot> {
    return buildLibrarySnapshot(
      MOCK_TRACKS,
      MOCK_VIDEOS,
      MOCK_VIDEO_FOLDERS,
      'mock-preview',
      null,
      MOCK_PLAYLISTS
    );
  },

  async refreshLibrary(): Promise<LibrarySnapshot> {
    return buildLibrarySnapshot(
      MOCK_TRACKS,
      MOCK_VIDEOS,
      MOCK_VIDEO_FOLDERS,
      'mock-preview',
      null
    );
  },

  async scanDirectories(_options?: LibraryScanOptions): Promise<LibraryScanResult> {
    const snapshot = buildLibrarySnapshot(
      MOCK_TRACKS,
      MOCK_VIDEOS,
      MOCK_VIDEO_FOLDERS,
      'mock-preview',
      null
    );
    const inaccessiblePaths = [
      ...snapshot.tracks.filter((t) => !isMediaAvailable(t)).map((t) => t.filePath),
      ...snapshot.videos.filter((v) => !isMediaAvailable(v)).map((v) => v.filePath),
    ];

    return {
      ...snapshot,
      addedCount: 0,
      skippedDuplicates: snapshot.duplicateCount,
      inaccessiblePaths,
    };
  },

  async selectMusicDirectory(): Promise<string | null> {
    return null;
  },

  async selectVideoDirectory(): Promise<string | null> {
    return null;
  },

  async loadCustomArtwork(): Promise<CustomArtworkMap> {
    return readStoredArtworkMap();
  },

  async saveCustomArtwork(input: CustomArtworkSaveInput): Promise<CustomArtworkEntry> {
    const resolvedDataUrl =
      input.dataUrl ??
      (input.bytes ? bytesToDataUrl(input.bytes, input.mimeType) : null);
    if (!resolvedDataUrl) {
      throw new Error('No image data provided for preview artwork storage.');
    }

    const entry: CustomArtworkEntry = {
      albumId: input.albumId,
      dataUrl: resolvedDataUrl,
      mimeType: input.mimeType,
      fileName: input.fileName,
      updatedAt: input.updatedAt,
    };
    const current = readStoredArtworkMap();
    current[entry.albumId] = entry;
    writeStoredArtworkMap(current);
    return entry;
  },

  async removeCustomArtwork(albumId: string): Promise<void> {
    const current = readStoredArtworkMap();
    if (albumId in current) {
      delete current[albumId];
      writeStoredArtworkMap(current);
    }
  },
};
