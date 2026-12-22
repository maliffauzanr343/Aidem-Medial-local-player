import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EDGE_CASE_FOLDERS,
  EDGE_CASE_TRACKS,
  EDGE_CASE_VIDEOS,
} from '../data/edgeCaseFixtures';
import { buildLibrarySnapshot, dedupeByFilePath } from '../services/libraryService';
import { compareDateTimestamps } from './format';
import {
  buildAlbumId,
  buildFolderBreadcrumbs,
  getAlphabeticalGroupKey,
  groupByAlphabet,
  isMediaAvailable,
  normalizeAlbumArtist,
  normalizeMediaPath,
  reorderList,
  shuffleArray,
  validateArtworkFile,
} from './library';

describe('Aidem Phase 02.1 library utilities', () => {
  it('groups sorted tracks alphabetically without duplicating or dropping items', () => {
    const sorted = ['99 Bottles', 'Alpha', 'Apricot', 'Beta', 'Delta'].sort((a, b) =>
      a.localeCompare(b)
    );
    const groups = groupByAlphabet(sorted, (s) => s);

    assert.deepEqual(
      groups.map((g) => g.key),
      ['#', 'A', 'B', 'D']
    );
    assert.deepEqual(
      groups.flatMap((g) => g.items),
      sorted
    );

    const desc = [...sorted].reverse();
    const descGroups = groupByAlphabet(desc, (s) => s);
    assert.deepEqual(
      descGroups.map((g) => g.key),
      ['D', 'B', 'A', '#']
    );
    assert.deepEqual(
      descGroups.flatMap((g) => g.items),
      desc
    );
  });

  it('normalizes diacritics and non-alpha characters for group headers', () => {
    assert.equal(getAlphabeticalGroupKey('Élan'), 'E');
    assert.equal(getAlphabeticalGroupKey('  bravo'), 'B');
    assert.equal(getAlphabeticalGroupKey('404'), '#');
    assert.equal(getAlphabeticalGroupKey(''), '#');
  });

  it('shuffles immutably preserving exact membership', () => {
    const original = ['a', 'b', 'c', 'd', 'e'];
    const shuffled = shuffleArray(original, () => 0.25);

    assert.deepEqual(original, ['a', 'b', 'c', 'd', 'e']);
    assert.equal(shuffled.length, original.length);
    assert.deepEqual([...shuffled].sort(), [...original].sort());
  });

  it('reorders first, middle, and last items safely without mutating source', () => {
    const items = [
      { id: '1' },
      { id: '2' },
      { id: '3' },
    ];
    const movedFirstToLast = reorderList(items, 0, 2);
    assert.deepEqual(
      movedFirstToLast.map((i) => i.id),
      ['2', '3', '1']
    );
    assert.equal(movedFirstToLast[2], items[0]);

    const movedLastToFirst = reorderList(items, 2, 0);
    assert.deepEqual(
      movedLastToFirst.map((i) => i.id),
      ['3', '1', '2']
    );
    assert.deepEqual(items.map((i) => i.id), ['1', '2', '3']);
  });

  it('prevents album ID collisions across same-title albums and honors albumArtist', () => {
    const idOne = buildAlbumId('Reflections', 'Artist One');
    const idTwo = buildAlbumId('Reflections', 'Artist Two');
    assert.notEqual(idOne, idTwo);

    const compA = EDGE_CASE_TRACKS.find((t) => t.id === 'fx-trk-inaccessible')!;
    const compB = EDGE_CASE_TRACKS.find((t) => t.id === 'fx-trk-comp-2')!;
    assert.equal(normalizeAlbumArtist(compA), 'Various Artists');
    assert.equal(
      buildAlbumId(compA.album, normalizeAlbumArtist(compA)),
      buildAlbumId(compB.album, normalizeAlbumArtist(compB))
    );
  });

  it('normalizes Windows paths case-insensitively and POSIX paths case-sensitively', () => {
    assert.equal(
      normalizeMediaPath('D:\\Media\\Music\\Artist One\\01 Track.flac'),
      normalizeMediaPath('d:/media/music//artist one/01 track.flac')
    );
    assert.notEqual(
      normalizeMediaPath('/mnt/media/Track.flac'),
      normalizeMediaPath('/mnt/media/track.flac')
    );
    assert.equal(
      normalizeMediaPath('/mnt/media//Album/'),
      '/mnt/media/Album'
    );
  });

  it('dedupes duplicate paths and counts unavailable files from edge case fixtures', () => {
    const deduped = dedupeByFilePath(EDGE_CASE_TRACKS);
    assert.equal(deduped.duplicateCount, 1);

    const snapshot = buildLibrarySnapshot(
      EDGE_CASE_TRACKS,
      EDGE_CASE_VIDEOS,
      EDGE_CASE_FOLDERS,
      'mock-preview'
    );
    assert.equal(snapshot.duplicateCount, 1);
    assert.equal(snapshot.unavailableCount, 4); // 2 tracks + 2 videos
    assert.equal(isMediaAvailable(EDGE_CASE_TRACKS[0]), true);
    assert.equal(isMediaAvailable(EDGE_CASE_TRACKS.find((t) => t.id === 'fx-trk-missing')), false);
    assert.equal(
      isMediaAvailable(EDGE_CASE_TRACKS.find((t) => t.id === 'fx-trk-inaccessible')),
      false
    );
  });

  it('builds nested folder breadcrumbs and guards against cycles', () => {
    const chain = buildFolderBreadcrumbs(EDGE_CASE_FOLDERS, 'fx-fld-child');
    assert.deepEqual(
      chain.map((f) => f.name),
      ['Archive', '2026']
    );

    const cyclic = [
      { id: 'a', name: 'A', path: '/a', parentId: 'b', dateModified: '2026-01-01T00:00:00Z' },
      { id: 'b', name: 'B', path: '/b', parentId: 'a', dateModified: '2026-01-01T00:00:00Z' },
    ];
    assert.equal(buildFolderBreadcrumbs(cyclic, 'a').length, 2);
  });

  it('compares mixed-timezone ISO timestamps accurately', () => {
    // 2026-12-20T10:00:00+07:00 === 2026-12-20T03:00:00Z (earlier than 05:00:00Z!)
    const cmp = compareDateTimestamps(
      '2026-12-20T10:00:00+07:00',
      '2026-12-20T05:00:00Z'
    );
    assert.ok(cmp < 0);
  });

  it('validates custom album artwork file types and size limits', () => {
    assert.equal(validateArtworkFile({ type: 'image/png', name: 'cover.png', size: 1024 }).valid, true);
    assert.equal(validateArtworkFile({ type: 'image/webp', name: 'cover.webp', size: 1024 }).valid, true);
    assert.equal(validateArtworkFile({ type: 'application/pdf', name: 'doc.pdf', size: 1024 }).valid, false);
    assert.equal(validateArtworkFile({ type: 'image/jpeg', name: 'huge.jpg', size: 6 * 1024 * 1024 }).valid, false);
    assert.equal(validateArtworkFile({ type: 'image/png', name: 'empty.png', size: 0 }).valid, false);
  });
});
