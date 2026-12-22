import type {
  ArtworkPalette,
  AudioFormat,
  FolderMediaType,
  FoldersListQuery,
  MediaAvailability,
  MediaFolderRecord,
  MediaKind,
  PlaybackContextData,
  PlaybackStateSaveInput,
  PlaylistAddItemInput,
  PlaylistCreateInput,
  PlaylistUpdateInput,
  QueueItemInput,
  QueueSection,
  QueueSectionItemInput,
  RepeatMode,
  SaveArtworkInput,
  TrackRecord,
  TracksListQuery,
  VideoFormat,
  VideoRecord,
} from './contracts';

export const ARTWORK_SCHEME = 'aidem-artwork';
export const ARTWORK_HOST = 'local';
export const ARTWORK_FILENAME_REGEX = /^[a-zA-Z0-9_-]{8,128}\.(png|jpg|webp|gif|avif)$/;

const SETTING_KEY_REGEX = /^[a-zA-Z0-9._:-]{1,100}$/;
const MAX_BATCH_SIZE = 1000;
const MAX_STRING_LENGTH = 4096;
const MAX_ID_LENGTH = 200;
const MAX_JSON_DEPTH = 12;
const MAX_JSON_BYTES = 256 * 1024;
const MAX_ARRAY_ITEMS = 5000;

const AUDIO_FORMATS = new Set<AudioFormat>(['FLAC', 'MP3', 'M4A', 'WAV', 'OPUS', 'OGG', 'AAC', 'OTHER']);
const VIDEO_FORMATS = new Set<VideoFormat>(['MKV', 'MP4', 'WEBM', 'MOV', 'AVI', 'OTHER']);
const FOLDER_MEDIA_TYPES = new Set<FolderMediaType>(['audio', 'video', 'mixed']);
const MEDIA_AVAILABILITIES = new Set<MediaAvailability>(['available', 'missing', 'inaccessible']);
const MEDIA_KINDS = new Set<MediaKind>(['audio', 'video']);
const QUEUE_SECTIONS = new Set<QueueSection>(['up-next', 'play-later']);
const REPEAT_MODES = new Set<RepeatMode>(['off', 'all', 'once']);
const PALETTE_VARIANTS = new Set<ArtworkPalette['variant']>([
  'vinyl', 'wave', 'horizon', 'prism', 'arch', 'orb', 'grid', 'strata',
]);
const PLAYBACK_CONTEXT_KINDS = new Set<PlaybackContextData['kind']>([
  'album', 'artist', 'playlist', 'library', 'single',
]);

export class IpcValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IpcValidationError';
  }
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function assertPlainObject(value: unknown, field: string): Record<string, unknown> {
  if (!isPlainObject(value)) {
    throw new IpcValidationError(`${field} must be a plain object.`);
  }
  return value;
}

export function assertString(value: unknown, field: string, maxLength = MAX_STRING_LENGTH): string {
  if (typeof value !== 'string') {
    throw new IpcValidationError(`${field} must be a string.`);
  }
  if (value.includes('\0')) {
    throw new IpcValidationError(`${field} contains an invalid null byte.`);
  }
  if (value.length > maxLength) {
    throw new IpcValidationError(`${field} exceeds maximum length of ${maxLength}.`);
  }
  return value;
}

export function assertNonEmptyString(value: unknown, field: string, maxLength = MAX_STRING_LENGTH): string {
  const str = assertString(value, field, maxLength).trim();
  if (!str) {
    throw new IpcValidationError(`${field} must be a non-empty string.`);
  }
  return str;
}

export function assertId(value: unknown, field = 'id'): string {
  return assertNonEmptyString(value, field, MAX_ID_LENGTH);
}

export function assertOptionalString(
  value: unknown,
  field: string,
  maxLength = MAX_STRING_LENGTH,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return assertString(value, field, maxLength);
}

export function assertOptionalId(value: unknown, field: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return assertId(value, field);
}

export function assertFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new IpcValidationError(`${field} must be a finite number.`);
  }
  return value;
}

