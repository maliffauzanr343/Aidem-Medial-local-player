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
import type {
  AddToPlaylistResult,
  AlbumSummary,
  AppSettings,
  ArtistSummary,
  CustomArtworkEntry,
  CustomArtworkMap,
  MediaItem,
  MusicNavigationFilter,
  NavigationRoute,
  PlaybackContextSource,
  Playlist,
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
  setAlbumArtwork: (entry: CustomArtworkEntry) => Promise<boolean>;
  clearAlbumArtwork: (albumId: string) => Promise<boolean>;

  selectedMedia: MediaItem | null;
  playbackContext: PlaybackContextSource;
  selectMedia: (item: MediaItem, context?: PlaybackContextSource) => boolean;
  shuffleAndPlay: (items: MediaItem[], context: PlaybackContextSource) => boolean;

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

export function AidemProvider({ children }: { children: React.ReactNode }) {
  // Parse stored preferences once on initial mount
  const initialBootRef = useRef<{ settings: AppSettings; collapsed: boolean } | null>(null);
  if (initialBootRef.current === null) {
    const loaded = loadStoredSettings();
    initialBootRef.current = {
      settings: loaded,
      collapsed: loadInitialCollapsed(loaded),
    };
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
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());

  const libraryService = useMemo(() => getLibraryService(), []);
  const hasUserSelectedRef = useRef(false);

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

  const [volume, setVolume] = useState(72);
  const [muted, setMuted] = useState(false);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');

  const [toast, setToast] = useState<ToastMessage | null>(null);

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

  // Apply Tailwind v4 dark class and persist preferences
  useEffect(() => {
    const root = document.documentElement;
    if (settings.appearance.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, settings.appearance.theme);
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Persist user's sidebar preference (never overwritten by auto-collapse)
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore storage quota errors
    }
  }, [sidebarCollapsed]);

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

  // Persist recent searches
  useEffect(() => {
    try {
      localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(recentSearches));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentSearches]);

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

  // Initial library & custom artwork load (race-safe: never overwrites early user selection)
  useEffect(() => {
    let active = true;
    setLibraryLoading(true);
    setLibraryError(null);

    Promise.all([
      libraryService.loadLibrary(),
      libraryService.loadCustomArtwork().catch(() => ({} as CustomArtworkMap)),
    ])
      .then(([snapshot, artworkMap]) => {
        if (!active) return;

        setTracks(snapshot.tracks);
        setVideos(snapshot.videos);
        setVideoFolders(snapshot.folders);
        setUnavailableCount(snapshot.unavailableCount);
        setDuplicateCount(snapshot.duplicateCount);
        setCustomArtwork(artworkMap);

        if (snapshot.initialPlaylists) {
          setPlaylists((prev) => (prev.length === 0 ? snapshot.initialPlaylists! : prev));
        }

        // Only apply default selection if user has not already selected media
        if (!hasUserSelectedRef.current) {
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
            setQueue(
              remaining.map((t, idx) => ({
                id: `q-alb-${t.id}-${idx}`,
                mediaId: t.id,
                mediaType: 'audio' as const,
                section: 'up-next' as const,
              }))
            );
          } else {
            setSelectedMediaId(null);
            setQueue([]);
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
  }, [libraryService]);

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
      // Preserve custom artwork associations across refreshes
      setCustomArtwork(artworkMap);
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

  const addRecentSearch = useCallback((rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => {
      const normalized = trimmed.toLowerCase();
      // Avoid consecutive duplicate queries and keep latest entry at top
      const withoutDup = prev.filter((item) => item.toLowerCase() !== normalized);
      return [trimmed, ...withoutDup].slice(0, MAX_RECENT_SEARCHES);
    });
  }, []);

  const removeRecentSearch = useCallback((query: string) => {
    const normalized = query.trim().toLowerCase();
    setRecentSearches((prev) => prev.filter((item) => item.toLowerCase() !== normalized));
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const toggleSidebar = () => {
    if (isCompactWindow) return;
    setSidebarCollapsedState((prev) => !prev);
  };
  const setSidebarCollapsed = (value: boolean) => setSidebarCollapsedState(value);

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
    async (entry: CustomArtworkEntry): Promise<boolean> => {
      try {
        await libraryService.saveCustomArtwork(entry);
        setCustomArtwork((prev) => ({ ...prev, [entry.albumId]: entry }));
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

  const selectedMedia = useMemo<MediaItem | null>(() => {
    if (!selectedMediaId) return null;
    return tracks.find((t) => t.id === selectedMediaId) ?? videos.find((v) => v.id === selectedMediaId) ?? null;
  }, [selectedMediaId, tracks, videos]);

  const selectMedia = useCallback(
    (item: MediaItem, context?: PlaybackContextSource): boolean => {
      if (!isMediaAvailable(item)) {
        showToast(
          `Cannot select "${item.title}": ${getAvailabilityLabel(item.availability).toLowerCase()}.`,
          'warning'
        );
        return false;
      }

      hasUserSelectedRef.current = true;
      setSelectedMediaId(item.id);
      const resolvedContext: PlaybackContextSource = context ?? {
        kind: 'single',
        label: item.type === 'video' ? 'Single video' : 'Single song',
      };
      setPlaybackContext(resolvedContext);

      // Synchronize upcoming queue strictly with available media from the active context
      if (resolvedContext.kind === 'playlist') {
        const sourcePlaylist = playlists.find((p) => p.id === resolvedContext.playlistId);
        if (sourcePlaylist) {
          const startIdx = sourcePlaylist.items.findIndex((ref) => ref.mediaId === item.id);
          const remaining = startIdx >= 0 ? sourcePlaylist.items.slice(startIdx + 1) : [];
          setQueue(
            remaining
              .filter((ref) => isMediaAvailable(getMediaById(ref.mediaId)))
              .map((ref, idx) => ({
                id: `q-pl-${ref.id}-${idx}`,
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
          remaining.map((t, idx) => ({
            id: `q-alb-${t.id}-${idx}`,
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
          remaining.map((t, idx) => ({
            id: `q-art-${t.id}-${idx}`,
            mediaId: t.id,
            mediaType: 'audio' as const,
            section: 'up-next' as const,
          }))
        );
        showToast(`Selected "${item.title}" from artist "${resolvedContext.label}".`, 'info');
        return true;
      }

      // Individual song or video — no fabricated upcoming items
      setQueue([]);
      showToast(`Selected "${item.title}" in player bar preview.`, 'info');
      return true;
    },
    [playlists, tracks, getMediaById, showToast]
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
      hasUserSelectedRef.current = true;
      setShuffleEnabled(true);
      setSelectedMediaId(first.id);
      setPlaybackContext(context);
      setQueue(
        rest.map((item, idx) => ({
          id: `q-shf-${item.id}-${Date.now()}-${idx}`,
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
    [showToast]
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
    setPlaybackSpeedState(speed);
    showToast(`Playback speed preference set to ${speed}×.`, 'info');
  };

  const toggleMute = () => setMuted((prev) => !prev);
  const toggleShuffle = () => setShuffleEnabled((prev) => !prev);
  const cycleRepeat = () => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'once' : 'off'));
  };

  const toggleFavorite = (trackId: string) => {
    setTracks((prev) =>
      prev.map((track) =>
        track.id === trackId ? { ...track, isFavorite: !track.isFavorite } : track
      )
    );
  };

  const createPlaylist = (name: string): Playlist => {
    const trimmed = name.trim();
    const now = new Date().toISOString();
    const newPlaylist: Playlist = {
      id: `pl-${Date.now()}`,
      name: trimmed,
      description: '',
      createdAt: now,
      updatedAt: now,
      items: [],
    };
    setPlaylists((prev) => [newPlaylist, ...prev]);
    showToast(`Created empty playlist "${trimmed}".`, 'success');
    return newPlaylist;
  };

  const createPlaylistAndAddItem = (name: string, item: MediaItem): Playlist => {
    const trimmed = name.trim();
    const now = new Date().toISOString();
    const newPlaylist: Playlist = {
      id: `pl-${Date.now()}`,
      name: trimmed,
      description: '',
      createdAt: now,
      updatedAt: now,
      items: [
        {
          id: `pli-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          mediaId: item.id,
          mediaType: item.type,
          addedAt: now,
        },
      ],
    };
    setPlaylists((prev) => [newPlaylist, ...prev]);
    showToast(`Created "${trimmed}" and added "${item.title}".`, 'success');
    return newPlaylist;
  };

  const renamePlaylist = (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === id ? { ...pl, name: trimmed, updatedAt: new Date().toISOString() } : pl
      )
    );
    showToast(`Renamed playlist to "${trimmed}".`, 'success');
  };

  const deletePlaylist = (id: string) => {
    const target = playlists.find((p) => p.id === id);
    setPlaylists((prev) => prev.filter((pl) => pl.id !== id));
    if (activePlaylistId === id) {
      setActivePlaylistId(null);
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
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                updatedAt: new Date().toISOString(),
                items: [
                  ...pl.items,
                  {
                    id: `pli-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    mediaId: item.id,
                    mediaType: item.type,
                    addedAt: new Date().toISOString(),
                  },
                ],
              }
            : pl
        )
      );
      showToast(`Added "${item.title}" to "${target.name}".`, 'success');
      return 'added';
    } catch {
      showToast(`Failed to add "${item.title}" to "${target.name}".`, 'error');
      return 'error';
    }
  };

  const removeItemFromPlaylist = (playlistId: string, itemRefId: string) => {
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
  };

  const movePlaylistItem = (
    playlistId: string,
    itemRefId: string,
    direction: 'up' | 'down'
  ) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const idx = pl.items.findIndex((i) => i.id === itemRefId);
        if (idx === -1) return pl;
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= pl.items.length) return pl;
        return {
          ...pl,
          items: reorderList(pl.items, idx, targetIdx),
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const reorderPlaylistItems = (
    playlistId: string,
    fromItemId: string,
    toItemId: string
  ) => {
    if (fromItemId === toItemId) return;
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const fromIdx = pl.items.findIndex((i) => i.id === fromItemId);
        const toIdx = pl.items.findIndex((i) => i.id === toItemId);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return pl;
        return {
          ...pl,
          items: reorderList(pl.items, fromIdx, toIdx),
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const addToQueue = (item: MediaItem, section: 'up-next' | 'play-later' = 'up-next') => {
    if (!isMediaAvailable(item)) {
      showToast(
        `Cannot queue "${item.title}": ${getAvailabilityLabel(item.availability).toLowerCase()}.`,
        'warning'
      );
      return;
    }

    const newItem: QueueItem = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
    setQueue((prev) => prev.filter((item) => item.id !== queueItemId));
  };

  const moveQueueItem = (queueItemId: string, direction: 'up' | 'down') => {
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
    setQueue((prev) => {
      const fromIdx = prev.findIndex((i) => i.id === fromQueueId);
      const toIdx = prev.findIndex((i) => i.id === toQueueId);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
      // Keep drag reordering scoped within the same section
      if (prev[fromIdx].section !== prev[toIdx].section) return prev;
      return reorderList(prev, fromIdx, toIdx);
    });
  };

  const setQueueItemSection = (queueItemId: string, section: 'up-next' | 'play-later') => {
    setQueue((prev) =>
      prev.map((item) => (item.id === queueItemId ? { ...item, section } : item))
    );
  };

  const clearQueue = () => {
    setQueue([]);
    showToast('Cleared play queue.', 'info');
  };

  const saveQueueAsPlaylist = (name: string): Playlist | null => {
    if (queue.length === 0) return null;
    const trimmed = name.trim();
    if (!trimmed) return null;
    const now = new Date().toISOString();
    const newPlaylist: Playlist = {
      id: `pl-${Date.now()}`,
      name: trimmed,
      description: 'Saved from play queue.',
      createdAt: now,
      updatedAt: now,
      items: queue.map((q, index) => ({
        id: `pli-${Date.now()}-${index}`,
        mediaId: q.mediaId,
        mediaType: q.mediaType,
        addedAt: now,
      })),
    };
    setPlaylists((prev) => [newPlaylist, ...prev]);
    showToast(`Saved ${queue.length} items to "${trimmed}".`, 'success');
    return newPlaylist;
  };

  const updateSettings = (updater: (prev: AppSettings) => AppSettings) => {
    setSettings((prev) => updater(prev));
  };

  const resetSettings = () => {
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
