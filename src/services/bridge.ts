import {
  PREFERENCES_STORAGE_KEY,
  SIDEBAR_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from '../constants/defaults';
import type {
  AidemIPCBridge,
  CustomArtworkEntry,
  CustomArtworkMap,
  LibraryScanResult,
  LibrarySnapshot,
} from '../types/media';
import type { LibraryScanOptions, MediaLibraryService } from './libraryService';
import { mockLibraryAdapter } from './mockLibraryAdapter';

declare global {
  interface Window {
    aidemAPI?: AidemIPCBridge;
  }
}

/**
 * Abstraction layer between React renderer and the future Electron main process.
 * In web preview, no Node.js filesystem or mpv engine is attached.
 */
export function getAidemBridge(): AidemIPCBridge {
  if (typeof window !== 'undefined' && window.aidemAPI) {
    return window.aidemAPI;
  }

  return {
    isDesktopRuntime: false,
    runtimeLabel: 'UI Preview (Desktop bridge not attached)',
  };
}

/**
 * Returns the Electron IPC library service when running inside the desktop shell,
 * or the clearly separated mock adapter during web preview/development.
 */
export function getLibraryService(): MediaLibraryService {
  const bridge = getAidemBridge();

  if (bridge.isDesktopRuntime && bridge.refreshLibrary && bridge.scanLibrary) {
    const refreshFn = bridge.refreshLibrary;
    const scanFn = bridge.scanLibrary;

    return {
      isDesktopRuntime: true,
      sourceKind: 'electron-local',
      sourceLabel: 'Local filesystem via Electron',
      artworkStorageLabel:
        'Stored in Aidem application data via Electron, separate from audio files.',
      loadLibrary: (): Promise<LibrarySnapshot> => refreshFn(),
      refreshLibrary: (): Promise<LibrarySnapshot> => refreshFn(),
      scanDirectories: (options?: LibraryScanOptions): Promise<LibraryScanResult> =>
        scanFn('all', {
          music: options?.musicDirectory,
          video: options?.videoDirectory,
          scanSubfolders: options?.scanSubfolders,
        }),
      selectMusicDirectory: async (): Promise<string | null> =>
        bridge.selectDirectory ? bridge.selectDirectory('music') : null,
      selectVideoDirectory: async (): Promise<string | null> =>
        bridge.selectDirectory ? bridge.selectDirectory('video') : null,
      loadCustomArtwork: async (): Promise<CustomArtworkMap> =>
        bridge.loadCustomArtwork ? bridge.loadCustomArtwork() : {},
      saveCustomArtwork: async (entry: CustomArtworkEntry): Promise<void> => {
        if (bridge.saveCustomArtwork) {
          await bridge.saveCustomArtwork(entry);
        } else {
          throw new Error('Desktop custom artwork storage IPC is not connected yet.');
        }
      },
      removeCustomArtwork: async (albumId: string): Promise<void> => {
        if (bridge.removeCustomArtwork) {
          await bridge.removeCustomArtwork(albumId);
        } else {
          throw new Error('Desktop custom artwork storage IPC is not connected yet.');
        }
      },
    };
  }

  return mockLibraryAdapter;
}

export { PREFERENCES_STORAGE_KEY, SIDEBAR_STORAGE_KEY, THEME_STORAGE_KEY };