export function assertNonNegativeNumber(value: unknown, field: string): number {
  const num = assertFiniteNumber(value, field);
  if (num < 0) {
    throw new IpcValidationError(`${field} must be non-negative.`);
  }
  return num;
}

export function assertInteger(value: unknown, field: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  const num = assertFiniteNumber(value, field);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new IpcValidationError(`${field} must be an integer between ${min} and ${max}.`);
  }
  return num;
}

export function assertBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new IpcValidationError(`${field} must be a boolean.`);
  }
  return value;
}

export function assertOneOf<T extends string>(value: unknown, allowed: ReadonlySet<T>, field: string): T {
  if (typeof value !== 'string' || !allowed.has(value as T)) {
    throw new IpcValidationError(`${field} has an unsupported value.`);
  }
  return value as T;
}

export function assertStringArray(value: unknown, field: string, maxItems = MAX_ARRAY_ITEMS): string[] {
  if (!Array.isArray(value)) {
    throw new IpcValidationError(`${field} must be an array of strings.`);
  }
  if (value.length > maxItems) {
    throw new IpcValidationError(`${field} exceeds maximum length of ${maxItems}.`);
  }
  return value.map((item, idx) => assertString(item, `${field}[${idx}]`, MAX_ID_LENGTH));
}

export function validateStoredArtworkRef(value: unknown, field: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const raw = assertNonEmptyString(value, field, 300);
  if (/^data:/i.test(raw)) {
    throw new IpcValidationError(`${field} must not contain inline base64 data URLs.`);
  }
  if (raw.startsWith(`${ARTWORK_SCHEME}://`)) {
    try {
      const parsed = new URL(raw);
      const name = parsed.pathname.replace(/^\/+/, '');
      if (parsed.hostname !== ARTWORK_HOST || !ARTWORK_FILENAME_REGEX.test(name)) {
        throw new Error('invalid artwork url');
      }
      return name;
    } catch {
      throw new IpcValidationError(`${field} must be a valid managed artwork reference.`);
    }
  }
  if (!ARTWORK_FILENAME_REGEX.test(raw)) {
    throw new IpcValidationError(`${field} must reference a managed artwork filename.`);
  }
  return raw;
}

export function validateArtworkPalette(value: unknown, field: string): ArtworkPalette | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const obj = assertPlainObject(value, field);
  return {
    id: assertId(obj.id, `${field}.id`),
    primary: assertNonEmptyString(obj.primary, `${field}.primary`, 64),
    secondary: assertNonEmptyString(obj.secondary, `${field}.secondary`, 64),
    accent: assertNonEmptyString(obj.accent, `${field}.accent`, 64),
    variant: assertOneOf(obj.variant, PALETTE_VARIANTS, `${field}.variant`),
  };
}

export function validateMediaKind(value: unknown, field = 'mediaType'): MediaKind {
  return assertOneOf(value, MEDIA_KINDS, field);
}

export function validateMediaAvailability(value: unknown, field = 'availability'): MediaAvailability {
  return assertOneOf(value, MEDIA_AVAILABILITIES, field);
}

export function validateQueueSection(value: unknown, field = 'section'): QueueSection {
  return assertOneOf(value, QUEUE_SECTIONS, field);
}

export function validateFoldersListQuery(value: unknown): FoldersListQuery | undefined {
  if (value === undefined || value === null) return undefined;
  const obj = assertPlainObject(value, 'query');
  const query: FoldersListQuery = {};
  if (obj.parentId !== undefined) {
    query.parentId = obj.parentId === null ? null : assertId(obj.parentId, 'query.parentId');
  }
  if (obj.mediaType !== undefined) {
    query.mediaType = assertOneOf(obj.mediaType, FOLDER_MEDIA_TYPES, 'query.mediaType');
  }
  return query;
}

