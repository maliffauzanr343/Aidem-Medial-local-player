import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { ArtworkStorageService } from '../../electron/artwork/artworkStorage';
import { openAidemDatabase } from '../../electron/database';
import { IPC_CHANNELS } from '../../electron/ipc/contracts';
import { registerAidemIpcHandlers, type IpcMainLike } from '../../electron/ipc/handlers';
import { DEFAULT_APP_SETTINGS } from '../constants/defaults';
import type { AidemDesktopDatabaseAPI } from '../types/media';
import { getLibraryService } from './bridge';
import { createElectronLibraryAdapter } from './electronLibraryAdapter';

const VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

function buildBridgeDb(dbPath: string, artworkDir: string) {
  const dbm = openAidemDatabase({ dbPath });
  const artworkStorage = new ArtworkStorageService(artworkDir);
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>();

  const mockIpcMain: IpcMainLike = {
    handle(channel, listener) {
      handlers.set(channel, listener as (event: unknown, ...args: unknown[]) => unknown);
    },
  };

  registerAidemIpcHandlers({
    ipcMain: mockIpcMain,
    isTrustedSender: (url) => url === 'http://127.0.0.1:5173/',
    getDatabaseManager: () => dbm,
    getArtworkStorage: () => artworkStorage,
    getRuntimeInfo: () => ({
      platform: process.platform,
      arch: process.arch,
      electronVersion: '44.13.3',
      appVersion: '0.0.0',
      runtimeLabel: 'Test Electron Desktop',
    }),
  });

  const invoke = (channel: string, ...args: unknown[]) => {
    const handler = handlers.get(channel);
    assert.ok(handler, `Missing handler for ${channel}`);
    return handler(
      {
        senderFrame: { url: 'http://127.0.0.1:5173/' },
        sender: { getURL: () => 'http://127.0.0.1:5173/' },
      },
      ...args
    ) as Promise<never>;
  };

  const db: AidemDesktopDatabaseAPI = {
    folders: {
      list: (query) => invoke(IPC_CHANNELS.FOLDERS_LIST, query),
      get: (id) => invoke(IPC_CHANNELS.FOLDERS_GET, id),
      upsert: (record) => invoke(IPC_CHANNELS.FOLDERS_UPSERT, record),
      remove: (id) => invoke(IPC_CHANNELS.FOLDERS_DELETE, id),
    },
    tracks: {
      list: (query) => invoke(IPC_CHANNELS.TRACKS_LIST, query),
      get: (id) => invoke(IPC_CHANNELS.TRACKS_GET, id),
      upsert: (record) => invoke(IPC_CHANNELS.TRACKS_UPSERT, record),
      upsertMany: (records) => invoke(IPC_CHANNELS.TRACKS_UPSERT_MANY, records),
      updateAvailability: (id, availability) =>
        invoke(IPC_CHANNELS.TRACKS_UPDATE_AVAILABILITY, id, availability),
      updateLastPlayed: (id, playedAt) =>
        invoke(IPC_CHANNELS.TRACKS_UPDATE_LAST_PLAYED, id, playedAt),
      remove: (id) => invoke(IPC_CHANNELS.TRACKS_DELETE, id),
    },
    videos: {
      list: (folderId) => invoke(IPC_CHANNELS.VIDEOS_LIST, folderId),
      get: (id) => invoke(IPC_CHANNELS.VIDEOS_GET, id),
      upsert: (record) => invoke(IPC_CHANNELS.VIDEOS_UPSERT, record),
      upsertMany: (records) => invoke(IPC_CHANNELS.VIDEOS_UPSERT_MANY, records),
      updateResumePosition: (id, sec) => invoke(IPC_CHANNELS.VIDEOS_UPDATE_RESUME, id, sec),
      updateAvailability: (id, availability) =>
        invoke(IPC_CHANNELS.VIDEOS_UPDATE_AVAILABILITY, id, availability),
      updateLastPlayed: (id, playedAt) =>
        invoke(IPC_CHANNELS.VIDEOS_UPDATE_LAST_PLAYED, id, playedAt),
      remove: (id) => invoke(IPC_CHANNELS.VIDEOS_DELETE, id),
    },
    favorites: {
      list: (mediaType) => invoke(IPC_CHANNELS.FAVORITES_LIST, mediaType),
      set: (mediaType, mediaId, favorite) =>
        invoke(IPC_CHANNELS.FAVORITES_SET, mediaType, mediaId, favorite),
      toggle: (mediaType, mediaId) => invoke(IPC_CHANNELS.FAVORITES_TOGGLE, mediaType, mediaId),
    },
    playlists: {
      list: () => invoke(IPC_CHANNELS.PLAYLISTS_LIST),
      get: (id) => invoke(IPC_CHANNELS.PLAYLISTS_GET, id),
      create: (input) => invoke(IPC_CHANNELS.PLAYLISTS_CREATE, input),
      update: (input) => invoke(IPC_CHANNELS.PLAYLISTS_UPDATE, input),
      remove: (id) => invoke(IPC_CHANNELS.PLAYLISTS_DELETE, id),
      addItem: (input) => invoke(IPC_CHANNELS.PLAYLISTS_ADD_ITEM, input),
      removeItem: (playlistId, itemId) =>
        invoke(IPC_CHANNELS.PLAYLISTS_REMOVE_ITEM, playlistId, itemId),
      reorderItems: (playlistId, orderedItemIds) =>
        invoke(IPC_CHANNELS.PLAYLISTS_REORDER_ITEMS, playlistId, orderedItemIds),
    },
    settings: {
      getAll: () => invoke(IPC_CHANNELS.SETTINGS_GET_ALL),
      get: (key) => invoke(IPC_CHANNELS.SETTINGS_GET, key),
      set: (key, value) => invoke(IPC_CHANNELS.SETTINGS_SET, key, value),
      setMany: (entries) => invoke(IPC_CHANNELS.SETTINGS_SET_MANY, entries),
      remove: (key) => invoke(IPC_CHANNELS.SETTINGS_DELETE, key),
    },
    searches: {
      list: (limit) => invoke(IPC_CHANNELS.SEARCHES_LIST, limit),
      record: (query, maxItems) => invoke(IPC_CHANNELS.SEARCHES_RECORD, query, maxItems),
      remove: (id) => invoke(IPC_CHANNELS.SEARCHES_REMOVE, id),
      clear: () => invoke(IPC_CHANNELS.SEARCHES_CLEAR),
    },
    queue: {
      list: (section) => invoke(IPC_CHANNELS.QUEUE_LIST, section),
      append: (input) => invoke(IPC_CHANNELS.QUEUE_APPEND, input),
      replaceSection: (section, items) =>
        invoke(IPC_CHANNELS.QUEUE_REPLACE_SECTION, section, items),
      replaceAll: (items) => invoke(IPC_CHANNELS.QUEUE_REPLACE_ALL, items),
      remove: (id) => invoke(IPC_CHANNELS.QUEUE_REMOVE, id),
      reorderSection: (section, orderedIds) =>
        invoke(IPC_CHANNELS.QUEUE_REORDER_SECTION, section, orderedIds),
      clear: () => invoke(IPC_CHANNELS.QUEUE_CLEAR),
    },
    playback: {
      get: () => invoke(IPC_CHANNELS.PLAYBACK_GET),
      save: (state) => invoke(IPC_CHANNELS.PLAYBACK_SAVE, state),
      reset: () => invoke(IPC_CHANNELS.PLAYBACK_RESET),
    },
    artwork: {
      list: () => invoke(IPC_CHANNELS.ARTWORK_LIST),
      get: (albumId) => invoke(IPC_CHANNELS.ARTWORK_GET, albumId),
      save: (input) => invoke(IPC_CHANNELS.ARTWORK_SAVE, input),
      remove: (albumId) => invoke(IPC_CHANNELS.ARTWORK_REMOVE, albumId),
    },
  };

  return { dbm, db };
}

