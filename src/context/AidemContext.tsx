import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_APP_SETTINGS,
  MAX_RECENT_SEARCHES,
  PREFERENCES_STORAGE_KEY,
  RECENT_SEARCHES_STORAGE_KEY,
  SIDEBAR_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from '../constants/defaults';
import { getLibraryService } from '../services/bridge';
import type { PersistedPlaybackState } from '../services/libraryService';
import type {
  AddToPlaylistResult,
  AlbumSummary,
  AppSettings,
  ArtistSummary,
  CustomArtworkMap,
  CustomArtworkSaveInput,
  MediaItem,
  MusicNavigationFilter,
  NavigationRoute,
  PlaybackContextSource,
  Playlist,
  PlaylistItemRef,
  QueueItem,
  RepeatMode,
  ToastVariant,
  Track,
  VideoFolder,
  VideoItem,
} from '../types/media';
import {
  buildAlbumId,
  buildArtistId,
  getAvailabilityLabel,
  isMediaAvailable,
  normalizeAlbumArtist,
  reorderList,
  shuffleArray,
} from '../utils/library';

export interface ToastMessage {
  id: number;
  text: string;
  variant: ToastVariant;
}

interface AidemContextValue {
  route: NavigationRoute;
  setRoute: (route: NavigationRoute) => void;

  sidebarCollapsed: boolean;
  isCompactWindow: boolean;
  effectiveSidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (value: boolean) => void;

  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  globalQuery: string;
  setGlobalQuery: (q: string) => void;
  recentSearches: string[];
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;

