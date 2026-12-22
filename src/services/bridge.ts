import {
  PREFERENCES_STORAGE_KEY,
  SIDEBAR_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from '../constants/defaults';
import type { AidemIPCBridge } from '../types/media';
import { createElectronLibraryAdapter } from './electronLibraryAdapter';
import type { MediaLibraryService } from './libraryService';
import { mockLibraryAdapter } from './mockLibraryAdapter';

declare global {
  interface Window {
    aidemAPI?: AidemIPCBridge;
  }
}

/**
 * Abstraction layer between React renderer and the Electron main process.
 * In web preview, no Node.js filesystem, SQLite database, or mpv engine is attached.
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
 * Returns the Electron SQLite-backed library service when running inside the desktop shell,
 * or the clearly separated mock adapter during web preview/development.
 */
export function getLibraryService(): MediaLibraryService {
  const bridge = getAidemBridge();

  if (bridge.isDesktopRuntime && bridge.db) {
    return createElectronLibraryAdapter(bridge.db);
  }

  return mockLibraryAdapter;
}

export { PREFERENCES_STORAGE_KEY, SIDEBAR_STORAGE_KEY, THEME_STORAGE_KEY };
