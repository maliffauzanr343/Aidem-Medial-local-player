import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DatabaseVersionError,
  INITIAL_MIGRATIONS,
  listAppliedMigrations,
  openAidemDatabase,
  type MediaFolderRecord,
  type Migration,
  type TrackRecord,
  type VideoRecord,
} from './index';

function withTempDbDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aidem-db-test-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function makeFolder(overrides: Partial<MediaFolderRecord> = {}): MediaFolderRecord {
  return {
    id: 'folder-music-1',
    name: 'Music Root',
    path: 'D:\\Media\\Music',
    parentId: null,
    mediaType: 'audio',
    isRoot: true,
    dateModified: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeTrack(overrides: Partial<TrackRecord> = {}): TrackRecord {
  return {
    id: 'track-1',
    filePath: 'D:\\Media\\Music\\Artist\\Album\\01.flac',
    folderId: 'folder-music-1',
    title: 'Opening Theme',
    artist: 'Aidem Composer',
    album: 'Nocturne',
    albumArtist: 'Aidem Composer',
    year: 2025,
    genre: 'Electronic',
    trackNumber: 1,
    format: 'FLAC',
    bitrateKbps: 1024,
    sampleRateHz: 48000,
    durationSec: 215.5,
    fileSizeBytes: 28_000_000,
    availability: 'available',
    artworkRef: 'artwork/nocturne.jpg',
    artworkPalette: {
      id: 'pal-1',
      primary: '#112233',
      secondary: '#445566',
      accent: '#778899',
      variant: 'vinyl',
    },
    dateAdded: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeVideo(overrides: Partial<VideoRecord> = {}): VideoRecord {
  return {
    id: 'video-1',
    filePath: 'D:\\Media\\Videos\\Demo.mkv',
    folderId: null,
    folderLabel: 'Videos',
    title: 'Demo Film',
    durationSec: 1800,
    fileSizeBytes: 1_500_000_000,
    resumePositionSec: 0,
    resolution: '4K',
    codec: 'HEVC',
    format: 'MKV',
    hasSubtitles: true,
    subtitleLanguages: ['en', 'id'],
    availability: 'available',
    artworkRef: 'artwork/demo-thumb.jpg',
    dateAdded: '2026-12-02T12:00:00.000Z',
    ...overrides,
  };
}

const EXPECTED_TABLES = [
  'schema_migrations',
  'media_folders',
  'tracks',
  'videos',
  'favorites',
  'playlists',
  'playlist_items',
  'custom_album_artwork',
  'app_settings',
  'recent_searches',
  'queue_items',
  'playback_state',
];

describe('Aidem Phase 03C SQLite core, migrations, and repositories', () => {
  it('initializes all 12 tables with required PRAGMAs and runs migrations only once', () => {
    withTempDbDir((dir) => {
      const dbPath = path.join(dir, 'aidem.db');
      const first = openAidemDatabase({ dbPath });

      assert.equal(fs.existsSync(dbPath), true);
      assert.equal(first.initResult.status, 'ok');
      assert.deepEqual(first.initResult.migrationsApplied, [1]);

      const pragmas = first.getPragmas();
      assert.equal(pragmas.foreignKeys, 1);
      assert.equal(pragmas.journalMode, 'wal');
      assert.equal(pragmas.synchronous, 1); // NORMAL
      assert.equal(pragmas.busyTimeout, 5000);

      const tableRows = first
        .getConnection()
        .prepare(
          `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC`,
        )
        .all() as Array<{ name: string }>;
      const actualTables = tableRows.map((row) => row.name);
      for (const table of EXPECTED_TABLES) {
        assert.ok(actualTables.includes(table), `Missing table: ${table}`);
      }

      assert.equal(listAppliedMigrations(first.getConnection()).length, 1);
      first.close();

      const second = openAidemDatabase({ dbPath });
      assert.deepEqual(second.initResult.migrationsApplied, []);
      assert.equal(second.initResult.backupPath, null);
      assert.equal(listAppliedMigrations(second.getConnection()).length, 1);
      second.close();
    });
  });

  it('backs up existing database before applying forward migrations and rejects newer schema versions', () => {
    withTempDbDir((dir) => {
      const dbPath = path.join(dir, 'aidem.db');
      const v1 = openAidemDatabase({ dbPath });
      v1.repositories.mediaFolders.upsert(makeFolder());
      v1.repositories.tracks.upsert(makeTrack());
      v1.close();

      const v2Migrations: readonly Migration[] = [
        ...INITIAL_MIGRATIONS,
        {
          version: 2,
          name: '002_add_notes_column',
          sql: `ALTER TABLE playlists ADD COLUMN notes TEXT NOT NULL DEFAULT '';`,
        },
      ];

      const v2 = openAidemDatabase({ dbPath, migrations: v2Migrations });
      assert.deepEqual(v2.initResult.migrationsApplied, [2]);
      assert.ok(v2.initResult.backupPath && fs.existsSync(v2.initResult.backupPath));
      assert.equal(v2.repositories.tracks.getById('track-1')?.title, 'Opening Theme');
      v2.close();

      // Downgrading (app only knows v1 while DB is at v2) must fail explicitly.
      assert.throws(() => {
        openAidemDatabase({ dbPath, migrations: INITIAL_MIGRATIONS });
      }, DatabaseVersionError);
    });
  });

  it('rolls back failed migrations atomically', () => {
    withTempDbDir((dir) => {
      const dbPath = path.join(dir, 'aidem.db');
      const v1 = openAidemDatabase({ dbPath });
      v1.close();

      const brokenMigrations: readonly Migration[] = [
        ...INITIAL_MIGRATIONS,
        {
          version: 2,
          name: '002_broken_migration',
          sql: `CREATE TABLE temp_should_rollback (id TEXT PRIMARY KEY); INVALID SQL;`,
        },
      ];

      assert.throws(() => {
        openAidemDatabase({ dbPath, migrations: brokenMigrations });
      });

      const reopened = openAidemDatabase({ dbPath, migrations: INITIAL_MIGRATIONS });
      assert.equal(listAppliedMigrations(reopened.getConnection()).length, 1);
      const exists = reopened
        .getConnection()
        .prepare(`SELECT COUNT(*) AS c FROM sqlite_master WHERE type = 'table' AND name = 'temp_should_rollback'`)
        .get() as { c: number };
      assert.equal(exists.c, 0);
      reopened.close();
    });
  });

  it('performs full CRUD across repositories and persists across close/reopen', () => {
    withTempDbDir((dir) => {
      const dbPath = path.join(dir, 'aidem.db');
      const dbm = openAidemDatabase({ dbPath });
      const {
        mediaFolders,
        tracks,
        videos,
        favorites,
        playlists,
        customArtwork,
        settings,
        recentSearches,
        queue,
        playbackState,
      } = dbm.repositories;

      mediaFolders.upsert(makeFolder());
      mediaFolders.upsert(
        makeFolder({
          id: 'folder-videos-1',
          name: 'Videos Root',
          path: 'D:\\Media\\Videos',
          mediaType: 'video',
        }),
      );

      tracks.upsertMany([
        makeTrack(),
        makeTrack({
          id: 'track-2',
          filePath: 'D:\\Media\\Music\\Artist\\Album\\02.flac',
          title: 'Second Dawn',
          trackNumber: 2,
        }),
      ]);
      assert.equal(tracks.getByPath('d:/media/music/artist/album/01.flac')?.id, 'track-1');
      assert.equal(tracks.listByAlbum('nocturne').length, 2);

      videos.upsert(makeVideo({ folderId: 'folder-videos-1' }));
      assert.equal(videos.updateResumePosition('video-1', 420), true);
      assert.equal(videos.getById('video-1')?.resumePositionSec, 420);

      assert.equal(favorites.toggle('audio', 'track-1'), true);
      assert.equal(favorites.isFavorite('audio', 'track-1'), true);
      assert.equal(favorites.add('video', 'video-1').mediaId, 'video-1');

      const pl = playlists.create({ name: 'Late Night', description: 'Ambient mix' });
      const item1 = playlists.addItem({
        playlistId: pl.id,
        mediaId: 'track-1',
        mediaType: 'audio',
        lastKnownPath: 'D:\\Media\\Music\\Artist\\Album\\01.flac',
        lastKnownTitle: 'Opening Theme',
        lastKnownSubtitle: 'Aidem Composer',
      });
      const item2 = playlists.addItem({
        playlistId: pl.id,
        mediaId: 'track-2',
        mediaType: 'audio',
        lastKnownPath: 'D:\\Media\\Music\\Artist\\Album\\02.flac',
        lastKnownTitle: 'Second Dawn',
        lastKnownSubtitle: 'Aidem Composer',
      });
      const reordered = playlists.reorderItems(pl.id, [item2.id, item1.id]);
      assert.deepEqual(reordered.map((item) => item.mediaId), ['track-2', 'track-1']);

      customArtwork.upsert({
        albumId: 'album-1',
        filePath: 'artwork/album-1.webp',
        mimeType: 'image/webp',
        fileName: 'album-1.webp',
        fileSizeBytes: 84_210,
      });

      settings.setMany({
        theme: 'dark',
        playback: { speed: 1.25, volumeBoostPercent: 100 },
      });

      for (let i = 1; i <= 12; i += 1) {
        recentSearches.record(`Query ${i}`, 10);
      }
      assert.equal(recentSearches.list(20).length, 10);
      recentSearches.record('query 5', 10);
      assert.equal(recentSearches.list(10)[0].query, 'query 5');

      const q1 = queue.append({ mediaId: 'track-1', mediaType: 'audio', section: 'up-next' });
      const q2 = queue.append({ mediaId: 'track-2', mediaType: 'audio', section: 'up-next' });
      queue.append({ mediaId: 'video-1', mediaType: 'video', section: 'play-later' });
      assert.deepEqual(queue.reorderSection('up-next', [q2.id, q1.id]).map((q) => q.id), [q2.id, q1.id]);

      playbackState.save({
        currentMediaId: 'track-1',
        currentMediaType: 'audio',
        positionSec: 63.4,
        volume: 0.72,
        isMuted: false,
        shuffleEnabled: true,
        repeatMode: 'all',
        playbackRate: 1.0,
        context: { kind: 'playlist', playlistId: pl.id, label: 'Late Night' },
      });

      dbm.close();

      // Reopen and verify persistence
      const reopened = openAidemDatabase({ dbPath });
      assert.equal(reopened.repositories.mediaFolders.listAll().length, 2);
      assert.equal(reopened.repositories.tracks.listAll().length, 2);
      assert.equal(reopened.repositories.videos.getById('video-1')?.resumePositionSec, 420);
      assert.equal(reopened.repositories.favorites.listAll().length, 2);
      assert.equal(reopened.repositories.playlists.getById(pl.id)?.items.length, 2);
      assert.equal(reopened.repositories.customArtwork.getByAlbumId('album-1')?.filePath, 'artwork/album-1.webp');
      assert.deepEqual(reopened.repositories.settings.get('playback'), {
        speed: 1.25,
        volumeBoostPercent: 100,
      });
      assert.equal(reopened.repositories.recentSearches.list(10).length, 10);
      assert.equal(reopened.repositories.queue.listAll().length, 3);
      assert.equal(reopened.repositories.playbackState.get().currentMediaId, 'track-1');
      assert.equal(reopened.repositories.playbackState.get().repeatMode, 'all');
      reopened.close();
    });
  });

  it('enforces foreign keys, retains missing playlist media references, and rolls back failed batch transactions', () => {
    withTempDbDir((dir) => {
      const dbPath = path.join(dir, 'aidem.db');
      const dbm = openAidemDatabase({ dbPath });
      const { mediaFolders, tracks, favorites, playlists, customArtwork } = dbm.repositories;

      // Invalid folder FK must fail
      assert.throws(() => {
        tracks.upsert(makeTrack({ folderId: 'does-not-exist' }));
      });

      // Invalid favorite FK must fail
      assert.throws(() => {
        favorites.add('audio', 'missing-track-id');
      });

      // Base64 data URL artwork must be rejected by both repository and SQLite CHECK constraint
      assert.throws(() => {
        customArtwork.upsert({
          albumId: 'album-bad',
          filePath: 'data:image/png;base64,iVBORw0KGgo=',
          mimeType: 'image/png',
          fileName: 'bad.png',
          fileSizeBytes: 100,
        });
      });
      assert.throws(() => {
        dbm
          .getConnection()
          .prepare(
            `INSERT INTO custom_album_artwork (album_id, file_path, mime_type, file_name, file_size_bytes, created_at, updated_at)
             VALUES ('album-bad-sql', 'data:image/png;base64,abc', 'image/png', 'bad.png', 10, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')`,
          )
          .run();
      });

      mediaFolders.upsert(makeFolder());
      tracks.upsert(makeTrack());
      favorites.add('audio', 'track-1');

      const playlist = playlists.create({ name: 'Recoverable' });
      playlists.addItem({
        playlistId: playlist.id,
        mediaId: 'track-1',
        mediaType: 'audio',
        lastKnownPath: 'D:\\Media\\Music\\Artist\\Album\\01.flac',
        lastKnownTitle: 'Opening Theme',
      });

      // Failed batch upsert (duplicate normalized_path on second item) rolls back first item
      assert.throws(() => {
        tracks.upsertMany([
          makeTrack({
            id: 'track-good-in-bad-batch',
            filePath: 'D:\\Media\\Music\\Unique.flac',
          }),
          makeTrack({
            id: 'track-dup-path',
            filePath: 'd:/media/music/artist/album/01.flac',
          }),
        ]);
      });
      assert.equal(tracks.getById('track-good-in-bad-batch'), null);

      // Deleting folder sets tracks.folder_id = NULL rather than deleting the track
      assert.equal(mediaFolders.delete('folder-music-1'), true);
      assert.equal(tracks.getById('track-1')?.folderId, null);

      // Deleting track cascades favorite deletion, BUT preserves playlist_items reference for recovery
      assert.equal(tracks.delete('track-1'), true);
      assert.equal(favorites.isFavorite('audio', 'track-1'), false);

      const retainedItems = playlists.getItems(playlist.id);
      assert.equal(retainedItems.length, 1);
      assert.equal(retainedItems[0].isMissing, true);
      assert.equal(retainedItems[0].currentAvailability, 'removed');
      assert.equal(retainedItems[0].lastKnownPath, 'D:\\Media\\Music\\Artist\\Album\\01.flac');
      assert.equal(retainedItems[0].lastKnownTitle, 'Opening Theme');

      // Deleting playlist cascades playlist_items
      assert.equal(playlists.delete(playlist.id), true);
      const countRow = dbm
        .getConnection()
        .prepare(`SELECT COUNT(*) AS c FROM playlist_items WHERE playlist_id = ?`)
        .get(playlist.id) as { c: number };
      assert.equal(countRow.c, 0);

      dbm.close();
    });
  });

  it('quarantines corrupted database files and recovers from latest valid backup', () => {
    withTempDbDir((dir) => {
      const dbPath = path.join(dir, 'aidem.db');
      const initial = openAidemDatabase({ dbPath });
      initial.repositories.playlists.create({ id: 'pl-backup', name: 'Backed Up Playlist' });
      initial.backup('manual-test');
      initial.close();

      // Corrupt the database file
      fs.writeFileSync(dbPath, Buffer.from('NOT_A_VALID_SQLITE_DATABASE_HEADER'));

      const recovered = openAidemDatabase({ dbPath });
      assert.equal(recovered.initResult.status, 'recovered-from-backup');
      assert.equal(recovered.repositories.playlists.getById('pl-backup')?.name, 'Backed Up Playlist');

      const quarantinedFiles = fs
        .readdirSync(dir)
        .filter((name) => name.startsWith('aidem.db.corrupt-'));
      assert.ok(quarantinedFiles.length >= 1);
      recovered.close();
    });
  });
});
