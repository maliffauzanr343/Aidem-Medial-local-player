import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleArtworkProtocolRequest } from '../artwork/artworkProtocol';
import {
  ArtworkStorageError,
  ArtworkStorageService,
  MAX_ARTWORK_FILE_BYTES,
} from '../artwork/artworkStorage';
import { openAidemDatabase, type AidemDatabaseManager } from '../database';
import {
  IPC_CHANNELS,
  type DesktopRuntimeInfoDTO,
  type IpcResult,
  type StoredArtworkDTO,
} from './contracts';
import { registerAidemIpcHandlers, type IpcMainLike } from './handlers';

// Minimal valid image headers/payloads matching magic-byte checks
const VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPEG = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
  0x49, 0x46, 0x00, 0x01,
]);
const VALID_WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);
const VALID_GIF = new Uint8Array([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00,
  0x01, 0x00, 0x80, 0x00,
]);
const VALID_AVIF = new Uint8Array([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70,
  0x61, 0x76, 0x69, 0x66, 0x00, 0x00, 0x00, 0x00,
  0x61, 0x76, 0x69, 0x66, 0x6d, 0x69, 0x66, 0x31,
]);

interface Harness {
  dir: string;
  dbm: AidemDatabaseManager;
  artworkStorage: ArtworkStorageService;
  invoke: <T>(channel: string, args?: unknown[], senderUrl?: string) => Promise<IpcResult<T>>;
  invokeRaw: <T>(channel: string, args?: unknown[], senderUrl?: string) => Promise<T>;
  setDbAvailable: (available: boolean) => void;
  cleanup: () => void;
}