export function validateMediaFolderInput(value: unknown): MediaFolderRecord {
  const obj = assertPlainObject(value, 'folder');
  return {
    id: assertId(obj.id, 'folder.id'),
    name: assertNonEmptyString(obj.name, 'folder.name', 512),
    path: assertNonEmptyString(obj.path, 'folder.path', 2048),
    parentId: obj.parentId === undefined || obj.parentId === null ? null : assertId(obj.parentId, 'folder.parentId'),
    mediaType: assertOneOf(obj.mediaType, FOLDER_MEDIA_TYPES, 'folder.mediaType'),
    isRoot: assertBoolean(obj.isRoot, 'folder.isRoot'),
    dateModified: assertNonEmptyString(obj.dateModified, 'folder.dateModified', 64),
    coverArtwork: validateArtworkPalette(obj.coverArtwork, 'folder.coverArtwork') ?? null,
    createdAt: assertOptionalString(obj.createdAt, 'folder.createdAt', 64) ?? undefined,
  };
}

export function validateTracksListQuery(value: unknown): TracksListQuery | undefined {
  if (value === undefined || value === null) return undefined;
  const obj = assertPlainObject(value, 'query');
  const query: TracksListQuery = {};
  if (obj.album !== undefined) {
    query.album = assertNonEmptyString(obj.album, 'query.album', 512);
  }
  if (obj.artist !== undefined) {
    query.artist = assertNonEmptyString(obj.artist, 'query.artist', 512);
  }
  return query;
}

export function validateTrackInput(value: unknown, prefix = 'track'): TrackRecord {
  const obj = assertPlainObject(value, prefix);
  return {
    id: assertId(obj.id, `${prefix}.id`),
    filePath: assertNonEmptyString(obj.filePath, `${prefix}.filePath`, 2048),
    folderId: obj.folderId === undefined || obj.folderId === null ? null : assertId(obj.folderId, `${prefix}.folderId`),
    title: assertNonEmptyString(obj.title, `${prefix}.title`, 512),
    artist: assertString(obj.artist, `${prefix}.artist`, 512),
    album: assertString(obj.album, `${prefix}.album`, 512),
    albumArtist: assertOptionalString(obj.albumArtist, `${prefix}.albumArtist`, 512) ?? null,
    year: assertInteger(obj.year, `${prefix}.year`, 0, 9999),
    genre: assertString(obj.genre, `${prefix}.genre`, 256),
    trackNumber: assertInteger(obj.trackNumber, `${prefix}.trackNumber`, 0, 10000),
    format: assertOneOf(obj.format, AUDIO_FORMATS, `${prefix}.format`),
    bitrateKbps: assertNonNegativeNumber(obj.bitrateKbps, `${prefix}.bitrateKbps`),
    sampleRateHz: assertNonNegativeNumber(obj.sampleRateHz, `${prefix}.sampleRateHz`),
    durationSec: assertNonNegativeNumber(obj.durationSec, `${prefix}.durationSec`),
    fileSizeBytes: assertNonNegativeNumber(obj.fileSizeBytes, `${prefix}.fileSizeBytes`),
    availability: validateMediaAvailability(obj.availability, `${prefix}.availability`),
    artworkRef: validateStoredArtworkRef(obj.artworkRef, `${prefix}.artworkRef`) ?? null,
    artworkPalette: validateArtworkPalette(obj.artworkPalette, `${prefix}.artworkPalette`) ?? null,
    dateAdded: assertNonEmptyString(obj.dateAdded, `${prefix}.dateAdded`, 64),
    lastPlayed: assertOptionalString(obj.lastPlayed, `${prefix}.lastPlayed`, 64) ?? null,
    createdAt: assertOptionalString(obj.createdAt, `${prefix}.createdAt`, 64) ?? undefined,
  };
}

export function validateTrackArrayInput(value: unknown): TrackRecord[] {
  if (!Array.isArray(value)) {
    throw new IpcValidationError('tracks must be an array.');
  }
  if (value.length > MAX_BATCH_SIZE) {
    throw new IpcValidationError(`tracks batch exceeds maximum size of ${MAX_BATCH_SIZE}.`);
  }
  return value.map((item, idx) => validateTrackInput(item, `tracks[${idx}]`));
}

