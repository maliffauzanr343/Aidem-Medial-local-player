import type { IpcMainInvokeEvent } from 'electron';
import type { AidemDatabaseManager } from '../database';
import { getSqliteErrorCode } from '../database/utils';
import { ArtworkStorageError, type ArtworkStorageService } from '../artwork/artworkStorage';
import {
  IPC_CHANNELS,
  type DesktopRuntimeInfoDTO,
  type IpcErrorCode,
  type IpcResult,
} from './contracts';
import {
  IpcValidationError,
  assertBoolean,
  assertId,
  assertNonNegativeNumber,
  assertOptionalString,
  assertString,
  assertStringArray,
  validateArtworkSaveInput,
  validateFoldersListQuery,
  validateMediaAvailability,
  validateMediaFolderInput,
  validateMediaKind,
  validatePlaybackStateInput,
  validatePlaylistAddItemInput,
  validatePlaylistCreateInput,
  validatePlaylistUpdateInput,
  validateQueueItemInput,
  validateQueueSection,
  validateQueueSectionItemInput,
  validateSettingKey,
  validateSettingValue,
  validateSettingsEntries,
  validateTrackArrayInput,
  validateTrackInput,
  validateTracksListQuery,
  validateVideoArrayInput,
  validateVideoInput,
  assertInteger,
} from './validators';

export interface IpcMainLike {
  handle: (
    channel: string,
    listener: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown,
  ) => void;
}

export interface AidemIpcDependencies {
  ipcMain: IpcMainLike;
  isTrustedSender: (senderUrl: string | undefined) => boolean;
  getDatabaseManager: () => AidemDatabaseManager | null;
  getArtworkStorage: () => ArtworkStorageService | null;
  getRuntimeInfo: () => DesktopRuntimeInfoDTO;
}

function ok<T>(data: T): IpcResult<T> {
  return { ok: true, data };
}

function fail<T>(code: IpcErrorCode, message: string): IpcResult<T> {
  return { ok: false, error: { code, message } };
}

function getSenderUrl(event: IpcMainInvokeEvent): string | undefined {
  return event.senderFrame?.url || event.sender?.getURL();
}

function mapError<T>(error: unknown): IpcResult<T> {
  if (error instanceof IpcValidationError) {
    return fail('INVALID_INPUT', error.message);
  }
  if (error instanceof ArtworkStorageError) {
    return fail(error.code, error.message);
  }

  const sqliteCode = getSqliteErrorCode(error);
  if (sqliteCode?.startsWith('SQLITE_CONSTRAINT')) {
    if (sqliteCode === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
      return fail('CONFLICT', 'Referenced record does not exist.');
    }
    if (sqliteCode === 'SQLITE_CONSTRAINT_UNIQUE' || sqliteCode === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      return fail('CONFLICT', 'A record with the same unique value already exists.');
    }
    return fail('INVALID_INPUT', 'Record violates a database constraint.');
  }

  console.error('[Aidem IPC] Handler error:', error);
  return fail('INTERNAL_ERROR', 'An unexpected error occurred while processing the request.');
}

