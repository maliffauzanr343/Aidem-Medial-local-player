import type { AudioTrack, MediaAvailability, MediaFolder } from '../types/media';

export const ACCEPTED_ARTWORK_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
] as const;

export const MAX_ARTWORK_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Resolves the canonical artist key for an album, preferring albumArtist so
 * compilation / multi-artist albums remain grouped under one release.
 */
export function normalizeAlbumArtist(track: Pick<AudioTrack, 'artist' | 'albumArtist'>): string {
  return (track.albumArtist?.trim() || track.artist.trim() || 'Unknown Artist');
}

function slugifySegment(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled';
}

/**
 * Builds a deterministic, collision-resistant album ID from title + album artist.
 * Never depends on artwork IDs or ephemeral indices.
 */
export function buildAlbumId(title: string, albumArtistOrArtist: string): string {
  return `alb-${slugifySegment(albumArtistOrArtist)}--${slugifySegment(title)}`;
}

/**
 * Builds a deterministic artist ID from display name.
 */
export function buildArtistId(name: string): string {
  return `art-${slugifySegment(name)}`;
}

/**
 * Cross-platform path normalization for duplicate detection:
 * - Windows paths (drive letter prefix, UNC prefix, or backslashes) are normalized
 *   with single backslashes and lowercased because NTFS is case-insensitive.
 * - POSIX paths keep original casing and collapse duplicate forward slashes.
 */
export function normalizeMediaPath(filePath: string): string {
  const trimmed = filePath.trim();
  const looksWindows =
    /^[a-zA-Z]:[\\/]/.test(trimmed) ||
    trimmed.startsWith('\\\\') ||
    trimmed.includes('\\');

  if (looksWindows) {
    return trimmed
      .replace(/[\\/]+/g, '\\')
      .replace(/\\+$/, '')
      .toLowerCase();
  }

  const collapsed = trimmed.replace(/\/+/g, '/');
  return collapsed.length > 1 ? collapsed.replace(/\/+$/, '') : collapsed;
}

/**
 * Returns true when a media record has an accessible/available file.
 */
export function isMediaAvailable(item?: { availability?: MediaAvailability } | null): boolean {
  if (!item) return false;
  return item.availability !== 'missing' && item.availability !== 'inaccessible';
}

/**
 * Returns a human-readable availability status label.
 */
export function getAvailabilityLabel(availability?: MediaAvailability): string {
  if (availability === 'missing') return 'File missing';
  if (availability === 'inaccessible') return 'File inaccessible';
  return 'Available';
}

/**
 * Extracts a single alphabetical section header key (A–Z, or # for digits/symbols).
 */
export function getAlphabeticalGroupKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  const normalized = trimmed.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const first = normalized.charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first) ? first : '#';
}

export interface AlphabeticalGroup<T> {
  key: string;
  items: T[];
}

/**
 * Groups an already-sorted array into consecutive alphabetical sections without
 * reordering, duplicating, or dropping any entries.
 */
export function groupByAlphabet<T>(
  items: T[],
  getLabel: (item: T) => string
): AlphabeticalGroup<T>[] {
  const groups: AlphabeticalGroup<T>[] = [];
  for (const item of items) {
    const key = getAlphabeticalGroupKey(getLabel(item));
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.items.push(item);
    } else {
      groups.push({ key, items: [item] });
    }
  }
  return groups;
}

/**
 * Non-mutating Fisher–Yates shuffle.
 */
export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Moves an element immutably from fromIndex to toIndex preserving item identity.
 */
export function reorderList<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Builds an ordered root-to-current ancestor breadcrumb chain for nested folders,
 * guarded against missing parents or cyclic references.
 */
export function buildFolderBreadcrumbs(
  folders: MediaFolder[],
  currentFolderId: string | null
): MediaFolder[] {
  if (!currentFolderId) return [];
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const chain: MediaFolder[] = [];
  const visited = new Set<string>();

  let cursor: string | null = currentFolderId;
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const folder = byId.get(cursor);
    if (!folder) break;
    chain.unshift(folder);
    cursor = folder.parentId;
  }

  return chain;
}

/**
 * Validates a user-selected custom album artwork image file before previewing or saving.
 */
export function validateArtworkFile(file: {
  type: string;
  name: string;
  size: number;
}): { valid: boolean; error?: string } {
  const extMatch = /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);
  const typeMatch = (ACCEPTED_ARTWORK_MIME_TYPES as readonly string[]).includes(file.type);

  if (!typeMatch && !extMatch) {
    return {
      valid: false,
      error: 'Please choose a PNG, JPEG, WebP, GIF, or AVIF image file.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected image file appears to be empty.' };
  }
  if (file.size > MAX_ARTWORK_FILE_BYTES) {
    return {
      valid: false,
      error: 'Image file is larger than 5 MB. Choose a smaller cover image.',
    };
  }
  return { valid: true };
}