export function validateVideoInput(value: unknown, prefix = 'video'): VideoRecord {
  const obj = assertPlainObject(value, prefix);
  return {
    id: assertId(obj.id, `${prefix}.id`),
    filePath: assertNonEmptyString(obj.filePath, `${prefix}.filePath`, 2048),
    folderId: obj.folderId === undefined || obj.folderId === null ? null : assertId(obj.folderId, `${prefix}.folderId`),
    folderLabel: assertString(obj.folderLabel, `${prefix}.folderLabel`, 512),
    title: assertNonEmptyString(obj.title, `${prefix}.title`, 512),
    durationSec: assertNonNegativeNumber(obj.durationSec, `${prefix}.durationSec`),
    fileSizeBytes: assertNonNegativeNumber(obj.fileSizeBytes, `${prefix}.fileSizeBytes`),
    resumePositionSec: assertNonNegativeNumber(obj.resumePositionSec, `${prefix}.resumePositionSec`),
    resolution: assertString(obj.resolution, `${prefix}.resolution`, 64),
    codec: assertString(obj.codec, `${prefix}.codec`, 64),
    format: assertOneOf(obj.format, VIDEO_FORMATS, `${prefix}.format`),
    hasSubtitles: assertBoolean(obj.hasSubtitles, `${prefix}.hasSubtitles`),
    subtitleLanguages: assertStringArray(obj.subtitleLanguages, `${prefix}.subtitleLanguages`, 64),
    availability: validateMediaAvailability(obj.availability, `${prefix}.availability`),
    artworkRef: validateStoredArtworkRef(obj.artworkRef, `${prefix}.artworkRef`) ?? null,
    artworkPalette: validateArtworkPalette(obj.artworkPalette, `${prefix}.artworkPalette`) ?? null,
    dateAdded: assertNonEmptyString(obj.dateAdded, `${prefix}.dateAdded`, 64),
    lastPlayed: assertOptionalString(obj.lastPlayed, `${prefix}.lastPlayed`, 64) ?? null,
    createdAt: assertOptionalString(obj.createdAt, `${prefix}.createdAt`, 64) ?? undefined,
  };
}

export function validateVideoArrayInput(value: unknown): VideoRecord[] {
  if (!Array.isArray(value)) {
    throw new IpcValidationError('videos must be an array.');
  }
  if (value.length > MAX_BATCH_SIZE) {
    throw new IpcValidationError(`videos batch exceeds maximum size of ${MAX_BATCH_SIZE}.`);
  }
  return value.map((item, idx) => validateVideoInput(item, `videos[${idx}]`));
}

export function validatePlaylistCreateInput(value: unknown): PlaylistCreateInput {
  const obj = assertPlainObject(value, 'playlist');
  return {
    id: assertOptionalId(obj.id, 'playlist.id') ?? undefined,
    name: assertNonEmptyString(obj.name, 'playlist.name', 200),
    description: assertOptionalString(obj.description, 'playlist.description', 2000) ?? '',
    coverArtworkRef: validateStoredArtworkRef(obj.coverArtworkRef, 'playlist.coverArtworkRef') ?? null,
  };
}

export function validatePlaylistUpdateInput(value: unknown): PlaylistUpdateInput {
  const obj = assertPlainObject(value, 'playlist');
  const result: PlaylistUpdateInput = {
    id: assertId(obj.id, 'playlist.id'),
  };
  if (obj.name !== undefined) {
    result.name = assertNonEmptyString(obj.name, 'playlist.name', 200);
  }
  if (obj.description !== undefined) {
    result.description = assertString(obj.description, 'playlist.description', 2000);
  }
  if (obj.coverArtworkRef !== undefined) {
    result.coverArtworkRef = validateStoredArtworkRef(obj.coverArtworkRef, 'playlist.coverArtworkRef') ?? null;
  }
  return result;
}