  tracks: Track[];
  videos: VideoItem[];
  videoFolders: VideoFolder[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  playlists: Playlist[];
  queue: QueueItem[];

  libraryLoading: boolean;
  libraryError: string | null;
  librarySourceKind: 'mock-preview' | 'electron-local';
  librarySourceLabel: string;
  artworkStorageLabel: string;
  unavailableCount: number;
  duplicateCount: number;
  refreshLibrary: () => Promise<void>;

  // Custom album artwork
  customArtwork: CustomArtworkMap;
  getAlbumArtworkUrl: (albumId: string) => string | undefined;
  getTrackArtworkUrl: (track: Pick<Track, 'album' | 'artist' | 'albumArtist'>) => string | undefined;
  setAlbumArtwork: (entry: CustomArtworkSaveInput) => Promise<boolean>;
  clearAlbumArtwork: (albumId: string) => Promise<boolean>;

  selectedMedia: MediaItem | null;
  playbackContext: PlaybackContextSource;
  selectMedia: (item: MediaItem, context?: PlaybackContextSource) => boolean;
  shuffleAndPlay: (items: MediaItem[], context: PlaybackContextSource) => boolean;
  updateVideoResumePosition: (videoId: string, resumePositionSec: number) => void;

  // Player preview UI preferences (no fake active playback)
  playerExpanded: boolean;
  setPlayerExpanded: (expanded: boolean) => void;
  togglePlayerExpanded: () => void;
  queuePopoutOpen: boolean;
  setQueuePopoutOpen: (open: boolean) => void;
  toggleQueuePopout: () => void;
  playbackSpeed: number;
  setPlaybackSpeed: (speed: number) => void;
  volume: number;
  setVolume: (v: number) => void;
  muted: boolean;
  toggleMute: () => void;
  shuffleEnabled: boolean;
  toggleShuffle: () => void;
  repeatMode: RepeatMode;
  cycleRepeat: () => void;
  notifyPlaybackPending: () => void;

  // Library actions
  toggleFavorite: (trackId: string) => void;
  getMediaById: (id: string) => MediaItem | undefined;
  getAlbumById: (albumId: string) => AlbumSummary | undefined;

  // Playlists CRUD
  activePlaylistId: string | null;
  setActivePlaylistId: (id: string | null) => void;
  createPlaylist: (name: string) => Playlist;
  createPlaylistAndAddItem: (name: string, item: MediaItem) => Playlist;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  addItemToPlaylist: (playlistId: string, item: MediaItem) => AddToPlaylistResult;
  removeItemFromPlaylist: (playlistId: string, itemRefId: string) => void;
  movePlaylistItem: (playlistId: string, itemRefId: string, direction: 'up' | 'down') => void;
  reorderPlaylistItems: (playlistId: string, fromItemId: string, toItemId: string) => void;

  // Queue actions
  addToQueue: (item: MediaItem, section?: 'up-next' | 'play-later') => void;
  removeFromQueue: (queueItemId: string) => void;
  moveQueueItem: (queueItemId: string, direction: 'up' | 'down') => void;
  reorderQueueItems: (fromQueueId: string, toQueueId: string) => void;
  setQueueItemSection: (queueItemId: string, section: 'up-next' | 'play-later') => void;
  clearQueue: () => void;
  saveQueueAsPlaylist: (name: string) => Playlist | null;

  // Settings
  settings: AppSettings;
  updateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  resetSettings: () => void;

  // Cross-page navigation helpers
  pendingFolderId: string | null;
  setPendingFolderId: (id: string | null) => void;
  openVideoFolder: (folderId: string | null) => void;
  openPlaylist: (playlistId: string) => void;
  pendingMusicFilter: MusicNavigationFilter | null;
  setPendingMusicFilter: (filter: MusicNavigationFilter | null) => void;
  openMusicFilter: (filter: MusicNavigationFilter) => void;

  // Toast notifications
  toast: ToastMessage | null;
  showToast: (text: string, variant?: ToastVariant) => void;
  dismissToast: () => void;
}

const AidemContext = createContext<AidemContextValue | null>(null);

const SETTINGS_DEBOUNCE_MS = 300;
const SIDEBAR_DEBOUNCE_MS = 150;
const QUEUE_DEBOUNCE_MS = 250;
const PLAYBACK_DEBOUNCE_MS = 400;
const VIDEO_RESUME_DEBOUNCE_MS = 500;

function createStableId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildPlaylistItemRef(item: MediaItem, addedAt: string): PlaylistItemRef {
  return {
    id: createStableId('pli'),
    mediaId: item.id,
    mediaType: item.type,
    addedAt,
    lastKnownPath: item.filePath,
    lastKnownTitle: item.title,
    lastKnownSubtitle: item.type === 'audio' ? item.artist : item.folderLabel,
  };
}

function loadStoredSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      library: { ...DEFAULT_APP_SETTINGS.library, ...parsed.library },
      appearance: { ...DEFAULT_APP_SETTINGS.appearance, ...parsed.appearance },
      playback: { ...DEFAULT_APP_SETTINGS.playback, ...parsed.playback },
      interaction: { ...DEFAULT_APP_SETTINGS.interaction, ...parsed.interaction },
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

function loadInitialCollapsed(settings: AppSettings): boolean {
  try {
    if (!settings.appearance.rememberSidebarState) {
      return settings.appearance.startCollapsed;
    }
    const raw = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (raw === null) return settings.appearance.startCollapsed;
    return raw === 'true';
  } catch {
    return settings.appearance.startCollapsed;
  }
}

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function serializeQueue(items: QueueItem[]): string {
  return JSON.stringify(items.map((item) => [item.id, item.mediaId, item.mediaType, item.section]));
}

function serializePlayback(state: PersistedPlaybackState): string {
  return JSON.stringify(state);
}

interface DirtySlices {
  settings: boolean;
  sidebar: boolean;
  selection: boolean;
  queue: boolean;
  playbackPrefs: boolean;
  playlists: boolean;
  recentSearches: boolean;
  customArtwork: boolean;
  favoriteOverrides: Map<string, boolean>;
}

export function AidemProvider({ children }: { children: React.ReactNode }) {
  const libraryService = useMemo(() => getLibraryService(), []);
  const persistence = libraryService.persistence;
  const isDesktopPersistence = Boolean(persistence);

  // Parse localStorage preferences once only in browser preview mode
  const initialBootRef = useRef<{ settings: AppSettings; collapsed: boolean } | null>(null);
  if (initialBootRef.current === null) {
    if (isDesktopPersistence) {
      initialBootRef.current = {
        settings: DEFAULT_APP_SETTINGS,
        collapsed: DEFAULT_APP_SETTINGS.appearance.startCollapsed,
      };
    } else {
      const loaded = loadStoredSettings();
      initialBootRef.current = {
        settings: loaded,
        collapsed: loadInitialCollapsed(loaded),
      };
    }
  }

  const [settings, setSettings] = useState<AppSettings>(() => initialBootRef.current!.settings);
  const [route, setRoute] = useState<NavigationRoute>('home');
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(
    () => initialBootRef.current!.collapsed
  );
  // Window breakpoint derived from expanded sidebar (236px) + comfortable content min (~724px)
  const [isCompactWindow, setIsCompactWindow] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 959px)').matches : false
  );
  const effectiveSidebarCollapsed = isCompactWindow || sidebarCollapsed;

  const [searchOpen, setSearchOpenState] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    isDesktopPersistence ? [] : loadRecentSearches()
  );

  const [tracks, setTracks] = useState<Track[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videoFolders, setVideoFolders] = useState<VideoFolder[]>([]);
  const [libraryLoading, setLibraryLoading] = useState<boolean>(true);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [unavailableCount, setUnavailableCount] = useState<number>(0);
  const [duplicateCount, setDuplicateCount] = useState<number>(0);

  const [customArtwork, setCustomArtwork] = useState<CustomArtworkMap>({});
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);

  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [playbackContext, setPlaybackContext] = useState<PlaybackContextSource>({
    kind: 'single',
    label: 'Single song',
  });
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [pendingFolderId, setPendingFolderId] = useState<string | null>(null);
  const [pendingMusicFilter, setPendingMusicFilter] = useState<MusicNavigationFilter | null>(null);

  const [playerExpanded, setPlayerExpandedState] = useState(false);
  const [queuePopoutOpen, setQueuePopoutOpen] = useState(false);
  const [playbackSpeed, setPlaybackSpeedState] = useState<number>(
    () => initialBootRef.current!.settings.playback.defaultPlaybackSpeed
  );

  const [volume, setVolumeState] = useState(72);
  const [muted, setMuted] = useState(false);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');

  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Race-safety & write-deduplication refs for desktop SQLite persistence
  const hydratedRef = useRef<boolean>(false);
  const dirtySlicesRef = useRef<DirtySlices>({
    settings: false,
    sidebar: false,
    selection: false,
    queue: false,
    playbackPrefs: false,
    playlists: false,
    recentSearches: false,
    customArtwork: false,
    favoriteOverrides: new Map<string, boolean>(),
  });
  const recentSearchIdsRef = useRef<Map<string, string>>(new Map());
  const lastPersistedSettingsRef = useRef<string | null>(null);
  const lastPersistedSidebarRef = useRef<boolean | null>(null);
  const lastPersistedQueueRef = useRef<string | null>(null);
  const lastPersistedPlaybackRef = useRef<string | null>(null);
  const resumeTimersRef = useRef<Map<string, number>>(new Map());
  const lastPersistedResumeRef = useRef<Map<string, number>>(new Map());
  const latestTracksRef = useRef<Track[]>([]);
  const latestPlaylistsRef = useRef<Playlist[]>([]);

  latestTracksRef.current = tracks;
  latestPlaylistsRef.current = playlists;

  const showToast = useCallback((text: string, variant: ToastVariant = 'info') => {
    setToast({ id: Date.now(), text, variant });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Clear global search input every time the modal closes
  const setSearchOpen = useCallback((open: boolean) => {
    setSearchOpenState(open);
    if (!open) {
      setGlobalQuery('');
    }
  }, []);

  const handlePersistenceError = useCallback(
    (actionLabel: string, error: unknown) => {
      console.error(`[Aidem Persistence] ${actionLabel}:`, error);
      showToast(
        error instanceof Error
          ? `Could not save ${actionLabel}: ${error.message}`
          : `Could not save ${actionLabel}.`,
        'error'
      );
    },
    [showToast]
  );

  // Apply Tailwind v4 dark class (and persist to localStorage ONLY in browser preview mode)
  useEffect(() => {
    const root = document.documentElement;
    if (settings.appearance.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    if (!isDesktopPersistence) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, settings.appearance.theme);
        localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(settings));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [settings, isDesktopPersistence]);

  // Persist settings to SQLite (debounced, skipped until hydrated and when unchanged)
  useEffect(() => {
    if (!persistence || !hydratedRef.current) return;
    const serialized = JSON.stringify(settings);
    if (serialized === lastPersistedSettingsRef.current) return;

    const timer = window.setTimeout(() => {
      lastPersistedSettingsRef.current = serialized;
      persistence.saveSettings(settings).catch((error) => {
        lastPersistedSettingsRef.current = null;
        handlePersistenceError('settings', error);
      });
    }, SETTINGS_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [settings, persistence, handlePersistenceError]);

  // Persist user's sidebar preference (never overwritten by auto-collapse)
  useEffect(() => {
    if (!isDesktopPersistence) {
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
      } catch {
        // Ignore storage quota errors
      }
      return;
    }

    if (!persistence || !hydratedRef.current) return;
    if (sidebarCollapsed === lastPersistedSidebarRef.current) return;

    const timer = window.setTimeout(() => {
      lastPersistedSidebarRef.current = sidebarCollapsed;
      persistence.saveSidebarCollapsed(sidebarCollapsed).catch((error) => {
        lastPersistedSidebarRef.current = null;
        handlePersistenceError('sidebar preference', error);
      });
    }, SIDEBAR_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [sidebarCollapsed, isDesktopPersistence, persistence, handlePersistenceError]);

  // Single matchMedia listener for automatic sidebar collapse at < 960px window width
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 959px)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsCompactWindow(event.matches);
    };
    setIsCompactWindow(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Persist recent searches to localStorage ONLY in browser preview mode
  useEffect(() => {
    if (isDesktopPersistence) return;
    try {
      localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(recentSearches));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentSearches, isDesktopPersistence]);

  // Persist queue to SQLite (debounced, skipped until hydrated and when unchanged)
  useEffect(() => {
    if (!persistence || !hydratedRef.current) return;
    const serialized = serializeQueue(queue);
    if (serialized === lastPersistedQueueRef.current) return;

    const timer = window.setTimeout(() => {
      lastPersistedQueueRef.current = serialized;
      persistence.replaceQueue(queue).catch((error) => {
        lastPersistedQueueRef.current = null;
        handlePersistenceError('queue', error);
      });
    }, QUEUE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [queue, persistence, handlePersistenceError]);

  // Keep active playback speed synced when defaultPlaybackSpeed changes in Settings
  const prevDefaultSpeedRef = useRef<number>(
    initialBootRef.current.settings.playback.defaultPlaybackSpeed
  );
  useEffect(() => {
    const nextDefault = settings.playback.defaultPlaybackSpeed;
    if (prevDefaultSpeedRef.current !== nextDefault) {
      prevDefaultSpeedRef.current = nextDefault;
      setPlaybackSpeedState(nextDefault);
    }
  }, [settings.playback.defaultPlaybackSpeed]);

  // Persist playback state checkpoints to SQLite (debounced, never per playback tick)
  const selectedMediaForCheckpoint = useMemo<MediaItem | null>(() => {
    if (!selectedMediaId) return null;
    return tracks.find((t) => t.id === selectedMediaId) ?? videos.find((v) => v.id === selectedMediaId) ?? null;
  }, [selectedMediaId, tracks, videos]);

  const currentPlaybackSnapshot = useMemo<PersistedPlaybackState>(
    () => ({
      currentMediaId: selectedMediaForCheckpoint?.id ?? null,
      currentMediaType: selectedMediaForCheckpoint?.type ?? null,
      positionSec:
        selectedMediaForCheckpoint?.type === 'video'
          ? selectedMediaForCheckpoint.resumePositionSec
          : 0,
      volume,
      muted,
      shuffleEnabled,
      repeatMode,
      playbackSpeed,
      context: playbackContext,
    }),
    [selectedMediaForCheckpoint, volume, muted, shuffleEnabled, repeatMode, playbackSpeed, playbackContext]
  );

  const latestPlaybackSnapshotRef = useRef<PersistedPlaybackState>(currentPlaybackSnapshot);
  latestPlaybackSnapshotRef.current = currentPlaybackSnapshot;

  useEffect(() => {
    if (!persistence || !hydratedRef.current) return;
    const serialized = serializePlayback(currentPlaybackSnapshot);
    if (serialized === lastPersistedPlaybackRef.current) return;

    const timer = window.setTimeout(() => {
      lastPersistedPlaybackRef.current = serialized;
      persistence.savePlaybackState(currentPlaybackSnapshot).catch((error) => {
        lastPersistedPlaybackRef.current = null;
        handlePersistenceError('playback state', error);
      });
    }, PLAYBACK_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [currentPlaybackSnapshot, persistence, handlePersistenceError]);

  // Flush final playback checkpoint on window unload (desktop mode) and clear resume timers
  useEffect(() => {
    if (!persistence) return;
    const handleBeforeUnload = () => {
      if (!hydratedRef.current) return;
      const latest = latestPlaybackSnapshotRef.current;
      const serialized = serializePlayback(latest);
      if (serialized !== lastPersistedPlaybackRef.current) {
        lastPersistedPlaybackRef.current = serialized;
        void persistence.savePlaybackState(latest).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      resumeTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      resumeTimersRef.current.clear();
    };
  }, [persistence]);

  // Global Ctrl+K / Cmd+K search shortcut and Escape overlay layering
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpenState((prev) => {
          const next = !prev;
          if (!next) setGlobalQuery('');
          return next;
        });
      } else if (event.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
        } else if (queuePopoutOpen) {
          setQueuePopoutOpen(false);
        } else if (playerExpanded) {
          setPlayerExpandedState(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, queuePopoutOpen, playerExpanded, setSearchOpen]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Initial library & state restoration (race-safe & StrictMode-safe)
  useEffect(() => {
    let active = true;
    setLibraryLoading(true);
    setLibraryError(null);

    if (persistence) {
      persistence
        .loadPersistedState()
        .then((persisted) => {
          if (!active) return;

          const dirty = dirtySlicesRef.current;

          // Merge any favorites toggled before hydration completed
          const hydratedTracks = persisted.snapshot.tracks.map((track) => {
            const override = dirty.favoriteOverrides.get(track.id);
            return override !== undefined ? { ...track, isFavorite: override } : track;
          });
          setTracks(hydratedTracks);
          setVideos(persisted.snapshot.videos);
          setVideoFolders(persisted.snapshot.folders);
          setUnavailableCount(persisted.snapshot.unavailableCount);
          setDuplicateCount(persisted.snapshot.duplicateCount);

          persisted.snapshot.videos.forEach((video) => {
            lastPersistedResumeRef.current.set(video.id, video.resumePositionSec);
          });

          if (!dirty.customArtwork) {
            setCustomArtwork(persisted.customArtwork);
          }

          if (!dirty.playlists) {
            setPlaylists(persisted.playlists);
          }

          if (!dirty.recentSearches) {
            const nextIdMap = new Map<string, string>();
            const nextQueries = persisted.recentSearches.map((entry) => {
              nextIdMap.set(entry.query.trim().toLowerCase(), entry.id);
              return entry.query;
            });
            recentSearchIdsRef.current = nextIdMap;
            setRecentSearches(nextQueries);
          }

          const effectiveSettings = persisted.settings ?? DEFAULT_APP_SETTINGS;
          lastPersistedSettingsRef.current = JSON.stringify(effectiveSettings);
          if (!dirty.settings && persisted.settings) {
            prevDefaultSpeedRef.current = persisted.settings.playback.defaultPlaybackSpeed;
            setSettings(persisted.settings);
          }

          const effectiveSidebar =
            effectiveSettings.appearance.rememberSidebarState && persisted.sidebarCollapsed !== null
              ? persisted.sidebarCollapsed
              : effectiveSettings.appearance.startCollapsed;
          lastPersistedSidebarRef.current = persisted.sidebarCollapsed;
          if (!dirty.sidebar) {
            setSidebarCollapsedState(effectiveSidebar);
          }

          lastPersistedQueueRef.current = serializeQueue(persisted.queue);
          if (!dirty.queue) {
            setQueue(persisted.queue);
          }

          if (persisted.playbackState) {
            const pb = persisted.playbackState;
            lastPersistedPlaybackRef.current = serializePlayback(pb);

            if (!dirty.playbackPrefs) {
              setVolumeState(pb.volume);
              setMuted(pb.muted);
              setShuffleEnabled(pb.shuffleEnabled);
              setRepeatMode(pb.repeatMode);
              setPlaybackSpeedState(pb.playbackSpeed);
            }

            if (!dirty.selection) {
              const targetExists =
                pb.currentMediaId !== null &&
                (hydratedTracks.some((t) => t.id === pb.currentMediaId) ||
                  persisted.snapshot.videos.some((v) => v.id === pb.currentMediaId));
              setSelectedMediaId(targetExists ? pb.currentMediaId : null);
              if (pb.context) {
                setPlaybackContext(pb.context);
              }
            }
          }

          hydratedRef.current = true;
        })
        .catch((err) => {
          if (!active) return;
          setLibraryError(
            err instanceof Error ? err.message : 'Unable to load persisted library from SQLite.'
          );
        })
        .finally(() => {
          if (active) setLibraryLoading(false);
        });

      return () => {
        active = false;
      };
    }

    // Browser preview path using mockLibraryAdapter
    Promise.all([
      libraryService.loadLibrary(),
      libraryService.loadCustomArtwork().catch(() => ({} as CustomArtworkMap)),
    ])
      .then(([snapshot, artworkMap]) => {
        if (!active) return;

        const dirty = dirtySlicesRef.current;

        setTracks(snapshot.tracks);
        setVideos(snapshot.videos);
        setVideoFolders(snapshot.folders);
        setUnavailableCount(snapshot.unavailableCount);
        setDuplicateCount(snapshot.duplicateCount);

        if (!dirty.customArtwork) {
          setCustomArtwork(artworkMap);
        }

        if (snapshot.initialPlaylists && !dirty.playlists) {
          setPlaylists((prev) => (prev.length === 0 ? snapshot.initialPlaylists! : prev));
        }

        if (!dirty.selection) {
          const defaultTrack = snapshot.tracks.find((t) => isMediaAvailable(t));
          if (defaultTrack) {
            const albumArtist = normalizeAlbumArtist(defaultTrack);
            const albumId = buildAlbumId(defaultTrack.album, albumArtist);
            const albumTracks = snapshot.tracks
              .filter(
                (t) =>
                  buildAlbumId(t.album, normalizeAlbumArtist(t)) === albumId &&
                  isMediaAvailable(t)
              )
              .sort((a, b) => a.trackNumber - b.trackNumber);
            const startIdx = albumTracks.findIndex((t) => t.id === defaultTrack.id);
            const remaining = startIdx >= 0 ? albumTracks.slice(startIdx + 1) : [];

            setSelectedMediaId(defaultTrack.id);
            setPlaybackContext({
              kind: 'album',
              albumId,
              artist: albumArtist,
              label: defaultTrack.album,
            });
            if (!dirty.queue) {
              setQueue(
                remaining.map((t, idx) => ({
                  id: `q-alb-${t.id}-${idx}`,
                  mediaId: t.id,
                  mediaType: 'audio' as const,
                  section: 'up-next' as const,
                }))
              );
            }
          } else {
            setSelectedMediaId(null);
            if (!dirty.queue) setQueue([]);
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setLibraryError(
          err instanceof Error ? err.message : 'Unable to load media library.'
        );
      })
      .finally(() => {
        if (active) setLibraryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [libraryService, persistence]);

  const refreshLibrary = useCallback(async () => {
    setLibraryLoading(true);
    setLibraryError(null);
    try {
      const [snapshot, artworkMap] = await Promise.all([
        libraryService.refreshLibrary(),
        libraryService.loadCustomArtwork().catch(() => customArtwork),
      ]);
      setTracks(snapshot.tracks);
      setVideos(snapshot.videos);
      setVideoFolders(snapshot.folders);
      setUnavailableCount(snapshot.unavailableCount);
      setDuplicateCount(snapshot.duplicateCount);
      setCustomArtwork(artworkMap);
      if (snapshot.source === 'electron-local' && snapshot.initialPlaylists) {
        setPlaylists(snapshot.initialPlaylists);
      }
      showToast(
        snapshot.source === 'mock-preview'
          ? 'Refreshed preview dataset. Connect Electron to scan local disk folders.'
          : `Library refreshed (${snapshot.tracks.length} tracks, ${snapshot.videos.length} videos).`,
        'info'
      );
    } catch (err) {
      setLibraryError(
        err instanceof Error ? err.message : 'Unable to refresh media library.'
      );
      showToast('Could not refresh media library.', 'error');
    } finally {
      setLibraryLoading(false);
    }
  }, [libraryService, customArtwork, showToast]);

  const addRecentSearch = useCallback(
    (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      if (!trimmed) return;
      dirtySlicesRef.current.recentSearches = true;
      const normalized = trimmed.toLowerCase();

      setRecentSearches((prev) => {
        const withoutDup = prev.filter((item) => item.toLowerCase() !== normalized);
        return [trimmed, ...withoutDup].slice(0, MAX_RECENT_SEARCHES);
      });

      if (persistence) {
        persistence
          .recordRecentSearch(trimmed, MAX_RECENT_SEARCHES)
          .then((saved) => {
            if (saved) {
              recentSearchIdsRef.current.set(normalized, saved.id);
            }
          })
          .catch((error) => handlePersistenceError('recent search', error));
      }
    },
    [persistence, handlePersistenceError]
  );

  const removeRecentSearch = useCallback(
    (query: string) => {
      const normalized = query.trim().toLowerCase();
      dirtySlicesRef.current.recentSearches = true;
      setRecentSearches((prev) => prev.filter((item) => item.toLowerCase() !== normalized));

      if (persistence) {
        const existingId = recentSearchIdsRef.current.get(normalized);
        if (existingId) {
          recentSearchIdsRef.current.delete(normalized);
          persistence
            .removeRecentSearch(existingId)
            .catch((error) => handlePersistenceError('recent search removal', error));
        }
      }
    },
    [persistence, handlePersistenceError]
  );

  const clearRecentSearches = useCallback(() => {
    dirtySlicesRef.current.recentSearches = true;
    recentSearchIdsRef.current.clear();
    setRecentSearches([]);
    if (persistence) {
      persistence
        .clearRecentSearches()
        .catch((error) => handlePersistenceError('recent searches', error));
    }
  }, [persistence, handlePersistenceError]);

  const toggleSidebar = () => {
    if (isCompactWindow) return;
    dirtySlicesRef.current.sidebar = true;
    setSidebarCollapsedState((prev) => !prev);
  };
  const setSidebarCollapsed = (value: boolean) => {
    dirtySlicesRef.current.sidebar = true;
    setSidebarCollapsedState(value);
  };

  const albums = useMemo<AlbumSummary[]>(() => {
    const map = new Map<string, AlbumSummary>();
    tracks.forEach((track) => {
      const albumArtist = normalizeAlbumArtist(track);
      const id = buildAlbumId(track.album, albumArtist);
      const existing = map.get(id);
      if (existing) {
        existing.trackCount += 1;
        existing.totalDurationSec += track.durationSec;
        if (!existing.artwork && track.artwork) {
          existing.artwork = track.artwork;
        }
        if (Date.parse(track.dateAdded) > Date.parse(existing.dateAdded)) {
          existing.dateAdded = track.dateAdded;
        }
      } else {
        map.set(id, {
          id,
          title: track.album,
          artist: albumArtist,
          year: track.year,
          genre: track.genre,
          trackCount: 1,
          totalDurationSec: track.durationSec,
          artwork: track.artwork,
          dateAdded: track.dateAdded,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title));
  }, [tracks]);

  const artists = useMemo<ArtistSummary[]>(() => {
    const map = new Map<
      string,
      { name: string; albums: Set<string>; tracks: number; genres: Set<string>; artwork?: Track['artwork'] }
    >();
    tracks.forEach((track) => {
      const id = buildArtistId(track.artist);
      const albumId = buildAlbumId(track.album, normalizeAlbumArtist(track));
      const existing = map.get(id);
      if (existing) {
        existing.albums.add(albumId);
        existing.tracks += 1;
        existing.genres.add(track.genre);
        if (!existing.artwork && track.artwork) {
          existing.artwork = track.artwork;
        }
      } else {
        map.set(id, {
          name: track.artist,
          albums: new Set([albumId]),
          tracks: 1,
          genres: new Set([track.genre]),
          artwork: track.artwork,
        });
      }
    });
    return Array.from(map.entries())
      .map(([id, info]) => ({
        id,
        name: info.name,
        albumCount: info.albums.size,
        trackCount: info.tracks,
        genres: Array.from(info.genres),
        artwork: info.artwork,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const getAlbumArtworkUrl = useCallback(
    (albumId: string): string | undefined => customArtwork[albumId]?.dataUrl,
    [customArtwork]
  );

  const getTrackArtworkUrl = useCallback(
    (track: Pick<Track, 'album' | 'artist' | 'albumArtist'>): string | undefined => {
      const albumId = buildAlbumId(track.album, normalizeAlbumArtist(track));
      return customArtwork[albumId]?.dataUrl;
    },
    [customArtwork]
  );

  const setAlbumArtwork = useCallback(
    async (entry: CustomArtworkSaveInput): Promise<boolean> => {
      try {
        dirtySlicesRef.current.customArtwork = true;
        const saved = await libraryService.saveCustomArtwork(entry);
        setCustomArtwork((prev) => ({ ...prev, [saved.albumId]: saved }));
        showToast('Updated album artwork.', 'success');
        return true;
      } catch (err) {
        showToast(
          err instanceof Error
            ? `Could not save custom artwork: ${err.message}`
            : 'Could not save custom artwork.',
          'error'
        );
        return false;
      }
    },
    [libraryService, showToast]
  );

  const clearAlbumArtwork = useCallback(
    async (albumId: string): Promise<boolean> => {
      try {
        dirtySlicesRef.current.customArtwork = true;
        await libraryService.removeCustomArtwork(albumId);
        setCustomArtwork((prev) => {
          const next = { ...prev };
          delete next[albumId];
          return next;
        });
        showToast('Reverted to original album artwork.', 'info');
        return true;
      } catch (err) {
        showToast(
          err instanceof Error
            ? `Could not revert album artwork: ${err.message}`
            : 'Could not revert album artwork.',
          'error'
        );
        return false;
      }
    },
    [libraryService, showToast]
  );

  const getMediaById = useCallback(
    (id: string): MediaItem | undefined =>
      tracks.find((t) => t.id === id) ?? videos.find((v) => v.id === id),
    [tracks, videos]
  );

  const getAlbumById = useCallback(
    (albumId: string): AlbumSummary | undefined => albums.find((a) => a.id === albumId),
    [albums]
  );

  const selectedMedia = selectedMediaForCheckpoint;

  const markLastPlayed = useCallback(
    (item: MediaItem) => {
      if (!persistence) return;
      const timestamp = new Date().toISOString();
      const op =
        item.type === 'audio'
          ? persistence.updateTrackLastPlayed(item.id, timestamp)
          : persistence.updateVideoLastPlayed(item.id, timestamp);
      void op.catch((error) => {
        console.warn('[Aidem Persistence] Could not update lastPlayed:', error);
      });
    },
    [persistence]
  );

  const updateVideoResumePosition = useCallback(
    (videoId: string, resumePositionSec: number) => {
      const clamped = Math.max(0, resumePositionSec);
      setVideos((prev) =>
        prev.map((video) =>
          video.id === videoId ? { ...video, resumePositionSec: clamped } : video
        )
      );

      if (!persistence) return;
      const lastSaved = lastPersistedResumeRef.current.get(videoId) ?? 0;
      if (clamped !== 0 && Math.abs(clamped - lastSaved) < 1) {
        return;
      }

      const existingTimer = resumeTimersRef.current.get(videoId);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }

      const timer = window.setTimeout(() => {
        resumeTimersRef.current.delete(videoId);
        lastPersistedResumeRef.current.set(videoId, clamped);
        persistence.updateVideoResumePosition(videoId, clamped).catch((error) => {
          lastPersistedResumeRef.current.set(videoId, lastSaved);
          console.warn('[Aidem Persistence] Could not save video resume position:', error);
        });
      }, VIDEO_RESUME_DEBOUNCE_MS);

      resumeTimersRef.current.set(videoId, timer);
    },
    [persistence]
  );

  const selectMedia = useCallback(
    (item: MediaItem, context?: PlaybackContextSource): boolean => {
      if (!isMediaAvailable(item)) {
        showToast(
          `Cannot select "${item.title}": ${getAvailabilityLabel(item.availability).toLowerCase()}.`,
          'warning'
        );
        return false;
      }

      dirtySlicesRef.current.selection = true;
      dirtySlicesRef.current.queue = true;
      setSelectedMediaId(item.id);
      const resolvedContext: PlaybackContextSource = context ?? {
        kind: 'single',
        label: item.type === 'video' ? 'Single video' : 'Single song',
      };
      setPlaybackContext(resolvedContext);
      markLastPlayed(item);

      // Synchronize upcoming queue strictly with available media from the active context
      if (resolvedContext.kind === 'playlist') {
        const sourcePlaylist = playlists.find((p) => p.id === resolvedContext.playlistId);
        if (sourcePlaylist) {
          const startIdx = sourcePlaylist.items.findIndex((ref) => ref.mediaId === item.id);
          const remaining = startIdx >= 0 ? sourcePlaylist.items.slice(startIdx + 1) : [];
          setQueue(
            remaining
              .filter((ref) => isMediaAvailable(getMediaById(ref.mediaId)))
              .map((ref) => ({
                id: createStableId('q'),
                mediaId: ref.mediaId,
                mediaType: ref.mediaType,
                section: 'up-next' as const,
              }))
          );
        } else {
          setQueue([]);
        }
        showToast(`Selected "${item.title}" from playlist "${resolvedContext.label}".`, 'info');
        return true;
      }

      if (resolvedContext.kind === 'album' && item.type === 'audio') {
        const targetAlbumId =
          resolvedContext.albumId ??
          buildAlbumId(resolvedContext.label, resolvedContext.artist ?? normalizeAlbumArtist(item));
        const albumTracks = tracks
          .filter(
            (t) =>
              buildAlbumId(t.album, normalizeAlbumArtist(t)) === targetAlbumId &&
              isMediaAvailable(t)
          )
          .sort((a, b) => a.trackNumber - b.trackNumber);
        const startIdx = albumTracks.findIndex((t) => t.id === item.id);
        const remaining = startIdx >= 0 ? albumTracks.slice(startIdx + 1) : [];
        setQueue(
          remaining.map((t) => ({
            id: createStableId('q'),
            mediaId: t.id,
            mediaType: 'audio' as const,
            section: 'up-next' as const,
          }))
        );
        showToast(`Selected "${item.title}" from album "${resolvedContext.label}".`, 'info');
        return true;
      }

      if (resolvedContext.kind === 'artist' && item.type === 'audio') {
        const artistTracks = tracks
          .filter((t) => t.artist === resolvedContext.label && isMediaAvailable(t))
          .sort((a, b) => a.album.localeCompare(b.album) || a.trackNumber - b.trackNumber);
        const startIdx = artistTracks.findIndex((t) => t.id === item.id);
        const remaining = startIdx >= 0 ? artistTracks.slice(startIdx + 1) : [];
        setQueue(
          remaining.map((t) => ({
            id: createStableId('q'),
            mediaId: t.id,
            mediaType: 'audio' as const,
            section: 'up-next' as const,
          }))
        );
        showToast(`Selected "${item.title}" from artist "${resolvedContext.label}".`, 'info');
        return true;
      }

      setQueue([]);
      showToast(`Selected "${item.title}" in player bar preview.`, 'info');
      return true;
    },
    [playlists, tracks, getMediaById, markLastPlayed, showToast]
  );

  const shuffleAndPlay = useCallback(
    (items: MediaItem[], context: PlaybackContextSource): boolean => {
      const playable = items.filter((item) => isMediaAvailable(item));
      if (playable.length === 0) {
        showToast('No available media items to shuffle.', 'warning');
        return false;
      }

      const shuffled = shuffleArray(playable);
      const [first, ...rest] = shuffled;
      dirtySlicesRef.current.selection = true;
      dirtySlicesRef.current.queue = true;
      dirtySlicesRef.current.playbackPrefs = true;
      setShuffleEnabled(true);
      setSelectedMediaId(first.id);
      setPlaybackContext(context);
      markLastPlayed(first);
      setQueue(
        rest.map((item) => ({
          id: createStableId('q'),
          mediaId: item.id,
          mediaType: item.type,
          section: 'up-next' as const,
        }))
      );
      showToast(
        `Shuffled ${playable.length} ${playable.length === 1 ? 'item' : 'items'} from "${context.label}".`,
        'success'
      );
      return true;
    },
    [markLastPlayed, showToast]
  );

  const notifyPlaybackPending = () => {
    showToast('Audio/video playback connects when the mpv engine is integrated.', 'info');
  };

  const setPlayerExpanded = (expanded: boolean) => {
    setPlayerExpandedState(expanded);
    if (!expanded) {
      setQueuePopoutOpen(false);
    }
  };

  const togglePlayerExpanded = () => setPlayerExpanded(!playerExpanded);
  const toggleQueuePopout = () => setQueuePopoutOpen((prev) => !prev);

  const setPlaybackSpeed = (speed: number) => {
    dirtySlicesRef.current.playbackPrefs = true;
    setPlaybackSpeedState(speed);
    showToast(`Playback speed preference set to ${speed}×.`, 'info');
  };

  const setVolume = (nextVolume: number) => {
    dirtySlicesRef.current.playbackPrefs = true;
    setVolumeState(nextVolume);
  };

  const toggleMute = () => {
    dirtySlicesRef.current.playbackPrefs = true;
    setMuted((prev) => !prev);
  };
  const toggleShuffle = () => {
    dirtySlicesRef.current.playbackPrefs = true;
    setShuffleEnabled((prev) => !prev);
  };
  const cycleRepeat = () => {
    dirtySlicesRef.current.playbackPrefs = true;
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'once' : 'off'));
  };

  const toggleFavorite = (trackId: string) => {
    const existing = latestTracksRef.current.find((t) => t.id === trackId);
    if (!existing) return;
    const nextFavorite = !existing.isFavorite;
    dirtySlicesRef.current.favoriteOverrides.set(trackId, nextFavorite);

    setTracks((prev) =>
      prev.map((track) =>
        track.id === trackId ? { ...track, isFavorite: nextFavorite } : track
      )
    );

    if (persistence) {
      persistence.setFavorite('audio', trackId, nextFavorite).catch((error) => {
        dirtySlicesRef.current.favoriteOverrides.delete(trackId);
        setTracks((prev) =>
          prev.map((track) =>
            track.id === trackId ? { ...track, isFavorite: !nextFavorite } : track
          )
        );
        handlePersistenceError('favorite', error);
      });
    }
  };

  const createPlaylist = (name: string): Playlist => {
    const trimmed = name.trim();
    const now = new Date().toISOString();
    const newPlaylist: Playlist = {
      id: createStableId('pl'),
      name: trimmed,
      description: '',
      createdAt: now,
      updatedAt: now,
      items: [],
    };
    dirtySlicesRef.current.playlists = true;
    setPlaylists((prev) => [newPlaylist, ...prev]);

    if (persistence) {
      persistence.createPlaylist(newPlaylist).catch((error) => {
        setPlaylists((prev) => prev.filter((pl) => pl.id !== newPlaylist.id));
        handlePersistenceError('playlist', error);
      });
    }

    showToast(`Created empty playlist "${trimmed}".`, 'success');
    return newPlaylist;
  };

  const createPlaylistAndAddItem = (name: string, item: MediaItem): Playlist => {
    const trimmed = name.trim();
    const now = new Date().toISOString();
    const newPlaylist: Playlist = {
      id: createStableId('pl'),
      name: trimmed,
      description: '',
      createdAt: now,
      updatedAt: now,
      items: [buildPlaylistItemRef(item, now)],
    };
    dirtySlicesRef.current.playlists = true;
    setPlaylists((prev) => [newPlaylist, ...prev]);

    if (persistence) {
      persistence.createPlaylist(newPlaylist).catch((error) => {
        setPlaylists((prev) => prev.filter((pl) => pl.id !== newPlaylist.id));
        handlePersistenceError('playlist', error);
      });
    }

    showToast(`Created "${trimmed}" and added "${item.title}".`, 'success');
    return newPlaylist;
  };

  const renamePlaylist = (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const previous = latestPlaylistsRef.current.find((pl) => pl.id === id);
    dirtySlicesRef.current.playlists = true;
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === id ? { ...pl, name: trimmed, updatedAt: new Date().toISOString() } : pl
      )
    );

    if (persistence) {
      persistence.updatePlaylist(id, { name: trimmed }).catch((error) => {
        if (previous) {
          setPlaylists((prev) => prev.map((pl) => (pl.id === id ? previous : pl)));
        }
        handlePersistenceError('playlist name', error);
      });
    }

    showToast(`Renamed playlist to "${trimmed}".`, 'success');
  };

  const deletePlaylist = (id: string) => {
    const previousList = latestPlaylistsRef.current;
    const target = previousList.find((p) => p.id === id);
    dirtySlicesRef.current.playlists = true;
    setPlaylists((prev) => prev.filter((pl) => pl.id !== id));
    if (activePlaylistId === id) {
      setActivePlaylistId(null);
    }

    if (persistence) {
      persistence.deletePlaylist(id).catch((error) => {
        setPlaylists(previousList);
        handlePersistenceError('playlist deletion', error);
      });
    }

    if (target) {
      showToast(`Deleted playlist "${target.name}".`, 'info');
    }
  };

  const addItemToPlaylist = (playlistId: string, item: MediaItem): AddToPlaylistResult => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) {
      showToast('Could not add item: playlist not found.', 'error');
      return 'error';
    }
    const exists = target.items.some((ref) => ref.mediaId === item.id);
    if (exists) {
      showToast(`"${item.title}" is already in "${target.name}".`, 'warning');
      return 'duplicate';
    }
    try {
      const now = new Date().toISOString();
      const newRef = buildPlaylistItemRef(item, now);
      dirtySlicesRef.current.playlists = true;
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                updatedAt: now,
                items: [...pl.items, newRef],
              }
            : pl
        )
      );

      if (persistence) {
        persistence.addPlaylistItem(playlistId, newRef).catch((error) => {
          setPlaylists((prev) =>
            prev.map((pl) =>
              pl.id === playlistId
                ? { ...pl, items: pl.items.filter((ref) => ref.id !== newRef.id) }
                : pl
            )
          );
          handlePersistenceError('playlist item', error);
        });
      }

      showToast(`Added "${item.title}" to "${target.name}".`, 'success');
      return 'added';
    } catch {
      showToast(`Failed to add "${item.title}" to "${target.name}".`, 'error');
      return 'error';
    }
  };

  const removeItemFromPlaylist = (playlistId: string, itemRefId: string) => {
    const previousPlaylist = latestPlaylistsRef.current.find((pl) => pl.id === playlistId);
    dirtySlicesRef.current.playlists = true;
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              updatedAt: new Date().toISOString(),
              items: pl.items.filter((ref) => ref.id !== itemRefId),
            }
          : pl
      )
    );

    if (persistence) {
      persistence.removePlaylistItem(playlistId, itemRefId).catch((error) => {
        if (previousPlaylist) {
          setPlaylists((prev) =>
            prev.map((pl) => (pl.id === playlistId ? previousPlaylist : pl))
          );
        }
        handlePersistenceError('playlist item removal', error);
      });
    }
  };

  const movePlaylistItem = (
    playlistId: string,
    itemRefId: string,
    direction: 'up' | 'down'
  ) => {
    const previousPlaylist = latestPlaylistsRef.current.find((pl) => pl.id === playlistId);
    if (!previousPlaylist) return;
    const idx = previousPlaylist.items.findIndex((i) => i.id === itemRefId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= previousPlaylist.items.length) return;

    const reordered = reorderList(previousPlaylist.items, idx, targetIdx);
    dirtySlicesRef.current.playlists = true;
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              items: reordered,
              updatedAt: new Date().toISOString(),
            }
          : pl
      )
    );

    if (persistence) {
      persistence
        .reorderPlaylistItems(
          playlistId,
          reordered.map((item) => item.id)
        )
        .catch((error) => {
          setPlaylists((prev) =>
            prev.map((pl) => (pl.id === playlistId ? previousPlaylist : pl))
          );
          handlePersistenceError('playlist order', error);
        });
    }
  };

  const reorderPlaylistItems = (
    playlistId: string,
    fromItemId: string,
    toItemId: string
  ) => {
    if (fromItemId === toItemId) return;
    const previousPlaylist = latestPlaylistsRef.current.find((pl) => pl.id === playlistId);
    if (!previousPlaylist) return;
    const fromIdx = previousPlaylist.items.findIndex((i) => i.id === fromItemId);
    const toIdx = previousPlaylist.items.findIndex((i) => i.id === toItemId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const reordered = reorderList(previousPlaylist.items, fromIdx, toIdx);
    dirtySlicesRef.current.playlists = true;
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              items: reordered,
              updatedAt: new Date().toISOString(),
            }
          : pl
      )
    );

    if (persistence) {
      persistence
        .reorderPlaylistItems(
          playlistId,
          reordered.map((item) => item.id)
        )
        .catch((error) => {
          setPlaylists((prev) =>
            prev.map((pl) => (pl.id === playlistId ? previousPlaylist : pl))
          );
          handlePersistenceError('playlist order', error);
        });
    }
  };

  const addToQueue = (item: MediaItem, section: 'up-next' | 'play-later' = 'up-next') => {
    if (!isMediaAvailable(item)) {
      showToast(
        `Cannot queue "${item.title}": ${getAvailabilityLabel(item.availability).toLowerCase()}.`,
        'warning'
      );
      return;
    }

    dirtySlicesRef.current.queue = true;
    const newItem: QueueItem = {
      id: createStableId('q'),
      mediaId: item.id,
      mediaType: item.type,
      section,
    };
    setQueue((prev) => {
      if (section === 'up-next') {
        const lastUpNextIdx = prev.reduce(
          (acc, cur, idx) => (cur.section === 'up-next' ? idx : acc),
          -1
        );
        const next = [...prev];
        next.splice(lastUpNextIdx + 1, 0, newItem);
        return next;
      }
      return [...prev, newItem];
    });
    showToast(
      `Added "${item.title}" to ${section === 'up-next' ? 'Up Next' : 'Play Later'}.`,
      'success'
    );
  };

  const removeFromQueue = (queueItemId: string) => {
    dirtySlicesRef.current.queue = true;
    setQueue((prev) => prev.filter((item) => item.id !== queueItemId));
  };

  const moveQueueItem = (queueItemId: string, direction: 'up' | 'down') => {
    dirtySlicesRef.current.queue = true;
    setQueue((prev) => {
      const idx = prev.findIndex((i) => i.id === queueItemId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      if (prev[idx].section !== prev[targetIdx].section) return prev;
      return reorderList(prev, idx, targetIdx);
    });
  };

  const reorderQueueItems = (fromQueueId: string, toQueueId: string) => {
    if (fromQueueId === toQueueId) return;
    dirtySlicesRef.current.queue = true;
    setQueue((prev) => {
      const fromIdx = prev.findIndex((i) => i.id === fromQueueId);
      const toIdx = prev.findIndex((i) => i.id === toQueueId);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
      if (prev[fromIdx].section !== prev[toIdx].section) return prev;
      return reorderList(prev, fromIdx, toIdx);
    });
  };

  const setQueueItemSection = (queueItemId: string, section: 'up-next' | 'play-later') => {
    dirtySlicesRef.current.queue = true;
    setQueue((prev) =>
      prev.map((item) => (item.id === queueItemId ? { ...item, section } : item))
    );
  };

  const clearQueue = () => {
    dirtySlicesRef.current.queue = true;
    setQueue([]);
    showToast('Cleared play queue.', 'info');
  };

  const saveQueueAsPlaylist = (name: string): Playlist | null => {
    if (queue.length === 0) return null;
    const trimmed = name.trim();
    if (!trimmed) return null;
    const now = new Date().toISOString();
    const newPlaylist: Playlist = {
      id: createStableId('pl'),
      name: trimmed,
      description: 'Saved from play queue.',
      createdAt: now,
      updatedAt: now,
      items: queue.map((q) => {
        const media = getMediaById(q.mediaId);
        return {
          id: createStableId('pli'),
          mediaId: q.mediaId,
          mediaType: q.mediaType,
          addedAt: now,
          lastKnownPath: media?.filePath,
          lastKnownTitle: media?.title,
          lastKnownSubtitle: media
            ? media.type === 'audio'
              ? media.artist
              : media.folderLabel
            : undefined,
        };
      }),
    };
    dirtySlicesRef.current.playlists = true;
    setPlaylists((prev) => [newPlaylist, ...prev]);

    if (persistence) {
      persistence.createPlaylist(newPlaylist).catch((error) => {
        setPlaylists((prev) => prev.filter((pl) => pl.id !== newPlaylist.id));
        handlePersistenceError('playlist', error);
      });
    }

    showToast(`Saved ${queue.length} items to "${trimmed}".`, 'success');
    return newPlaylist;
  };

  const updateSettings = (updater: (prev: AppSettings) => AppSettings) => {
    dirtySlicesRef.current.settings = true;
    setSettings((prev) => updater(prev));
  };

  const resetSettings = () => {
    dirtySlicesRef.current.settings = true;
    dirtySlicesRef.current.playbackPrefs = true;
    setSettings(DEFAULT_APP_SETTINGS);
    setPlaybackSpeedState(DEFAULT_APP_SETTINGS.playback.defaultPlaybackSpeed);
    showToast('Reset preferences to defaults.', 'info');
  };

  const openVideoFolder = (folderId: string | null) => {
    setPendingFolderId(folderId);
    setRoute('videos');
  };

  const openPlaylist = (playlistId: string) => {
    setActivePlaylistId(playlistId);
    setRoute('playlists');
  };

  const openMusicFilter = (filter: MusicNavigationFilter) => {
    setPendingMusicFilter(filter);
    setRoute('music');
  };

  const value: AidemContextValue = {
    route,
    setRoute,
    sidebarCollapsed,
    isCompactWindow,
    effectiveSidebarCollapsed,
    toggleSidebar,
    setSidebarCollapsed,
    searchOpen,
    setSearchOpen,
    globalQuery,
    setGlobalQuery,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    tracks,
    videos,
    videoFolders,
    albums,
    artists,
    playlists,
    queue,
    libraryLoading,
    libraryError,
    librarySourceKind: libraryService.sourceKind,
    librarySourceLabel: libraryService.sourceLabel,
    artworkStorageLabel: libraryService.artworkStorageLabel,
    unavailableCount,
    duplicateCount,
    refreshLibrary,
    customArtwork,
    getAlbumArtworkUrl,
    getTrackArtworkUrl,
    setAlbumArtwork,
    clearAlbumArtwork,
    selectedMedia,
    playbackContext,
    selectMedia,
    shuffleAndPlay,
    updateVideoResumePosition,
    playerExpanded,
    setPlayerExpanded,
    togglePlayerExpanded,
    queuePopoutOpen,
    setQueuePopoutOpen,
    toggleQueuePopout,
    playbackSpeed,
    setPlaybackSpeed,
    volume,
    setVolume,
    muted,
    toggleMute,
    shuffleEnabled,
    toggleShuffle,
    repeatMode,
    cycleRepeat,
    notifyPlaybackPending,
    toggleFavorite,
    getMediaById,
    getAlbumById,
    activePlaylistId,
    setActivePlaylistId,
    createPlaylist,
    createPlaylistAndAddItem,
    renamePlaylist,
    deletePlaylist,
    addItemToPlaylist,
    removeItemFromPlaylist,
    movePlaylistItem,
    reorderPlaylistItems,
    addToQueue,
    removeFromQueue,
    moveQueueItem,
    reorderQueueItems,
    setQueueItemSection,
    clearQueue,
    saveQueueAsPlaylist,
    settings,
    updateSettings,
    resetSettings,
    pendingFolderId,
    setPendingFolderId,
    openVideoFolder,
    openPlaylist,
    pendingMusicFilter,
    setPendingMusicFilter,
    openMusicFilter,
    toast,
    showToast,
    dismissToast,
  };

  return <AidemContext.Provider value={value}>{children}</AidemContext.Provider>;
}

export function useAidem(): AidemContextValue {
  const ctx = useContext(AidemContext);
  if (!ctx) {
    throw new Error('useAidem must be used within AidemProvider');
  }
  return ctx;
}
