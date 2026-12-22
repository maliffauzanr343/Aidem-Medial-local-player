import type { AppSettings } from '../types/media';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  library: {
    musicDirectory: 'D:\\Media\\Music',
    videoDirectory: 'D:\\Media\\Videos',
    scanSubfolders: true,
    watchFolders: true,
    autoExtractMetadata: true,
  },
  appearance: {
    theme: 'dark',
    language: 'en',
    rememberSidebarState: true,
    startCollapsed: false,
  },
  playback: {
    autoResizeRatio: 'fit',
    volumeBoostPercent: 100,
    rewindDurationSec: 10,
    fastForwardDurationSec: 10,
    defaultPlaybackSpeed: 1,
    subtitleLanguage: 'English',
    subtitleFontScale: 'medium',
  },
  interaction: {
    onScreenControls: true,
    swipeToSeek: true,
    swipeToAdjustVolume: true,
    scrollToSeek: true,
    doubleClickFullscreen: true,
    controlAutoHideSec: 3,
  },
};

export const PREFERENCES_STORAGE_KEY = 'aidem:ui-preferences:v1';
export const SIDEBAR_STORAGE_KEY = 'aidem:sidebar-collapsed:v1';
export const THEME_STORAGE_KEY = 'aidem:theme:v1';
export const CUSTOM_ARTWORK_STORAGE_KEY = 'aidem:custom-album-artwork:v1';
export const RECENT_SEARCHES_STORAGE_KEY = 'aidem:recent-searches:v1';
export const MAX_RECENT_SEARCHES = 10;