export function validatePlaylistAddItemInput(value: unknown): PlaylistAddItemInput {
  const obj = assertPlainObject(value, 'playlistItem');
  return {
    id: assertOptionalId(obj.id, 'playlistItem.id') ?? undefined,
    playlistId: assertId(obj.playlistId, 'playlistItem.playlistId'),
    mediaId: assertId(obj.mediaId, 'playlistItem.mediaId'),
    mediaType: validateMediaKind(obj.mediaType, 'playlistItem.mediaType'),
    lastKnownPath: assertOptionalString(obj.lastKnownPath, 'playlistItem.lastKnownPath', 2048) ?? null,
    lastKnownTitle: assertOptionalString(obj.lastKnownTitle, 'playlistItem.lastKnownTitle', 512) ?? null,
    lastKnownSubtitle: assertOptionalString(obj.lastKnownSubtitle, 'playlistItem.lastKnownSubtitle', 512) ?? null,
    addedAt: assertOptionalString(obj.addedAt, 'playlistItem.addedAt', 64) ?? undefined,
  };
}

export function validateSettingKey(value: unknown): string {
  const key = assertNonEmptyString(value, 'settingKey', 100);
  if (!SETTING_KEY_REGEX.test(key)) {
    throw new IpcValidationError('settingKey contains unsupported characters.');
  }
  return key;
}

function assertJsonSafeRecursive(value: unknown, depth: number, field: string): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new IpcValidationError(`${field} exceeds maximum nesting depth.`);
  }
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    if (typeof value === 'string' && value.includes('\0')) {
      throw new IpcValidationError(`${field} contains an invalid null byte.`);
    }
    return;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new IpcValidationError(`${field} contains a non-finite number.`);
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_ITEMS) {
      throw new IpcValidationError(`${field} array exceeds maximum length.`);
    }
    for (let i = 0; i < value.length; i += 1) {
      assertJsonSafeRecursive(value[i], depth + 1, `${field}[${i}]`);
    }
    return;
  }
  if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') {
        throw new IpcValidationError(`${field} contains a forbidden property name.`);
      }
      assertJsonSafeRecursive(v, depth + 1, `${field}.${k}`);
    }
    return;
  }
  throw new IpcValidationError(`${field} must be JSON-serializable.`);
}

export function validateSettingValue(value: unknown, field = 'value'): unknown {
  if (value === undefined) {
    throw new IpcValidationError(`${field} must not be undefined.`);
  }
  assertJsonSafeRecursive(value, 0, field);
  const serialized = JSON.stringify(value);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_JSON_BYTES) {
    throw new IpcValidationError(`${field} exceeds maximum size of ${MAX_JSON_BYTES} bytes.`);
  }
  return value;
}

export function validateSettingsEntries(value: unknown): Record<string, unknown> {
  const obj = assertPlainObject(value, 'entries');
  const keys = Object.keys(obj);
  if (keys.length > 200) {
    throw new IpcValidationError('entries exceeds maximum key count of 200.');
  }
  const clean: Record<string, unknown> = {};
  for (const key of keys) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      throw new IpcValidationError('entries contains a forbidden property name.');
    }
    const safeKey = validateSettingKey(key);
    clean[safeKey] = validateSettingValue(obj[key], `entries.${safeKey}`);
  }
  return clean;
}

export function validateQueueItemInput(value: unknown, prefix = 'queueItem'): QueueItemInput {
  const obj = assertPlainObject(value, prefix);
  return {
    id: assertOptionalId(obj.id, `${prefix}.id`) ?? undefined,
    mediaId: assertId(obj.mediaId, `${prefix}.mediaId`),
    mediaType: validateMediaKind(obj.mediaType, `${prefix}.mediaType`),
    section: validateQueueSection(obj.section, `${prefix}.section`),
    addedAt: assertOptionalString(obj.addedAt, `${prefix}.addedAt`, 64) ?? undefined,
  };
}

