import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC_CHANNELS,
  type AidemDesktopDatabaseAPI,
  type DesktopRuntimeInfoDTO,
} from './ipc/contracts';

const db: AidemDesktopDatabaseAPI = {
  folders: {
    list: (query) => ipcRenderer.invoke(IPC_CHANNELS.FOLDERS_LIST, query),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.FOLDERS_GET, id),
    upsert: (record) => ipcRenderer.invoke(IPC_CHANNELS.FOLDERS_UPSERT, record),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.FOLDERS_DELETE, id),
  },
  tracks: {
    list: (query) => ipcRenderer.invoke(IPC_CHANNELS.TRACKS_LIST, query),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.TRACKS_GET, id),
    upsert: (record) => ipcRenderer.invoke(IPC_CHANNELS.TRACKS_UPSERT, record),
    upsertMany: (records) => ipcRenderer.invoke(IPC_CHANNELS.TRACKS_UPSERT_MANY, records),
    updateAvailability: (id, availability) =>
      ipcRenderer.invoke(IPC_CHANNELS.TRACKS_UPDATE_AVAILABILITY, id, availability),
    updateLastPlayed: (id, playedAt) =>
      ipcRenderer.invoke(IPC_CHANNELS.TRACKS_UPDATE_LAST_PLAYED, id, playedAt),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.TRACKS_DELETE, id),
  },
  videos: {
    list: (folderId) => ipcRenderer.invoke(IPC_CHANNELS.VIDEOS_LIST, folderId),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.VIDEOS_GET, id),
    upsert: (record) => ipcRenderer.invoke(IPC_CHANNELS.VIDEOS_UPSERT, record),
    upsertMany: (records) => ipcRenderer.invoke(IPC_CHANNELS.VIDEOS_UPSERT_MANY, records),
    updateResumePosition: (id, resumePositionSec) =>
      ipcRenderer.invoke(IPC_CHANNELS.VIDEOS_UPDATE_RESUME, id, resumePositionSec),
    updateAvailability: (id, availability) =>
      ipcRenderer.invoke(IPC_CHANNELS.VIDEOS_UPDATE_AVAILABILITY, id, availability),
    updateLastPlayed: (id, playedAt) =>
      ipcRenderer.invoke(IPC_CHANNELS.VIDEOS_UPDATE_LAST_PLAYED, id, playedAt),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.VIDEOS_DELETE, id),
  },
  favorites: {
    list: (mediaType) => ipcRenderer.invoke(IPC_CHANNELS.FAVORITES_LIST, mediaType),
    set: (mediaType, mediaId, favorite) =>
      ipcRenderer.invoke(IPC_CHANNELS.FAVORITES_SET, mediaType, mediaId, favorite),
    toggle: (mediaType, mediaId) =>
      ipcRenderer.invoke(IPC_CHANNELS.FAVORITES_TOGGLE, mediaType, mediaId),
  },
  playlists: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_LIST),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_GET, id),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_CREATE, input),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_UPDATE, input),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_DELETE, id),
    addItem: (input) => ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_ADD_ITEM, input),
    removeItem: (playlistId, itemId) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_REMOVE_ITEM, playlistId, itemId),
    reorderItems: (playlistId, orderedItemIds) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLISTS_REORDER_ITEMS, playlistId, orderedItemIds),
  },
  settings: {
    getAll: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET_ALL),
    get: (key) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET, key),
    set: (key, value) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, key, value),
    setMany: (entries) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET_MANY, entries),
    remove: (key) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_DELETE, key),
  },
  searches: {
    list: (limit) => ipcRenderer.invoke(IPC_CHANNELS.SEARCHES_LIST, limit),
    record: (query, maxItems) => ipcRenderer.invoke(IPC_CHANNELS.SEARCHES_RECORD, query, maxItems),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.SEARCHES_REMOVE, id),
    clear: () => ipcRenderer.invoke(IPC_CHANNELS.SEARCHES_CLEAR),
  },
  queue: {
    list: (section) => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_LIST, section),
    append: (input) => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_APPEND, input),
    replaceSection: (section, items) =>
      ipcRenderer.invoke(IPC_CHANNELS.QUEUE_REPLACE_SECTION, section, items),
    replaceAll: (items) => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_REPLACE_ALL, items),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_REMOVE, id),
    reorderSection: (section, orderedIds) =>
      ipcRenderer.invoke(IPC_CHANNELS.QUEUE_REORDER_SECTION, section, orderedIds),
    clear: () => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_CLEAR),
  },
  playback: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.PLAYBACK_GET),
    save: (state) => ipcRenderer.invoke(IPC_CHANNELS.PLAYBACK_SAVE, state),
    reset: () => ipcRenderer.invoke(IPC_CHANNELS.PLAYBACK_RESET),
  },
  artwork: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.ARTWORK_LIST),
    get: (albumId) => ipcRenderer.invoke(IPC_CHANNELS.ARTWORK_GET, albumId),
    save: (input) => ipcRenderer.invoke(IPC_CHANNELS.ARTWORK_SAVE, input),
    remove: (albumId) => ipcRenderer.invoke(IPC_CHANNELS.ARTWORK_REMOVE, albumId),
  },
};

const aidemAPI = {
  isDesktopRuntime: true as const,
  runtimeLabel: 'Electron Desktop',
  getRuntimeInfo: (): Promise<DesktopRuntimeInfoDTO> =>
    ipcRenderer.invoke(IPC_CHANNELS.RUNTIME_GET_INFO),
  db,
};

contextBridge.exposeInMainWorld('aidemAPI', aidemAPI);
