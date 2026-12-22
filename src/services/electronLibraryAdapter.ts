import type {
  MediaFolderRecord,
  PlaybackContextData,
  PlaybackStateRecord,
  PlaylistItemRecord,
  PlaylistRecord,
  QueueItemRecord,
  StoredArtworkDTO,
  TrackRecord,
  VideoRecord,
} from '../../electron/ipc/contracts';
import { DEFAULT_APP_SETTINGS } from '../constants/defaults';
import type {
  AidemDesktopDatabaseAPI,
  AppSettings,
  AudioTrack,
  CustomArtworkEntry,
  CustomArtworkMap,
  CustomArtworkSaveInput,
  IpcResult,
  LibraryScanResult,
  LibrarySnapshot,
  MediaAvailability,
  MediaFolder,
  PlaybackContextSource,
  Playlist,
  PlaylistItemRef,
  QueueItem,
  Video,
} from '../types/media';
import {
  buildLibrarySnapshot,
  type AidemPersistenceAPI,
  type LibraryScanOptions,
  type MediaLibraryService,
  type PersistedAppState,
  type PersistedPlaybackState,
} from './libraryService';

export const SETTINGS_STORAGE_KEY_SQLITE = 'app.settings';
export const SIDEBAR_STORAGE_KEY_SQLITE = 'ui.sidebarCollapsed';

function unwrapResult<T>(result: IpcResult<T>, context: string): T {
  if (!result.ok) {
    throw new Error(`${context}: ${result.error.message}`);
  }
  return result.data;
}

function mapAudioFormat(format: TrackRecord['format']): AudioTrack['format'] {
  switch (format) {
    case 'FLAC':
    case 'MP3':
    case 'M4A':
    case 'WAV':
    case 'OPUS':
      return format;
    case 'AAC':
      return 'M4A';
    case 'OGG':
      return 'OPUS';
    default:
      return 'MP3';
  }
}

function mapVideoFormat(format: VideoRecord['format']): Video['format'] {
  switch (format) {
    case 'MKV':
    case 'MP4':
    case 'WEBM':
    case 'MOV':
      return format;
    default:
      return 'MP4';
  }
}

function mapVideoResolution(resolution: string): Video['resolution'] {
  if (resolution === '4K' || resolution === '1440p' || resolution === '1080p' || resolution === '720p') {
    return resolution;
  }
  return '1080p';
}

function mapVideoCodec(codec: string): Video['codec'] {
  if (codec === 'HEVC' || codec === 'H.264' || codec === 'AV1' || codec === 'VP9') {
    return codec;
  }
  return 'H.264';
}

function mapFolderFromRecord(record: MediaFolderRecord): MediaFolder {
  return {
    id: record.id,
    name: record.name,
    path: record.path,
    parentId: record.parentId,
    mediaType: record.mediaType === 'mixed' ? undefined : record.mediaType,
    dateModified: record.dateModified,
    coverArtwork: record.coverArtwork ?? undefined,
  };
}

function mapFolderToRecord(folder: MediaFolder): MediaFolderRecord {
  return {
    id: folder.id,
    name: folder.name,
    path: folder.path,
    parentId: folder.parentId,
    mediaType: folder.mediaType ?? 'mixed',
    isRoot: folder.parentId === null,
    dateModified: folder.dateModified,
    coverArtwork: folder.coverArtwork ?? null,
  };
}

function mapTrackFromRecord(record: TrackRecord, favoriteAudioIds: Set<string>): AudioTrack {
  return {
    type: 'audio',
    id: record.id,
    filePath: record.filePath,
    title: record.title,
    artist: record.artist,
    album: record.album,
    albumArtist: record.albumArtist ?? undefined,
    year: record.year,
    genre: record.genre,
    trackNumber: record.trackNumber,
    format: mapAudioFormat(record.format),
    bitrateKbps: record.bitrateKbps,
    sampleRateHz: record.sampleRateHz,
    durationSec: record.durationSec,
    fileSizeBytes: record.fileSizeBytes,
    availability: record.availability,
    artwork: record.artworkPalette ?? undefined,
    dateAdded: record.dateAdded,
    lastPlayed: record.lastPlayed ?? undefined,
    isFavorite: favoriteAudioIds.has(record.id),
  };
}