describe('Aidem Phase 03E Electron persistence adapter & bridge selection', () => {
  it('selects mockLibraryAdapter when no Electron bridge is attached', () => {
    const previousWindow = (globalThis as { window?: unknown }).window;
    delete (globalThis as { window?: unknown }).window;
    try {
      const service = getLibraryService();
      assert.equal(service.isDesktopRuntime, false);
      assert.equal(service.sourceKind, 'mock-preview');
      assert.equal(service.persistence, undefined);
    } finally {
      if (previousWindow !== undefined) {
        (globalThis as { window?: unknown }).window = previousWindow;
      }
    }
  });

  it('selects electron-local adapter when window.aidemAPI.db is present', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aidem-adapter-sel-'));
    const { dbm, db } = buildBridgeDb(path.join(dir, 'aidem.db'), path.join(dir, 'artwork'));
    const previousWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      aidemAPI: { isDesktopRuntime: true, runtimeLabel: 'Electron Desktop', db },
    };
    try {
      const service = getLibraryService();
      assert.equal(service.isDesktopRuntime, true);
      assert.equal(service.sourceKind, 'electron-local');
      assert.ok(service.persistence);
    } finally {
      if (previousWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = previousWindow;
      }
      dbm.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('persists and restores all Aidem slices across database reopen including missing playlist entries and binary artwork', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aidem-adapter-e2e-'));
    const dbPath = path.join(dir, 'aidem.db');
    const artworkDir = path.join(dir, 'artwork');

    try {
      // Session 1: write data through Electron adapter
      const first = buildBridgeDb(dbPath, artworkDir);
      const adapter1 = createElectronLibraryAdapter(first.db);
      const p1 = adapter1.persistence!;

      await p1.upsertFolder({
        id: 'folder-v1',
        name: 'Documentaries',
        path: 'D:\\Media\\Videos\\Docs',
        parentId: null,
        mediaType: 'video',
        dateModified: '2026-12-01T10:00:00.000Z',
      });

      await p1.upsertTrack({
        type: 'audio',
        id: 'trk-1',
        filePath: 'D:\\Media\\Music\\A.flac',
        title: 'Horizon',
        artist: 'Kaito',
        album: 'Daybreak',
        year: 2025,
        genre: 'Ambient',
        trackNumber: 1,
        format: 'FLAC',
        bitrateKbps: 980,
        sampleRateHz: 48000,
        durationSec: 210,
        fileSizeBytes: 18_000_000,
        availability: 'available',
        dateAdded: '2026-12-01T10:00:00.000Z',
        isFavorite: false,
      });

      await p1.upsertVideo({
        type: 'video',
        id: 'vid-1',
        filePath: 'D:\\Media\\Videos\\Docs\\Film.mkv',
        folderId: 'folder-v1',
        folderLabel: 'Documentaries',
        title: 'Quiet Harbor',
        durationSec: 1800,
        fileSizeBytes: 1_200_000_000,
        resumePositionSec: 0,
        resolution: '4K',
        codec: 'HEVC',
        format: 'MKV',
        hasSubtitles: true,
        subtitleLanguages: ['en'],
        availability: 'available',
        dateAdded: '2026-12-01T11:00:00.000Z',
      });

      await p1.setFavorite('audio', 'trk-1', true);
      await p1.updateVideoResumePosition('vid-1', 645);

      await p1.createPlaylist({
        id: 'pl-1',
        name: 'Evening',
        description: 'Calm tracks',
        createdAt: '2026-12-01T12:00:00.000Z',
        updatedAt: '2026-12-01T12:00:00.000Z',
        items: [
          {
            id: 'pli-1',
            mediaId: 'trk-1',
            mediaType: 'audio',
            addedAt: '2026-12-01T12:00:00.000Z',
            lastKnownPath: 'D:\\Media\\Music\\A.flac',
            lastKnownTitle: 'Horizon',
            lastKnownSubtitle: 'Kaito',
          },
          {
            id: 'pli-missing',
            mediaId: 'trk-removed',
            mediaType: 'audio',
            addedAt: '2026-12-01T12:01:00.000Z',
            lastKnownPath: 'D:\\Media\\Music\\Gone.mp3',
            lastKnownTitle: 'Lost Signal',
            lastKnownSubtitle: 'Archive',
          },
        ],
      });

      await p1.saveSettings({
        ...DEFAULT_APP_SETTINGS,
        appearance: { ...DEFAULT_APP_SETTINGS.appearance, theme: 'light' },
      });
      await p1.saveSidebarCollapsed(true);
      await p1.recordRecentSearch('Horizon', 10);
      await p1.replaceQueue([
        { id: 'q-1', mediaId: 'trk-1', mediaType: 'audio', section: 'up-next' },
        { id: 'q-2', mediaId: 'vid-1', mediaType: 'video', section: 'play-later' },
      ]);
      await p1.savePlaybackState({
        currentMediaId: 'vid-1',
        currentMediaType: 'video',
        positionSec: 645,
        volume: 64,
        muted: false,
        shuffleEnabled: true,
        repeatMode: 'all',
        playbackSpeed: 1.25,
        context: { kind: 'playlist', playlistId: 'pl-1', label: 'Evening' },
      });

      const savedArtwork = await adapter1.saveCustomArtwork({
        albumId: 'alb-kaito--daybreak',
        fileName: 'cover.png',
        mimeType: 'image/png',
        bytes: VALID_PNG,
        updatedAt: '2026-12-01T12:05:00.000Z',
      });
      assert.match(savedArtwork.dataUrl, /^aidem-artwork:\/\/local\/[0-9a-f-]+\.png$/);

      first.dbm.close();

      // Session 2: reopen fresh DB connection and restore everything
      const second = buildBridgeDb(dbPath, artworkDir);
      const adapter2 = createElectronLibraryAdapter(second.db);
      const restored = await adapter2.persistence!.loadPersistedState();

      assert.equal(restored.snapshot.source, 'electron-local');
      assert.equal(restored.snapshot.folders.length, 1);
      assert.equal(restored.snapshot.tracks.length, 1);
      assert.equal(restored.snapshot.tracks[0].isFavorite, true);
      assert.equal(restored.snapshot.videos[0].resumePositionSec, 645);
      assert.equal(restored.playlists.length, 1);
      assert.equal(restored.playlists[0].items.length, 2);
      assert.equal(restored.playlists[0].items[1].isMissing, true);
      assert.equal(restored.playlists[0].items[1].lastKnownTitle, 'Lost Signal');
      assert.equal(restored.settings?.appearance.theme, 'light');
      assert.equal(restored.sidebarCollapsed, true);
      assert.equal(restored.recentSearches[0]?.query, 'Horizon');
      assert.deepEqual(restored.queue.map((q) => q.id), ['q-1', 'q-2']);
      assert.equal(restored.playbackState?.currentMediaId, 'vid-1');
      assert.equal(restored.playbackState?.volume, 64);
      assert.equal(restored.playbackState?.repeatMode, 'all');
      assert.equal(restored.playbackState?.playbackSpeed, 1.25);
      assert.equal(restored.customArtwork['alb-kaito--daybreak']?.dataUrl, savedArtwork.dataUrl);

      second.dbm.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