export function registerAidemIpcHandlers(deps: AidemIpcDependencies): void {
  const { ipcMain, isTrustedSender, getDatabaseManager, getArtworkStorage, getRuntimeInfo } = deps;

  const requireDatabase = (): AidemDatabaseManager => {
    const dbm = getDatabaseManager();
    if (!dbm || !dbm.isOpen()) {
      throw Object.assign(new Error('Database is not available.'), {
        __aidemCode: 'DATABASE_UNAVAILABLE' as IpcErrorCode,
      });
    }
    return dbm;
  };

  const requireArtworkStorage = (): ArtworkStorageService => {
    const storage = getArtworkStorage();
    if (!storage) {
      throw Object.assign(new Error('Artwork storage is not available.'), {
        __aidemCode: 'DATABASE_UNAVAILABLE' as IpcErrorCode,
      });
    }
    return storage;
  };

  const handleSecure = <T>(
    channel: string,
    handler: (...args: unknown[]) => T | Promise<T>,
  ): void => {
    ipcMain.handle(channel, async (event, ...args: unknown[]): Promise<IpcResult<T>> => {
      if (!isTrustedSender(getSenderUrl(event))) {
        return fail('UNAUTHORIZED_SENDER', 'Unauthorized IPC sender.');
      }
      try {
        const result = await handler(...args);
        return ok(result);
      } catch (error) {
        const customCode =
          error && typeof error === 'object'
            ? (error as { __aidemCode?: IpcErrorCode }).__aidemCode
            : undefined;
        if (customCode) {
          return fail(customCode, error instanceof Error ? error.message : 'Service unavailable.');
        }
        return mapError<T>(error);
      }
    });
  };

  // Preserve Phase 03B raw runtime info handler contract
  ipcMain.handle(IPC_CHANNELS.RUNTIME_GET_INFO, (event): DesktopRuntimeInfoDTO => {
    if (!isTrustedSender(getSenderUrl(event))) {
      throw new Error('Unauthorized IPC sender');
    }
    return getRuntimeInfo();
  });

  // Media folders
  handleSecure(IPC_CHANNELS.FOLDERS_LIST, (rawQuery) => {
    const query = validateFoldersListQuery(rawQuery);
    const { mediaFolders } = requireDatabase().repositories;
    if (query?.parentId !== undefined) return mediaFolders.listByParent(query.parentId);
    if (query?.mediaType !== undefined) return mediaFolders.listByMediaType(query.mediaType);
    return mediaFolders.listAll();
  });

  handleSecure(IPC_CHANNELS.FOLDERS_GET, (rawId) => {
    return requireDatabase().repositories.mediaFolders.getById(assertId(rawId, 'folderId'));
  });

  handleSecure(IPC_CHANNELS.FOLDERS_UPSERT, (rawFolder) => {
    return requireDatabase().repositories.mediaFolders.upsert(validateMediaFolderInput(rawFolder));
  });

  handleSecure(IPC_CHANNELS.FOLDERS_DELETE, (rawId) => {
    return requireDatabase().repositories.mediaFolders.delete(assertId(rawId, 'folderId'));
  });

  // Tracks
  handleSecure(IPC_CHANNELS.TRACKS_LIST, (rawQuery) => {
    const query = validateTracksListQuery(rawQuery);
    const { tracks } = requireDatabase().repositories;
    if (query?.album !== undefined) return tracks.listByAlbum(query.album);
    if (query?.artist !== undefined) return tracks.listByArtist(query.artist);
    return tracks.listAll();
  });

  handleSecure(IPC_CHANNELS.TRACKS_GET, (rawId) => {
    return requireDatabase().repositories.tracks.getById(assertId(rawId, 'trackId'));
  });

  handleSecure(IPC_CHANNELS.TRACKS_UPSERT, (rawTrack) => {
    return requireDatabase().repositories.tracks.upsert(validateTrackInput(rawTrack));
  });

  handleSecure(IPC_CHANNELS.TRACKS_UPSERT_MANY, (rawTracks) => {
    const records = validateTrackArrayInput(rawTracks);
    requireDatabase().repositories.tracks.upsertMany(records);
    return records.length;
  });

  handleSecure(IPC_CHANNELS.TRACKS_UPDATE_AVAILABILITY, (rawId, rawAvailability) => {
    const id = assertId(rawId, 'trackId');
    const availability = validateMediaAvailability(rawAvailability);
    return requireDatabase().repositories.tracks.updateAvailability(id, availability);
  });

  handleSecure(IPC_CHANNELS.TRACKS_UPDATE_LAST_PLAYED, (rawId, rawPlayedAt) => {
    const id = assertId(rawId, 'trackId');
    const playedAt = assertOptionalString(rawPlayedAt, 'playedAt', 64) ?? undefined;
    return requireDatabase().repositories.tracks.updateLastPlayed(id, playedAt);
  });

  handleSecure(IPC_CHANNELS.TRACKS_DELETE, (rawId) => {
    return requireDatabase().repositories.tracks.delete(assertId(rawId, 'trackId'));
  });

  // Videos
  handleSecure(IPC_CHANNELS.VIDEOS_LIST, (rawFolderId) => {
    const { videos } = requireDatabase().repositories;
    if (rawFolderId === undefined) return videos.listAll();
    if (rawFolderId === null) return videos.listByFolder(null);
    return videos.listByFolder(assertId(rawFolderId, 'folderId'));
  });

  handleSecure(IPC_CHANNELS.VIDEOS_GET, (rawId) => {
    return requireDatabase().repositories.videos.getById(assertId(rawId, 'videoId'));
  });

  handleSecure(IPC_CHANNELS.VIDEOS_UPSERT, (rawVideo) => {
    return requireDatabase().repositories.videos.upsert(validateVideoInput(rawVideo));
  });

  handleSecure(IPC_CHANNELS.VIDEOS_UPSERT_MANY, (rawVideos) => {
    const records = validateVideoArrayInput(rawVideos);
    requireDatabase().repositories.videos.upsertMany(records);
    return records.length;
  });

  handleSecure(IPC_CHANNELS.VIDEOS_UPDATE_RESUME, (rawId, rawResumeSec) => {
    const id = assertId(rawId, 'videoId');
    const resumeSec = assertNonNegativeNumber(rawResumeSec, 'resumePositionSec');
    return requireDatabase().repositories.videos.updateResumePosition(id, resumeSec);
  });

  handleSecure(IPC_CHANNELS.VIDEOS_UPDATE_AVAILABILITY, (rawId, rawAvailability) => {
    const id = assertId(rawId, 'videoId');
    const availability = validateMediaAvailability(rawAvailability);
    return requireDatabase().repositories.videos.updateAvailability(id, availability);
  });

  handleSecure(IPC_CHANNELS.VIDEOS_UPDATE_LAST_PLAYED, (rawId, rawPlayedAt) => {
    const id = assertId(rawId, 'videoId');
    const playedAt = assertOptionalString(rawPlayedAt, 'playedAt', 64) ?? undefined;
    return requireDatabase().repositories.videos.updateLastPlayed(id, playedAt);
  });

  handleSecure(IPC_CHANNELS.VIDEOS_DELETE, (rawId) => {
    return requireDatabase().repositories.videos.delete(assertId(rawId, 'videoId'));
  });

  // Favorites
  handleSecure(IPC_CHANNELS.FAVORITES_LIST, (rawMediaType) => {
    const { favorites } = requireDatabase().repositories;
    if (rawMediaType === undefined || rawMediaType === null) return favorites.listAll();
    return favorites.listByType(validateMediaKind(rawMediaType));
  });

  handleSecure(IPC_CHANNELS.FAVORITES_SET, (rawMediaType, rawMediaId, rawFavorite) => {
    const mediaType = validateMediaKind(rawMediaType);
    const mediaId = assertId(rawMediaId, 'mediaId');
    const favorite = assertBoolean(rawFavorite, 'favorite');
    const { favorites } = requireDatabase().repositories;
    if (favorite) {
      favorites.add(mediaType, mediaId);
      return true;
    }
    favorites.remove(mediaType, mediaId);
    return false;
  });

  handleSecure(IPC_CHANNELS.FAVORITES_TOGGLE, (rawMediaType, rawMediaId) => {
    const mediaType = validateMediaKind(rawMediaType);
    const mediaId = assertId(rawMediaId, 'mediaId');
    return requireDatabase().repositories.favorites.toggle(mediaType, mediaId);
  });

  // Playlists & playlist items
  handleSecure(IPC_CHANNELS.PLAYLISTS_LIST, () => {
    return requireDatabase().repositories.playlists.listAll();
  });

  handleSecure(IPC_CHANNELS.PLAYLISTS_GET, (rawId) => {
    return requireDatabase().repositories.playlists.getById(assertId(rawId, 'playlistId'));
  });

  handleSecure(IPC_CHANNELS.PLAYLISTS_CREATE, (rawInput) => {
    return requireDatabase().repositories.playlists.create(validatePlaylistCreateInput(rawInput));
  });

  handleSecure(IPC_CHANNELS.PLAYLISTS_UPDATE, (rawInput) => {
    const { id, ...updates } = validatePlaylistUpdateInput(rawInput);
    return requireDatabase().repositories.playlists.update(id, updates);
  });

  handleSecure(IPC_CHANNELS.PLAYLISTS_DELETE, (rawId) => {
    return requireDatabase().repositories.playlists.delete(assertId(rawId, 'playlistId'));
  });

  handleSecure(IPC_CHANNELS.PLAYLISTS_ADD_ITEM, (rawInput) => {
    return requireDatabase().repositories.playlists.addItem(validatePlaylistAddItemInput(rawInput));
  });

  handleSecure(IPC_CHANNELS.PLAYLISTS_REMOVE_ITEM, (rawPlaylistId, rawItemId) => {
    return requireDatabase().repositories.playlists.removeItem(
      assertId(rawPlaylistId, 'playlistId'),
      assertId(rawItemId, 'itemId'),
    );
  });

  handleSecure(IPC_CHANNELS.PLAYLISTS_REORDER_ITEMS, (rawPlaylistId, rawOrderedIds) => {
    const playlistId = assertId(rawPlaylistId, 'playlistId');
    const orderedIds = assertStringArray(rawOrderedIds, 'orderedItemIds');
    return requireDatabase().repositories.playlists.reorderItems(playlistId, orderedIds);
  });

  // Settings
  handleSecure(IPC_CHANNELS.SETTINGS_GET_ALL, () => {
    return requireDatabase().repositories.settings.getAll();
  });

  handleSecure(IPC_CHANNELS.SETTINGS_GET, (rawKey) => {
    return requireDatabase().repositories.settings.get(validateSettingKey(rawKey));
  });

  handleSecure(IPC_CHANNELS.SETTINGS_SET, (rawKey, rawValue) => {
    const key = validateSettingKey(rawKey);
    const value = validateSettingValue(rawValue);
    requireDatabase().repositories.settings.set(key, value);
    return undefined;
  });

  handleSecure(IPC_CHANNELS.SETTINGS_SET_MANY, (rawEntries) => {
    requireDatabase().repositories.settings.setMany(validateSettingsEntries(rawEntries));
    return undefined;
  });

  handleSecure(IPC_CHANNELS.SETTINGS_DELETE, (rawKey) => {
    return requireDatabase().repositories.settings.delete(validateSettingKey(rawKey));
  });

  // Recent searches
  handleSecure(IPC_CHANNELS.SEARCHES_LIST, (rawLimit) => {
    const limit = rawLimit === undefined ? 10 : assertInteger(rawLimit, 'limit', 1, 100);
    return requireDatabase().repositories.recentSearches.list(limit);
  });

  handleSecure(IPC_CHANNELS.SEARCHES_RECORD, (rawQuery, rawMaxItems) => {
    const query = assertString(rawQuery, 'query', 512);
    const maxItems = rawMaxItems === undefined ? 10 : assertInteger(rawMaxItems, 'maxItems', 1, 100);
    return requireDatabase().repositories.recentSearches.record(query, maxItems);
  });

  handleSecure(IPC_CHANNELS.SEARCHES_REMOVE, (rawId) => {
    return requireDatabase().repositories.recentSearches.remove(assertId(rawId, 'searchId'));
  });

  handleSecure(IPC_CHANNELS.SEARCHES_CLEAR, () => {
    requireDatabase().repositories.recentSearches.clear();
    return undefined;
  });

  // Queue
  handleSecure(IPC_CHANNELS.QUEUE_LIST, (rawSection) => {
    const { queue } = requireDatabase().repositories;
    if (rawSection === undefined || rawSection === null) return queue.listAll();
    return queue.listBySection(validateQueueSection(rawSection));
  });

  handleSecure(IPC_CHANNELS.QUEUE_APPEND, (rawItem) => {
    return requireDatabase().repositories.queue.append(validateQueueItemInput(rawItem));
  });

  handleSecure(IPC_CHANNELS.QUEUE_REPLACE_SECTION, (rawSection, rawItems) => {
    const section = validateQueueSection(rawSection);
    if (!Array.isArray(rawItems)) {
      throw new IpcValidationError('items must be an array.');
    }
    if (rawItems.length > 5000) {
      throw new IpcValidationError('items exceeds maximum length of 5000.');
    }
    const items = rawItems.map((item, idx) =>
      validateQueueSectionItemInput(item, `items[${idx}]`),
    );
    return requireDatabase().repositories.queue.replaceSection(section, items);
  });

  handleSecure(IPC_CHANNELS.QUEUE_REPLACE_ALL, (rawItems) => {
    if (!Array.isArray(rawItems)) {
      throw new IpcValidationError('items must be an array.');
    }
    if (rawItems.length > 5000) {
      throw new IpcValidationError('items exceeds maximum length of 5000.');
    }
    const items = rawItems.map((item, idx) => validateQueueItemInput(item, `items[${idx}]`));
    return requireDatabase().repositories.queue.replaceAll(items);
  });

  handleSecure(IPC_CHANNELS.QUEUE_REMOVE, (rawId) => {
    return requireDatabase().repositories.queue.remove(assertId(rawId, 'queueItemId'));
  });

  handleSecure(IPC_CHANNELS.QUEUE_REORDER_SECTION, (rawSection, rawOrderedIds) => {
    const section = validateQueueSection(rawSection);
    const orderedIds = assertStringArray(rawOrderedIds, 'orderedIds');
    return requireDatabase().repositories.queue.reorderSection(section, orderedIds);
  });

  handleSecure(IPC_CHANNELS.QUEUE_CLEAR, () => {
    requireDatabase().repositories.queue.clear();
    return undefined;
  });

  // Playback state
  handleSecure(IPC_CHANNELS.PLAYBACK_GET, () => {
    return requireDatabase().repositories.playbackState.get();
  });

  handleSecure(IPC_CHANNELS.PLAYBACK_SAVE, (rawState) => {
    return requireDatabase().repositories.playbackState.save(validatePlaybackStateInput(rawState));
  });

  handleSecure(IPC_CHANNELS.PLAYBACK_RESET, () => {
    return requireDatabase().repositories.playbackState.reset();
  });

  // Custom artwork storage + references
  handleSecure(IPC_CHANNELS.ARTWORK_LIST, () => {
    const dbm = requireDatabase();
    return requireArtworkStorage().list(dbm.repositories.customArtwork);
  });

  handleSecure(IPC_CHANNELS.ARTWORK_GET, (rawAlbumId) => {
    const dbm = requireDatabase();
    return requireArtworkStorage().get(
      dbm.repositories.customArtwork,
      assertId(rawAlbumId, 'albumId'),
    );
  });

  handleSecure(IPC_CHANNELS.ARTWORK_SAVE, (rawInput) => {
    const dbm = requireDatabase();
    const input = validateArtworkSaveInput(rawInput);
    return requireArtworkStorage().save(dbm.repositories.customArtwork, input);
  });

  handleSecure(IPC_CHANNELS.ARTWORK_REMOVE, (rawAlbumId) => {
    const dbm = requireDatabase();
    return requireArtworkStorage().remove(
      dbm.repositories.customArtwork,
      assertId(rawAlbumId, 'albumId'),
    );
  });
}