function mapTrackToRecord(track: AudioTrack): TrackRecord {
  return {
    id: track.id,
    filePath: track.filePath,
    folderId: null,
    title: track.title,
    artist: track.artist,
    album: track.album,
    albumArtist: track.albumArtist ?? null,
    year: track.year,
    genre: track.genre,
    trackNumber: track.trackNumber,
    format: track.format,
    bitrateKbps: track.bitrateKbps,
    sampleRateHz: track.sampleRateHz,
    durationSec: track.durationSec,
    fileSizeBytes: track.fileSizeBytes,
    availability: track.availability ?? 'available',
    artworkRef: null,
    artworkPalette: track.artwork ?? null,
    dateAdded: track.dateAdded,
    lastPlayed: track.lastPlayed ?? null,
  };
}

function mapVideoFromRecord(record: VideoRecord): Video {
  return {
    type: 'video',
    id: record.id,
    filePath: record.filePath,
    folderId: record.folderId,
    folderLabel: record.folderLabel,
    title: record.title,
    durationSec: record.durationSec,
    fileSizeBytes: record.fileSizeBytes,
    resumePositionSec: record.resumePositionSec,
    resolution: mapVideoResolution(record.resolution),
    codec: mapVideoCodec(record.codec),
    format: mapVideoFormat(record.format),
    hasSubtitles: record.hasSubtitles,
    subtitleLanguages: record.subtitleLanguages,
    availability: record.availability,
    artwork: record.artworkPalette ?? undefined,
    dateAdded: record.dateAdded,
    lastPlayed: record.lastPlayed ?? undefined,
  };
}

function mapVideoToRecord(video: Video): VideoRecord {
  return {
    id: video.id,
    filePath: video.filePath,
    folderId: video.folderId,
    folderLabel: video.folderLabel,
    title: video.title,
    durationSec: video.durationSec,
    fileSizeBytes: video.fileSizeBytes,
    resumePositionSec: video.resumePositionSec,
    resolution: video.resolution,
    codec: video.codec,
    format: video.format,
    hasSubtitles: video.hasSubtitles,
    subtitleLanguages: video.subtitleLanguages,
    availability: video.availability ?? 'available',
    artworkRef: null,
    artworkPalette: video.artwork ?? null,
    dateAdded: video.dateAdded,
    lastPlayed: video.lastPlayed ?? null,
  };
}

function mapPlaylistItemFromRecord(record: PlaylistItemRecord): PlaylistItemRef {
  return {
    id: record.id,
    mediaId: record.mediaId,
    mediaType: record.mediaType,
    addedAt: record.addedAt,
    lastKnownPath: record.lastKnownPath ?? undefined,
    lastKnownTitle: record.lastKnownTitle ?? undefined,
    lastKnownSubtitle: record.lastKnownSubtitle ?? undefined,
    isMissing: record.isMissing,
    currentAvailability: record.currentAvailability,
  };
}

function mapPlaylistFromRecord(record: PlaylistRecord): Playlist {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    items: record.items.map(mapPlaylistItemFromRecord),
  };
}

function mapQueueItemFromRecord(record: QueueItemRecord): QueueItem {
  return {
    id: record.id,
    mediaId: record.mediaId,
    mediaType: record.mediaType,
    section: record.section,
  };
}

function mapArtworkDtoToEntry(dto: StoredArtworkDTO): CustomArtworkEntry {
  return {
    albumId: dto.albumId,
    dataUrl: dto.artworkUrl,
    mimeType: dto.mimeType,
    fileName: dto.fileName,
    updatedAt: dto.updatedAt,
  };
}

function mergeAppSettings(raw: unknown): AppSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<AppSettings>;
  return {
    library: { ...DEFAULT_APP_SETTINGS.library, ...parsed.library },
    appearance: { ...DEFAULT_APP_SETTINGS.appearance, ...parsed.appearance },
    playback: { ...DEFAULT_APP_SETTINGS.playback, ...parsed.playback },
    interaction: { ...DEFAULT_APP_SETTINGS.interaction, ...parsed.interaction },
  };
}

function mapPlaybackFromRecord(record: PlaybackStateRecord): PersistedPlaybackState {
  const context: PlaybackContextSource | null = record.context
    ? ({
        kind: record.context.kind,
        label: record.context.label,
        ...(record.context.albumId ? { albumId: record.context.albumId } : {}),
        ...(record.context.artist ? { artist: record.context.artist } : {}),
        ...(record.context.playlistId ? { playlistId: record.context.playlistId } : {}),
      } as PlaybackContextSource)
    : null;

  return {
    currentMediaId: record.currentMediaId,
    currentMediaType: record.currentMediaType,
    positionSec: record.positionSec,
    volume: Math.round(Math.min(1, Math.max(0, record.volume)) * 100),
    muted: record.isMuted,
    shuffleEnabled: record.shuffleEnabled,
    repeatMode: record.repeatMode,
    playbackSpeed: record.playbackRate,
    context,
  };
}