export function validateQueueSectionItemInput(value: unknown, prefix = 'queueItem'): QueueSectionItemInput {
  const obj = assertPlainObject(value, prefix);
  return {
    id: assertOptionalId(obj.id, `${prefix}.id`) ?? undefined,
    mediaId: assertId(obj.mediaId, `${prefix}.mediaId`),
    mediaType: validateMediaKind(obj.mediaType, `${prefix}.mediaType`),
    addedAt: assertOptionalString(obj.addedAt, `${prefix}.addedAt`, 64) ?? undefined,
  };
}

export function validatePlaybackContext(value: unknown): PlaybackContextData | null {
  if (value === null || value === undefined) return null;
  const obj = assertPlainObject(value, 'playbackState.context');
  return {
    kind: assertOneOf(obj.kind, PLAYBACK_CONTEXT_KINDS, 'playbackState.context.kind'),
    label: assertNonEmptyString(obj.label, 'playbackState.context.label', 512),
    albumId: assertOptionalId(obj.albumId, 'playbackState.context.albumId') ?? undefined,
    artist: assertOptionalString(obj.artist, 'playbackState.context.artist', 512) ?? undefined,
    playlistId: assertOptionalId(obj.playlistId, 'playbackState.context.playlistId') ?? undefined,
  };
}

export function validatePlaybackStateInput(value: unknown): PlaybackStateSaveInput {
  const obj = assertPlainObject(value, 'playbackState');
  const currentMediaId = obj.currentMediaId === null ? null : assertId(obj.currentMediaId, 'playbackState.currentMediaId');
  const currentMediaType =
    obj.currentMediaType === null ? null : validateMediaKind(obj.currentMediaType, 'playbackState.currentMediaType');

  if ((currentMediaId === null) !== (currentMediaType === null)) {
    throw new IpcValidationError('currentMediaId and currentMediaType must both be set or both be null.');
  }

  const volume = assertFiniteNumber(obj.volume, 'playbackState.volume');
  if (volume < 0 || volume > 1) {
    throw new IpcValidationError('playbackState.volume must be between 0 and 1.');
  }

  const playbackRate = assertFiniteNumber(obj.playbackRate, 'playbackState.playbackRate');
  if (playbackRate <= 0 || playbackRate > 16) {
    throw new IpcValidationError('playbackState.playbackRate must be greater than 0 and at most 16.');
  }

  return {
    currentMediaId,
    currentMediaType,
    positionSec: assertNonNegativeNumber(obj.positionSec, 'playbackState.positionSec'),
    volume,
    isMuted: assertBoolean(obj.isMuted, 'playbackState.isMuted'),
    shuffleEnabled: assertBoolean(obj.shuffleEnabled, 'playbackState.shuffleEnabled'),
    repeatMode: assertOneOf(obj.repeatMode, REPEAT_MODES, 'playbackState.repeatMode'),
    playbackRate,
    context: validatePlaybackContext(obj.context),
  };
}

export function validateArtworkSaveInput(value: unknown): SaveArtworkInput {
  const obj = assertPlainObject(value, 'artwork');
  const albumId = assertId(obj.albumId, 'artwork.albumId');
  const fileName = assertNonEmptyString(obj.fileName, 'artwork.fileName', 255);
  const mimeType = assertNonEmptyString(obj.mimeType, 'artwork.mimeType', 64).toLowerCase();

  if (typeof obj.bytes === 'string') {
    throw new IpcValidationError('artwork.bytes must be binary data (Uint8Array or ArrayBuffer), not a string.');
  }

  let bytes: Uint8Array;
  if (obj.bytes instanceof Uint8Array) {
    bytes = obj.bytes;
  } else if (obj.bytes instanceof ArrayBuffer) {
    bytes = new Uint8Array(obj.bytes);
  } else if (ArrayBuffer.isView(obj.bytes)) {
    bytes = new Uint8Array(obj.bytes.buffer, obj.bytes.byteOffset, obj.bytes.byteLength);
  } else {
    throw new IpcValidationError('artwork.bytes must be a Uint8Array or ArrayBuffer.');
  }

  return { albumId, fileName, mimeType, bytes };
}
