import type {
  ArtworkPalette,
  AudioFormat,
  FolderMediaType,
  MediaAvailability,
  MediaFolderRecord,
  MediaKind,
  PlaybackContextData,
  PlaybackStateRecord,
  PlaylistItemRecord,
  PlaylistRecord,
  QueueItemRecord,
  QueueSection,
  RecentSearchRecord,
  RepeatMode,
  TrackRecord,
  VideoFormat,
  VideoRecord,
  FavoriteRecord,
} from '../database/types';

export const IPC_CHANNELS = {
  RUNTIME_GET_INFO: 'aidem:get-runtime-info',

  FOLDERS_LIST: 'aidem:folders:list',
  FOLDERS_GET: 'aidem:folders:get',
  FOLDERS_UPSERT: 'aidem:folders:upsert',
  FOLDERS_DELETE: 'aidem:folders:delete',

  TRACKS_LIST: 'aidem:tracks:list',
  TRACKS_GET: 'aidem:tracks:get',
  TRACKS_UPSERT: 'aidem:tracks:upsert',
  TRACKS_UPSERT_MANY: 'aidem:tracks:upsert-many',
  TRACKS_UPDATE_AVAILABILITY: 'aidem:tracks:update-availability',
  TRACKS_UPDATE_LAST_PLAYED: 'aidem:tracks:update-last-played',
  TRACKS_DELETE: 'aidem:tracks:delete',

  VIDEOS_LIST: 'aidem:videos:list',
  VIDEOS_GET: 'aidem:videos:get',
  VIDEOS_UPSERT: 'aidem:videos:upsert',
  VIDEOS_UPSERT_MANY: 'aidem:videos:upsert-many',
  VIDEOS_UPDATE_RESUME: 'aidem:videos:update-resume',
  VIDEOS_UPDATE_AVAILABILITY: 'aidem:videos:update-availability',
  VIDEOS_UPDATE_LAST_PLAYED: 'aidem:videos:update-last-played',
  VIDEOS_DELETE: 'aidem:videos:delete',

  FAVORITES_LIST: 'aidem:favorites:list',
  FAVORITES_SET: 'aidem:favorites:set',
  FAVORITES_TOGGLE: 'aidem:favorites:toggle',

  PLAYLISTS_LIST: 'aidem:playlists:list',
  PLAYLISTS_GET: 'aidem:playlists:get',
  PLAYLISTS_CREATE: 'aidem:playlists:create',
  PLAYLISTS_UPDATE: 'aidem:playlists:update',
  PLAYLISTS_DELETE: 'aidem:playlists:delete',
  PLAYLISTS_ADD_ITEM: 'aidem:playlists:add-item',
  PLAYLISTS_REMOVE_ITEM: 'aidem:playlists:remove-item',
  PLAYLISTS_REORDER_ITEMS: 'aidem:playlists:reorder-items',

  SETTINGS_GET_ALL: 'aidem:settings:get-all',
  SETTINGS_GET: 'aidem:settings:get',
  SETTINGS_SET: 'aidem:settings:set',
  SETTINGS_SET_MANY: 'aidem:settings:set-many',
  SETTINGS_DELETE: 'aidem:settings:delete',

  SEARCHES_LIST: 'aidem:searches:list',
  SEARCHES_RECORD: 'aidem:searches:record',
  SEARCHES_REMOVE: 'aidem:searches:remove',
  SEARCHES_CLEAR: 'aidem:searches:clear',

  QUEUE_LIST: 'aidem:queue:list',
  QUEUE_APPEND: 'aidem:queue:append',
  QUEUE_REPLACE_SECTION: 'aidem:queue:replace-section',
  QUEUE_REPLACE_ALL: 'aidem:queue:replace-all',
  QUEUE_REMOVE: 'aidem:queue:remove',
  QUEUE_REORDER_SECTION: 'aidem:queue:reorder-section',
  QUEUE_CLEAR: 'aidem:queue:clear',

  PLAYBACK_GET: 'aidem:playback:get',
  PLAYBACK_SAVE: 'aidem:playback:save',
  PLAYBACK_RESET: 'aidem:playback:reset',

  ARTWORK_LIST: 'aidem:artwork:list',
  ARTWORK_GET: 'aidem:artwork:get',
  ARTWORK_SAVE: 'aidem:artwork:save',
  ARTWORK_REMOVE: 'aidem:artwork:remove',
} as const;