function mapPlaybackContextToRecord(context: PlaybackContextSource | null): PlaybackContextData | null {
  if (!context) return null;
  switch (context.kind) {
    case 'album':
      return {
        kind: 'album',
        label: context.label,
        albumId: context.albumId,
        artist: context.artist,
      };
    case 'playlist':
      return {
        kind: 'playlist',
        label: context.label,
        playlistId: context.playlistId,
      };
    default:
      return {
        kind: context.kind,
        label: context.label,
      };
  }
}

function toArtworkBytes(input: CustomArtworkSaveInput): Uint8Array {
  if (input.bytes instanceof Uint8Array) return input.bytes;
  if (input.bytes instanceof ArrayBuffer) return new Uint8Array(input.bytes);
  throw new Error('Custom artwork binary bytes are required in desktop mode.');
}

/**
 * Electron SQLite-backed library and persistence adapter.
 * All IPC communication with window.aidemAPI.db lives strictly inside this module.
 */
export function createElectronLibraryAdapter(
  db: AidemDesktopDatabaseAPI
): MediaLibraryService {
  const loadLibrarySnapshot = async (): Promise<{
    snapshot: LibrarySnapshot;
    playlists: Playlist[];
  }> => {
    const [foldersRes, tracksRes, videosRes, favoritesRes, playlistsRes] = await Promise.all([
      db.folders.list(),
      db.tracks.list(),
      db.videos.list(),
      db.favorites.list('audio'),
      db.playlists.list(),
    ]);

    const folders = unwrapResult(foldersRes, 'Load folders').map(mapFolderFromRecord);
    const favoriteIds = new Set(
      unwrapResult(favoritesRes, 'Load favorites').map((entry) => entry.mediaId)
    );
    const tracks = unwrapResult(tracksRes, 'Load tracks').map((row) =>
      mapTrackFromRecord(row, favoriteIds)
    );
    const videos = unwrapResult(videosRes, 'Load videos').map(mapVideoFromRecord);
    const playlists = unwrapResult(playlistsRes, 'Load playlists').map(mapPlaylistFromRecord);

    return {
      snapshot: buildLibrarySnapshot(tracks, videos, folders, 'electron-local', null, playlists),
      playlists,
    };
  };

  const loadCustomArtworkMap = async (): Promise<CustomArtworkMap> => {
    const items = unwrapResult(await db.artwork.list(), 'Load custom artwork');
    const map: CustomArtworkMap = {};
    for (const dto of items) {
      map[dto.albumId] = mapArtworkDtoToEntry(dto);
    }
    return map;
  };

  const persistence: AidemPersistenceAPI = {
    async loadPersistedState(): Promise<PersistedAppState> {
      const [
        libraryResult,
        customArtwork,
        queueRes,
        settingsRes,
        sidebarRes,
        searchesRes,
        playbackRes,
      ] = await Promise.all([
        loadLibrarySnapshot(),
        loadCustomArtworkMap().catch(() => ({} as CustomArtworkMap)),
        db.queue.list(),
        db.settings.get<AppSettings>(SETTINGS_STORAGE_KEY_SQLITE),
        db.settings.get<boolean>(SIDEBAR_STORAGE_KEY_SQLITE),
        db.searches.list(10),
        db.playback.get(),
      ]);

      const queue = unwrapResult(queueRes, 'Load queue').map(mapQueueItemFromRecord);
      const settingsRaw = unwrapResult(settingsRes, 'Load settings');
      const sidebarRaw = unwrapResult(sidebarRes, 'Load sidebar preference');
      const recentSearches = unwrapResult(searchesRes, 'Load recent searches');
      const playbackRecord = unwrapResult(playbackRes, 'Load playback state');

      return {
        snapshot: libraryResult.snapshot,
        customArtwork,
        playlists: libraryResult.playlists,
        queue,
        settings: mergeAppSettings(settingsRaw),
        sidebarCollapsed: typeof sidebarRaw === 'boolean' ? sidebarRaw : null,
        recentSearches,
        playbackState: mapPlaybackFromRecord(playbackRecord),
      };
    },

    async upsertFolder(folder: MediaFolder): Promise<MediaFolder> {
      const saved = unwrapResult(
        await db.folders.upsert(mapFolderToRecord(folder)),
        'Save folder'
      );
      return mapFolderFromRecord(saved);
    },

    async deleteFolder(id: string): Promise<boolean> {
      return unwrapResult(await db.folders.remove(id), 'Delete folder');
    },

    async upsertTrack(track: AudioTrack): Promise<AudioTrack> {
      const saved = unwrapResult(await db.tracks.upsert(mapTrackToRecord(track)), 'Save track');
      return mapTrackFromRecord(saved, new Set(track.isFavorite ? [track.id] : []));
    },

    async upsertTracks(tracks: AudioTrack[]): Promise<number> {
      return unwrapResult(
        await db.tracks.upsertMany(tracks.map(mapTrackToRecord)),
        'Save tracks'
      );
    },

    async updateTrackAvailability(id: string, availability: MediaAvailability): Promise<boolean> {
      return unwrapResult(
        await db.tracks.updateAvailability(id, availability),
        'Update track availability'
      );
    },

    async updateTrackLastPlayed(id: string, playedAt?: string): Promise<boolean> {
      return unwrapResult(
        await db.tracks.updateLastPlayed(id, playedAt),
        'Update track last played'
      );
    },

    async deleteTrack(id: string): Promise<boolean> {
      return unwrapResult(await db.tracks.remove(id), 'Delete track');
    },

    async upsertVideo(video: Video): Promise<Video> {
      const saved = unwrapResult(await db.videos.upsert(mapVideoToRecord(video)), 'Save video');
      return mapVideoFromRecord(saved);
    },

    async upsertVideos(videos: Video[]): Promise<number> {
      return unwrapResult(
        await db.videos.upsertMany(videos.map(mapVideoToRecord)),
        'Save videos'
      );
    },

    async updateVideoResumePosition(id: string, resumePositionSec: number): Promise<boolean> {
      return unwrapResult(
        await db.videos.updateResumePosition(id, resumePositionSec),
        'Update video resume position'
      );
    },

    async updateVideoAvailability(id: string, availability: MediaAvailability): Promise<boolean> {
      return unwrapResult(
        await db.videos.updateAvailability(id, availability),
        'Update video availability'
      );
    },

    async updateVideoLastPlayed(id: string, playedAt?: string): Promise<boolean> {
      return unwrapResult(
        await db.videos.updateLastPlayed(id, playedAt),
        'Update video last played'
      );
    },

    async deleteVideo(id: string): Promise<boolean> {
      return unwrapResult(await db.videos.remove(id), 'Delete video');
    },

    async setFavorite(mediaType: 'audio' | 'video', mediaId: string, favorite: boolean): Promise<boolean> {
      return unwrapResult(await db.favorites.set(mediaType, mediaId, favorite), 'Update favorite');
    },

    async createPlaylist(playlist: Playlist): Promise<Playlist> {
      const created = unwrapResult(
        await db.playlists.create({
          id: playlist.id,
          name: playlist.name,
          description: playlist.description,
        }),
        'Create playlist'
      );

      for (const item of playlist.items) {
        unwrapResult(
          await db.playlists.addItem({
            id: item.id,
            playlistId: created.id,
            mediaId: item.mediaId,
            mediaType: item.mediaType,
            lastKnownPath: item.lastKnownPath ?? null,
            lastKnownTitle: item.lastKnownTitle ?? null,
            lastKnownSubtitle: item.lastKnownSubtitle ?? null,
            addedAt: item.addedAt,
          }),
          'Add playlist item'
        );
      }

      const refreshed = unwrapResult(await db.playlists.get(created.id), 'Load created playlist');
      return refreshed ? mapPlaylistFromRecord(refreshed) : mapPlaylistFromRecord(created);
    },

    async updatePlaylist(
      id: string,
      updates: { name?: string; description?: string }
    ): Promise<Playlist | null> {
      const updated = unwrapResult(
        await db.playlists.update({ id, ...updates }),
        'Update playlist'
      );
      return updated ? mapPlaylistFromRecord(updated) : null;
    },

    async deletePlaylist(id: string): Promise<boolean> {
      return unwrapResult(await db.playlists.remove(id), 'Delete playlist');
    },

    async addPlaylistItem(playlistId: string, item: PlaylistItemRef): Promise<PlaylistItemRef> {
      const saved = unwrapResult(
        await db.playlists.addItem({
          id: item.id,
          playlistId,
          mediaId: item.mediaId,
          mediaType: item.mediaType,
          lastKnownPath: item.lastKnownPath ?? null,
          lastKnownTitle: item.lastKnownTitle ?? null,
          lastKnownSubtitle: item.lastKnownSubtitle ?? null,
          addedAt: item.addedAt,
        }),
        'Add playlist item'
      );
      return mapPlaylistItemFromRecord(saved);
    },

    async removePlaylistItem(playlistId: string, itemId: string): Promise<boolean> {
      return unwrapResult(
        await db.playlists.removeItem(playlistId, itemId),
        'Remove playlist item'
      );
    },

    async reorderPlaylistItems(
      playlistId: string,
      orderedItemIds: string[]
    ): Promise<PlaylistItemRef[]> {
      const items = unwrapResult(
        await db.playlists.reorderItems(playlistId, orderedItemIds),
        'Reorder playlist items'
      );
      return items.map(mapPlaylistItemFromRecord);
    },

    async saveSettings(settings: AppSettings): Promise<void> {
      unwrapResult(await db.settings.set(SETTINGS_STORAGE_KEY_SQLITE, settings), 'Save settings');
    },

    async saveSidebarCollapsed(collapsed: boolean): Promise<void> {
      unwrapResult(
        await db.settings.set(SIDEBAR_STORAGE_KEY_SQLITE, collapsed),
        'Save sidebar preference'
      );
    },

    async recordRecentSearch(query: string, maxItems = 10) {
      return unwrapResult(await db.searches.record(query, maxItems), 'Save recent search');
    },

    async removeRecentSearch(id: string): Promise<boolean> {
      return unwrapResult(await db.searches.remove(id), 'Remove recent search');
    },

    async clearRecentSearches(): Promise<void> {
      unwrapResult(await db.searches.clear(), 'Clear recent searches');
    },

    async replaceQueue(items: QueueItem[]): Promise<QueueItem[]> {
      const saved = unwrapResult(
        await db.queue.replaceAll(
          items.map((item) => ({
            id: item.id,
            mediaId: item.mediaId,
            mediaType: item.mediaType,
            section: item.section,
          }))
        ),
        'Save queue'
      );
      return saved.map(mapQueueItemFromRecord);
    },

    async clearQueue(): Promise<void> {
      unwrapResult(await db.queue.clear(), 'Clear queue');
    },

    async savePlaybackState(state: PersistedPlaybackState): Promise<PersistedPlaybackState> {
      const saved = unwrapResult(
        await db.playback.save({
          currentMediaId: state.currentMediaId,
          currentMediaType: state.currentMediaType,
          positionSec: Math.max(0, state.positionSec),
          volume: Math.min(1, Math.max(0, state.volume / 100)),
          isMuted: state.muted,
          shuffleEnabled: state.shuffleEnabled,
          repeatMode: state.repeatMode,
          playbackRate: state.playbackSpeed,
          context: mapPlaybackContextToRecord(state.context),
        }),
        'Save playback state'
      );
      return mapPlaybackFromRecord(saved);
    },
  };

  return {
    isDesktopRuntime: true,
    sourceKind: 'electron-local',
    sourceLabel: 'Local SQLite database via Electron',
    artworkStorageLabel:
      'Stored locally in Aidem application data via Electron, separate from audio files.',
    persistence,

    async loadLibrary(): Promise<LibrarySnapshot> {
      const { snapshot } = await loadLibrarySnapshot();
      return snapshot;
    },

    async refreshLibrary(): Promise<LibrarySnapshot> {
      const { snapshot } = await loadLibrarySnapshot();
      return snapshot;
    },

    async scanDirectories(_options?: LibraryScanOptions): Promise<LibraryScanResult> {
      throw new Error('Filesystem scanning is not implemented yet.');
    },

    async selectMusicDirectory(): Promise<string | null> {
      return null;
    },

    async selectVideoDirectory(): Promise<string | null> {
      return null;
    },

    loadCustomArtwork: loadCustomArtworkMap,

    async saveCustomArtwork(input: CustomArtworkSaveInput): Promise<CustomArtworkEntry> {
      const bytes = toArtworkBytes(input);
      const saved = unwrapResult(
        await db.artwork.save({
          albumId: input.albumId,
          fileName: input.fileName,
          mimeType: input.mimeType,
          bytes,
        }),
        'Save custom artwork'
      );
      return mapArtworkDtoToEntry(saved);
    },

    async removeCustomArtwork(albumId: string): Promise<void> {
      unwrapResult(await db.artwork.remove(albumId), 'Remove custom artwork');
    },
  };
}