function createHarness(): Harness {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aidem-ipc-test-'));
  const dbPath = path.join(dir, 'aidem.db');
  const artworkDir = path.join(dir, 'artwork');
  const dbm = openAidemDatabase({ dbPath });
  const artworkStorage = new ArtworkStorageService(artworkDir);
  let dbAvailable = true;

  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>();
  const mockIpcMain: IpcMainLike = {
    handle(channel, listener) {
      handlers.set(channel, listener as (event: unknown, ...args: unknown[]) => unknown);
    },
  };

  registerAidemIpcHandlers({
    ipcMain: mockIpcMain,
    isTrustedSender: (url) => url === 'http://127.0.0.1:5173/',
    getDatabaseManager: () => (dbAvailable ? dbm : null),
    getArtworkStorage: () => artworkStorage,
    getRuntimeInfo: (): DesktopRuntimeInfoDTO => ({
      platform: process.platform,
      arch: process.arch,
      electronVersion: '44.13.3',
      appVersion: '0.0.0',
      runtimeLabel: 'Test Electron Desktop',
    }),
  });

  const makeEvent = (senderUrl: string) => ({
    senderFrame: { url: senderUrl },
    sender: { getURL: () => senderUrl },
  });

  return {
    dir,
    dbm,
    artworkStorage,
    async invoke<T>(channel: string, args: unknown[] = [], senderUrl = 'http://127.0.0.1:5173/') {
      const handler = handlers.get(channel);
      assert.ok(handler, `No handler registered for ${channel}`);
      return (await handler(makeEvent(senderUrl), ...args)) as IpcResult<T>;
    },
    async invokeRaw<T>(channel: string, args: unknown[] = [], senderUrl = 'http://127.0.0.1:5173/') {
      const handler = handlers.get(channel);
      assert.ok(handler, `No handler registered for ${channel}`);
      return (await handler(makeEvent(senderUrl), ...args)) as T;
    },
    setDbAvailable(available: boolean) {
      dbAvailable = available;
    },
    cleanup() {
      dbm.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

describe('Aidem Phase 03D secure IPC contract & artwork storage', () => {
  it('enforces sender validation across IPC handlers and reports unavailable database cleanly', async () => {
    const h = createHarness();
    try {
      const unauthorized = await h.invoke(IPC_CHANNELS.TRACKS_LIST, [], 'https://evil.example/');
      assert.equal(unauthorized.ok, false);
      if (!unauthorized.ok) assert.equal(unauthorized.error.code, 'UNAUTHORIZED_SENDER');

      const emptySender = await h.invoke(IPC_CHANNELS.SETTINGS_GET_ALL, [], '');
      assert.equal(emptySender.ok, false);
      if (!emptySender.ok) assert.equal(emptySender.error.code, 'UNAUTHORIZED_SENDER');

      await assert.rejects(
        () => h.invokeRaw(IPC_CHANNELS.RUNTIME_GET_INFO, [], 'https://evil.example/'),
        /Unauthorized IPC sender/,
      );

      const runtimeInfo = await h.invokeRaw<DesktopRuntimeInfoDTO>(IPC_CHANNELS.RUNTIME_GET_INFO);
      assert.equal(runtimeInfo.electronVersion, '44.13.3');

      h.setDbAvailable(false);
      const unavailable = await h.invoke(IPC_CHANNELS.PLAYBACK_GET);
      assert.equal(unavailable.ok, false);
      if (!unavailable.ok) assert.equal(unavailable.error.code, 'DATABASE_UNAVAILABLE');
    } finally {
      h.cleanup();
    }
  });

  it('validates and rejects malformed IPC arguments without crashing or leaking SQL errors', async () => {
    const h = createHarness();
    try {
      const badFolder = await h.invoke(IPC_CHANNELS.FOLDERS_UPSERT, [
        { id: '', name: 'Bad', path: 'D:\\Music', parentId: null, mediaType: 'audio', isRoot: true, dateModified: '2026-01-01T00:00:00.000Z' },
      ]);
      assert.equal(badFolder.ok, false);
      if (!badFolder.ok) assert.equal(badFolder.error.code, 'INVALID_INPUT');

      const nullByteTrack = await h.invoke(IPC_CHANNELS.TRACKS_GET, ['track\0bad']);
      assert.equal(nullByteTrack.ok, false);
      if (!nullByteTrack.ok) assert.equal(nullByteTrack.error.code, 'INVALID_INPUT');

      const badDataUrlRef = await h.invoke(IPC_CHANNELS.PLAYLISTS_CREATE, [
        { name: 'Test', coverArtworkRef: 'data:image/png;base64,abc' },
      ]);
      assert.equal(badDataUrlRef.ok, false);
      if (!badDataUrlRef.ok) assert.equal(badDataUrlRef.error.code, 'INVALID_INPUT');

      const badPathRef = await h.invoke(IPC_CHANNELS.PLAYLISTS_CREATE, [
        { name: 'Test', coverArtworkRef: 'C:\\Windows\\System32\\cmd.exe' },
      ]);
      assert.equal(badPathRef.ok, false);
      if (!badPathRef.ok) assert.equal(badPathRef.error.code, 'INVALID_INPUT');

      const badSettingKey = await h.invoke(IPC_CHANNELS.SETTINGS_SET, ['bad key/with slash', true]);
      assert.equal(badSettingKey.ok, false);
      if (!badSettingKey.ok) assert.equal(badSettingKey.error.code, 'INVALID_INPUT');

      const protoObj = JSON.parse('{"__proto__":{"polluted":true}}');
      const protoRejected = await h.invoke(IPC_CHANNELS.SETTINGS_SET, ['theme', protoObj]);
      assert.equal(protoRejected.ok, false);
      if (!protoRejected.ok) assert.equal(protoRejected.error.code, 'INVALID_INPUT');

      const badPlayback = await h.invoke(IPC_CHANNELS.PLAYBACK_SAVE, [{
        currentMediaId: 'track-1',
        currentMediaType: null,
        positionSec: -5,
        volume: 1.5,
        isMuted: false,
        shuffleEnabled: false,
        repeatMode: 'off',
        playbackRate: 1,
        context: null,
      }]);
      assert.equal(badPlayback.ok, false);
      if (!badPlayback.ok) assert.equal(badPlayback.error.code, 'INVALID_INPUT');

      // Duplicate normalized path returns structured CONFLICT without raw SQL message
      const firstTrack = await h.invoke(IPC_CHANNELS.TRACKS_UPSERT, [{
        id: 't1',
        filePath: 'D:\\Music\\Song.flac',
        folderId: null,
        title: 'Song',
        artist: 'Artist',
        album: 'Album',
        year: 2025,
        genre: 'Electronic',
        trackNumber: 1,
        format: 'FLAC',
        bitrateKbps: 1000,
        sampleRateHz: 48000,
        durationSec: 200,
        fileSizeBytes: 10_000_000,
        availability: 'available',
        dateAdded: '2026-01-01T00:00:00.000Z',
      }]);
      assert.equal(firstTrack.ok, true);

      const dupTrack = await h.invoke(IPC_CHANNELS.TRACKS_UPSERT, [{
        id: 't2',
        filePath: 'd:/music/song.flac',
        folderId: null,
        title: 'Song 2',
        artist: 'Artist',
        album: 'Album',
        year: 2025,
        genre: 'Electronic',
        trackNumber: 2,
        format: 'FLAC',
        bitrateKbps: 1000,
        sampleRateHz: 48000,
        durationSec: 200,
        fileSizeBytes: 10_000_000,
        availability: 'available',
        dateAdded: '2026-01-01T00:00:00.000Z',
      }]);
      assert.equal(dupTrack.ok, false);
      if (!dupTrack.ok) {
        assert.equal(dupTrack.error.code, 'CONFLICT');
        assert.ok(!/SQLITE_CONSTRAINT/i.test(dupTrack.error.message));
      }
    } finally {
      h.cleanup();
    }
  });

  it('supports all database IPC operations end-to-end against Phase 03C repositories', async () => {
    const h = createHarness();
    try {
      // Folders
      assert.equal((await h.invoke(IPC_CHANNELS.FOLDERS_UPSERT, [{
        id: 'f1',
        name: 'Music',
        path: 'D:\\Music',
        parentId: null,
        mediaType: 'audio',
        isRoot: true,
        dateModified: '2026-01-01T00:00:00.000Z',
      }])).ok, true);
      const foldersList = await h.invoke<unknown[]>(IPC_CHANNELS.FOLDERS_LIST);
      assert.equal(foldersList.ok && foldersList.data.length, 1);

      // Tracks
      assert.equal((await h.invoke(IPC_CHANNELS.TRACKS_UPSERT_MANY, [[
        {
          id: 't1',
          filePath: 'D:\\Music\\01.flac',
          folderId: 'f1',
          title: 'Track One',
          artist: 'Artist A',
          album: 'Album A',
          year: 2025,
          genre: 'Ambient',
          trackNumber: 1,
          format: 'FLAC',
          bitrateKbps: 900,
          sampleRateHz: 48000,
          durationSec: 180,
          fileSizeBytes: 15_000_000,
          availability: 'available',
          dateAdded: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 't2',
          filePath: 'D:\\Music\\02.mp3',
          folderId: 'f1',
          title: 'Track Two',
          artist: 'Artist A',
          album: 'Album A',
          year: 2025,
          genre: 'Ambient',
          trackNumber: 2,
          format: 'MP3',
          bitrateKbps: 320,
          sampleRateHz: 44100,
          durationSec: 210,
          fileSizeBytes: 8_000_000,
          availability: 'available',
          dateAdded: '2026-01-02T00:00:00.000Z',
        },
      ]])).ok, true);
      assert.equal((await h.invoke(IPC_CHANNELS.TRACKS_UPDATE_AVAILABILITY, ['t2', 'missing'])).ok, true);
      assert.equal((await h.invoke(IPC_CHANNELS.TRACKS_UPDATE_LAST_PLAYED, ['t1', '2026-02-01T00:00:00.000Z'])).ok, true);

      // Videos
      assert.equal((await h.invoke(IPC_CHANNELS.VIDEOS_UPSERT, [{
        id: 'v1',
        filePath: 'D:\\Videos\\clip.mkv',
        folderId: null,
        folderLabel: 'Videos',
        title: 'Clip',
        durationSec: 600,
        fileSizeBytes: 500_000_000,
        resumePositionSec: 0,
        resolution: '1080p',
        codec: 'H.264',
        format: 'MKV',
        hasSubtitles: true,
        subtitleLanguages: ['en'],
        availability: 'available',
        dateAdded: '2026-01-03T00:00:00.000Z',
      }])).ok, true);
      assert.equal((await h.invoke(IPC_CHANNELS.VIDEOS_UPDATE_RESUME, ['v1', 120])).ok, true);

      // Favorites
      const favToggle = await h.invoke<boolean>(IPC_CHANNELS.FAVORITES_TOGGLE, ['audio', 't1']);
      assert.equal(favToggle.ok && favToggle.data, true);
      assert.equal((await h.invoke(IPC_CHANNELS.FAVORITES_SET, ['video', 'v1', true])).ok, true);

      // Playlists
      const createdPl = await h.invoke<{ id: string }>(IPC_CHANNELS.PLAYLISTS_CREATE, [
        { name: 'Focus', description: 'Deep work' },
      ]);
      assert.equal(createdPl.ok, true);
      if (!createdPl.ok) return;

      const pi1 = await h.invoke<{ id: string }>(IPC_CHANNELS.PLAYLISTS_ADD_ITEM, [
        { playlistId: createdPl.data.id, mediaId: 't1', mediaType: 'audio', lastKnownTitle: 'Track One' },
      ]);
      const pi2 = await h.invoke<{ id: string }>(IPC_CHANNELS.PLAYLISTS_ADD_ITEM, [
        { playlistId: createdPl.data.id, mediaId: 't2', mediaType: 'audio', lastKnownTitle: 'Track Two' },
      ]);
      assert.equal(pi1.ok && pi2.ok, true);
      if (!pi1.ok || !pi2.ok) return;

      const reordered = await h.invoke<Array<{ mediaId: string }>>(IPC_CHANNELS.PLAYLISTS_REORDER_ITEMS, [
        createdPl.data.id,
        [pi2.data.id, pi1.data.id],
      ]);
      assert.deepEqual(reordered.ok ? reordered.data.map((i) => i.mediaId) : [], ['t2', 't1']);
      assert.equal((await h.invoke(IPC_CHANNELS.PLAYLISTS_REMOVE_ITEM, [createdPl.data.id, pi2.data.id])).ok, true);
      assert.equal((await h.invoke(IPC_CHANNELS.PLAYLISTS_UPDATE, [{ id: createdPl.data.id, name: 'Focus Mix' }])).ok, true);

      // Settings
      assert.equal((await h.invoke(IPC_CHANNELS.SETTINGS_SET, ['appearance.theme', 'dark'])).ok, true);
      assert.equal((await h.invoke(IPC_CHANNELS.SETTINGS_SET_MANY, [{ 'playback.speed': 1.5, 'library.scanSubfolders': true }])).ok, true);
      const themeSetting = await h.invoke<string>(IPC_CHANNELS.SETTINGS_GET, ['appearance.theme']);
      assert.equal(themeSetting.ok && themeSetting.data, 'dark');
      assert.equal((await h.invoke(IPC_CHANNELS.SETTINGS_DELETE, ['appearance.theme'])).ok, true);

      // Recent searches
      assert.equal((await h.invoke(IPC_CHANNELS.SEARCHES_RECORD, ['Ambient', 5])).ok, true);
      const searches = await h.invoke<Array<{ id: string; query: string }>>(IPC_CHANNELS.SEARCHES_LIST, [5]);
      assert.equal(searches.ok && searches.data[0]?.query, 'Ambient');
      assert.equal((await h.invoke(IPC_CHANNELS.SEARCHES_CLEAR)).ok, true);

      // Queue
      const q1 = await h.invoke<{ id: string }>(IPC_CHANNELS.QUEUE_APPEND, [
        { mediaId: 't1', mediaType: 'audio', section: 'up-next' },
      ]);
      assert.equal(q1.ok, true);
      const replaced = await h.invoke<Array<{ mediaId: string }>>(IPC_CHANNELS.QUEUE_REPLACE_SECTION, [
        'play-later',
        [{ mediaId: 'v1', mediaType: 'video' }],
      ]);
      assert.equal(replaced.ok && replaced.data[0]?.mediaId, 'v1');
      assert.equal((await h.invoke(IPC_CHANNELS.QUEUE_CLEAR)).ok, true);

      // Playback state
      const savedPlayback = await h.invoke<{ currentMediaId: string }>(IPC_CHANNELS.PLAYBACK_SAVE, [{
        currentMediaId: 't1',
        currentMediaType: 'audio',
        positionSec: 42.5,
        volume: 0.65,
        isMuted: false,
        shuffleEnabled: true,
        repeatMode: 'once',
        playbackRate: 1.0,
        context: { kind: 'library', label: 'Songs' },
      }]);
      assert.equal(savedPlayback.ok && savedPlayback.data.currentMediaId, 't1');
      const resetPlayback = await h.invoke<{ currentMediaId: string | null }>(IPC_CHANNELS.PLAYBACK_RESET);
      assert.equal(resetPlayback.ok && resetPlayback.data.currentMediaId, null);
    } finally {
      h.cleanup();
    }
  });

  it('saves, serves, replaces, and deletes custom artwork securely while blocking invalid formats, base64, oversized files, and traversal', async () => {
    const h = createHarness();
    try {
      // Test all 5 supported image formats
      const formats: Array<[string, string, Uint8Array]> = [
        ['alb-png', 'image/png', VALID_PNG],
        ['alb-jpg', 'image/jpeg', VALID_JPEG],
        ['alb-webp', 'image/webp', VALID_WEBP],
        ['alb-gif', 'image/gif', VALID_GIF],
        ['alb-avif', 'image/avif', VALID_AVIF],
      ];

      for (const [albumId, mimeType, bytes] of formats) {
        const res = await h.invoke<StoredArtworkDTO>(IPC_CHANNELS.ARTWORK_SAVE, [
          { albumId, fileName: `../../weird name/${albumId}.bin`, mimeType, bytes },
        ]);
        assert.equal(res.ok, true, `Failed saving ${mimeType}`);
        if (!res.ok) continue;

        assert.match(res.data.artworkUrl, /^aidem-artwork:\/\/local\/[0-9a-f-]+\.(png|jpg|webp|gif|avif)$/);
        assert.ok(!res.data.fileName.includes('/') && !res.data.fileName.includes('..'));

        const dbRecord = h.dbm.repositories.customArtwork.getByAlbumId(albumId);
        assert.ok(dbRecord && !dbRecord.filePath.includes(path.sep) && !dbRecord.filePath.startsWith('data:'));

        const protocolRes = handleArtworkProtocolRequest(h.artworkStorage, res.data.artworkUrl, 'GET');
        assert.equal(protocolRes.status, 200);
        assert.equal(protocolRes.headers.get('Content-Type'), mimeType);
        assert.equal(protocolRes.headers.get('X-Content-Type-Options'), 'nosniff');
        const servedBytes = new Uint8Array(await protocolRes.arrayBuffer());
        assert.deepEqual(servedBytes, bytes);
      }

      // Replace existing artwork removes old file from disk
      const beforeReplace = h.dbm.repositories.customArtwork.getByAlbumId('alb-png')!;
      const oldDiskPath = path.join(h.artworkStorage.artworkDir, beforeReplace.filePath);
      assert.equal(fs.existsSync(oldDiskPath), true);

      const replaced = await h.invoke<StoredArtworkDTO>(IPC_CHANNELS.ARTWORK_SAVE, [
        { albumId: 'alb-png', fileName: 'new.webp', mimeType: 'image/webp', bytes: VALID_WEBP },
      ]);
      assert.equal(replaced.ok, true);
      assert.equal(fs.existsSync(oldDiskPath), false);

      // Remove deletes DB row and disk file
      const afterReplace = h.dbm.repositories.customArtwork.getByAlbumId('alb-png')!;
      const newDiskPath = path.join(h.artworkStorage.artworkDir, afterReplace.filePath);
      assert.equal(fs.existsSync(newDiskPath), true);

      const removed = await h.invoke<boolean>(IPC_CHANNELS.ARTWORK_REMOVE, ['alb-png']);
      assert.equal(removed.ok && removed.data, true);
      assert.equal(fs.existsSync(newDiskPath), false);
      assert.equal((await h.invoke(IPC_CHANNELS.ARTWORK_GET, ['alb-png'])).ok, true);
      assert.equal(handleArtworkProtocolRequest(h.artworkStorage, replaced.ok ? replaced.data.artworkUrl : '', 'GET').status, 404);

      // Reject unsupported format (SVG), MIME spoofing, empty bytes, base64 string, oversized buffer
      const svgRejected = await h.invoke(IPC_CHANNELS.ARTWORK_SAVE, [
        { albumId: 'bad-svg', fileName: 'evil.svg', mimeType: 'image/svg+xml', bytes: Buffer.from('<svg></svg>') },
      ]);
      assert.equal(svgRejected.ok, false);
      if (!svgRejected.ok) assert.equal(svgRejected.error.code, 'ARTWORK_INVALID_FORMAT');

      const spoofed = await h.invoke(IPC_CHANNELS.ARTWORK_SAVE, [
        { albumId: 'bad-spoof', fileName: 'fake.jpg', mimeType: 'image/jpeg', bytes: VALID_PNG },
      ]);
      assert.equal(spoofed.ok, false);
      if (!spoofed.ok) assert.equal(spoofed.error.code, 'ARTWORK_INVALID_FORMAT');

      const base64Rejected = await h.invoke(IPC_CHANNELS.ARTWORK_SAVE, [
        { albumId: 'bad-b64', fileName: 'b64.png', mimeType: 'image/png', bytes: 'iVBORw0KGgo=' },
      ]);
      assert.equal(base64Rejected.ok, false);
      if (!base64Rejected.ok) assert.equal(base64Rejected.error.code, 'INVALID_INPUT');

      const oversized = await h.invoke(IPC_CHANNELS.ARTWORK_SAVE, [
        {
          albumId: 'bad-big',
          fileName: 'huge.png',
          mimeType: 'image/png',
          bytes: new Uint8Array(MAX_ARTWORK_FILE_BYTES + 1),
        },
      ]);
      assert.equal(oversized.ok, false);
      if (!oversized.ok) assert.equal(oversized.error.code, 'ARTWORK_TOO_LARGE');

      // Path traversal protections on storage service and custom protocol
      for (const malicious of [
        '../aidem.db',
        '..\\aidem.db',
        'sub/image.png',
        'image.png\0.jpg',
        '%2e%2e%2faidem.db',
        '/etc/passwd',
      ]) {
        assert.throws(() => h.artworkStorage.resolveSafePath(malicious), ArtworkStorageError);
      }

      assert.equal(handleArtworkProtocolRequest(h.artworkStorage, 'aidem-artwork://local/../aidem.db', 'GET').status, 403);
      assert.equal(handleArtworkProtocolRequest(h.artworkStorage, 'aidem-artwork://local/%2e%2e%2faidem.db', 'GET').status, 403);
      assert.equal(handleArtworkProtocolRequest(h.artworkStorage, 'aidem-artwork://local/sub/image.png', 'GET').status, 403);
      assert.equal(handleArtworkProtocolRequest(h.artworkStorage, 'aidem-artwork://other/12345678.png', 'GET').status, 403);
      assert.equal(handleArtworkProtocolRequest(h.artworkStorage, 'aidem-artwork://local/12345678.png', 'POST').status, 405);

      // Symlink escaping artworkDir must be denied
      const outsideFile = path.join(h.dir, 'secret.png');
      fs.writeFileSync(outsideFile, VALID_PNG);
      const symlinkName = '11111111-2222-3333-4444-555555555555.png';
      fs.symlinkSync(outsideFile, path.join(h.artworkStorage.artworkDir, symlinkName));
      assert.equal(
        handleArtworkProtocolRequest(h.artworkStorage, `aidem-artwork://local/${symlinkName}`, 'GET').status,
        403,
      );
    } finally {
      h.cleanup();
    }
  });
});