export type IpcChannelName = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];

export type IpcErrorCode =
  | 'UNAUTHORIZED_SENDER'
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'DATABASE_UNAVAILABLE'
  | 'ARTWORK_INVALID_FORMAT'
  | 'ARTWORK_TOO_LARGE'
  | 'ARTWORK_PATH_REJECTED'
  | 'INTERNAL_ERROR';

export interface IpcErrorInfo {
  code: IpcErrorCode;
  message: string;
}

export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: IpcErrorInfo };

export interface DesktopRuntimeInfoDTO {
  platform: string;
  arch: string;
  electronVersion: string;
  appVersion: string;
  runtimeLabel: string;
}

export interface StoredArtworkDTO {
  albumId: string;
  fileName: string;
  artworkUrl: string;
  mimeType: string;
  fileSizeBytes: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaveArtworkInput {
  albumId: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array | ArrayBuffer;
}

export interface FoldersListQuery {
  parentId?: string | null;
  mediaType?: FolderMediaType;
}

export interface TracksListQuery {
  album?: string;
  artist?: string;
}

export interface QueueItemInput {
  id?: string;
  mediaId: string;
  mediaType: MediaKind;
  section: QueueSection;
  addedAt?: string;
}

export interface QueueSectionItemInput {
  id?: string;
  mediaId: string;
  mediaType: MediaKind;
  addedAt?: string;
}

export interface PlaylistCreateInput {
  id?: string;
  name: string;
  description?: string;
  coverArtworkRef?: string | null;
}

export interface PlaylistUpdateInput {
  id: string;
  name?: string;
  description?: string;
  coverArtworkRef?: string | null;
}

export interface PlaylistAddItemInput {
  id?: string;
  playlistId: string;
  mediaId: string;
  mediaType: MediaKind;
  lastKnownPath?: string | null;
  lastKnownTitle?: string | null;
  lastKnownSubtitle?: string | null;
  addedAt?: string;
}

export interface PlaybackStateSaveInput {
  currentMediaId: string | null;
  currentMediaType: MediaKind | null;
  positionSec: number;
  volume: number;
  isMuted: boolean;
  shuffleEnabled: boolean;
  repeatMode: RepeatMode;
  playbackRate: number;
  context: PlaybackContextData | null;
}

export interface AidemDesktopDatabaseAPI {
  folders: {
    list: (query?: FoldersListQuery) => Promise<IpcResult<MediaFolderRecord[]>>;
    get: (id: string) => Promise<IpcResult<MediaFolderRecord | null>>;
    upsert: (record: MediaFolderRecord) => Promise<IpcResult<MediaFolderRecord>>;
    remove: (id: string) => Promise<IpcResult<boolean>>;
  };
  tracks: {
    list: (query?: TracksListQuery) => Promise<IpcResult<TrackRecord[]>>;
    get: (id: string) => Promise<IpcResult<TrackRecord | null>>;
    upsert: (record: TrackRecord) => Promise<IpcResult<TrackRecord>>;
    upsertMany: (records: TrackRecord[]) => Promise<IpcResult<number>>;
    updateAvailability: (id: string, availability: MediaAvailability) => Promise<IpcResult<boolean>>;
    updateLastPlayed: (id: string, playedAt?: string) => Promise<IpcResult<boolean>>;
    remove: (id: string) => Promise<IpcResult<boolean>>;
  };
  videos: {
    list: (folderId?: string | null) => Promise<IpcResult<VideoRecord[]>>;
    get: (id: string) => Promise<IpcResult<VideoRecord | null>>;
    upsert: (record: VideoRecord) => Promise<IpcResult<VideoRecord>>;
    upsertMany: (records: VideoRecord[]) => Promise<IpcResult<number>>;
    updateResumePosition: (id: string, resumePositionSec: number) => Promise<IpcResult<boolean>>;
    updateAvailability: (id: string, availability: MediaAvailability) => Promise<IpcResult<boolean>>;
    updateLastPlayed: (id: string, playedAt?: string) => Promise<IpcResult<boolean>>;
    remove: (id: string) => Promise<IpcResult<boolean>>;
  };
  favorites: {
    list: (mediaType?: MediaKind) => Promise<IpcResult<FavoriteRecord[]>>;
    set: (mediaType: MediaKind, mediaId: string, favorite: boolean) => Promise<IpcResult<boolean>>;
    toggle: (mediaType: MediaKind, mediaId: string) => Promise<IpcResult<boolean>>;
  };
  playlists: {
    list: () => Promise<IpcResult<PlaylistRecord[]>>;
    get: (id: string) => Promise<IpcResult<PlaylistRecord | null>>;
    create: (input: PlaylistCreateInput) => Promise<IpcResult<PlaylistRecord>>;
    update: (input: PlaylistUpdateInput) => Promise<IpcResult<PlaylistRecord | null>>;
    remove: (id: string) => Promise<IpcResult<boolean>>;
    addItem: (input: PlaylistAddItemInput) => Promise<IpcResult<PlaylistItemRecord>>;
    removeItem: (playlistId: string, itemId: string) => Promise<IpcResult<boolean>>;
    reorderItems: (playlistId: string, orderedItemIds: string[]) => Promise<IpcResult<PlaylistItemRecord[]>>;
  };
  settings: {
    getAll: () => Promise<IpcResult<Record<string, unknown>>>;
    get: <T = unknown>(key: string) => Promise<IpcResult<T | null>>;
    set: (key: string, value: unknown) => Promise<IpcResult<void>>;
    setMany: (entries: Record<string, unknown>) => Promise<IpcResult<void>>;
    remove: (key: string) => Promise<IpcResult<boolean>>;
  };
  searches: {
    list: (limit?: number) => Promise<IpcResult<RecentSearchRecord[]>>;
    record: (query: string, maxItems?: number) => Promise<IpcResult<RecentSearchRecord | null>>;
    remove: (id: string) => Promise<IpcResult<boolean>>;
    clear: () => Promise<IpcResult<void>>;
  };
  queue: {
    list: (section?: QueueSection) => Promise<IpcResult<QueueItemRecord[]>>;
    append: (input: QueueItemInput) => Promise<IpcResult<QueueItemRecord>>;
    replaceSection: (section: QueueSection, items: QueueSectionItemInput[]) => Promise<IpcResult<QueueItemRecord[]>>;
    replaceAll: (items: QueueItemInput[]) => Promise<IpcResult<QueueItemRecord[]>>;
    remove: (id: string) => Promise<IpcResult<boolean>>;
    reorderSection: (section: QueueSection, orderedIds: string[]) => Promise<IpcResult<QueueItemRecord[]>>;
    clear: () => Promise<IpcResult<void>>;
  };
  playback: {
    get: () => Promise<IpcResult<PlaybackStateRecord>>;
    save: (state: PlaybackStateSaveInput) => Promise<IpcResult<PlaybackStateRecord>>;
    reset: () => Promise<IpcResult<PlaybackStateRecord>>;
  };
  artwork: {
    list: () => Promise<IpcResult<StoredArtworkDTO[]>>;
    get: (albumId: string) => Promise<IpcResult<StoredArtworkDTO | null>>;
    save: (input: SaveArtworkInput) => Promise<IpcResult<StoredArtworkDTO>>;
    remove: (albumId: string) => Promise<IpcResult<boolean>>;
  };
}

export type {
  ArtworkPalette,
  AudioFormat,
  FavoriteRecord,
  FolderMediaType,
  MediaAvailability,
  MediaFolderRecord,
  MediaKind,
  PlaybackContextData,
  PlaybackStateRecord,
  PlaylistItemRecord,
  PlaylistRecord,
  QueueItemRecord,
  QueueSection,
  RecentSearchRecord,
  RepeatMode,
  TrackRecord,
  VideoFormat,
  VideoRecord,
};
