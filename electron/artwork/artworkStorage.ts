import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { CustomArtworkRepository } from '../database/repositories/customArtworkRepository';
import type { CustomAlbumArtworkRecord } from '../database/types';
import type { SaveArtworkInput, StoredArtworkDTO } from '../ipc/contracts';
import { ARTWORK_FILENAME_REGEX, ARTWORK_HOST, ARTWORK_SCHEME } from '../ipc/validators';

export const MAX_ARTWORK_FILE_BYTES = 10 * 1024 * 1024; // 10 MiB

interface SupportedImageFormat {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif' | 'image/avif';
  extension: 'png' | 'jpg' | 'webp' | 'gif' | 'avif';
}

const SUPPORTED_MIME_MAP = new Map<string, SupportedImageFormat>([
  ['image/png', { mimeType: 'image/png', extension: 'png' }],
  ['image/jpeg', { mimeType: 'image/jpeg', extension: 'jpg' }],
  ['image/webp', { mimeType: 'image/webp', extension: 'webp' }],
  ['image/gif', { mimeType: 'image/gif', extension: 'gif' }],
  ['image/avif', { mimeType: 'image/avif', extension: 'avif' }],
]);

const EXTENSION_MIME_MAP = new Map<string, SupportedImageFormat['mimeType']>([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.avif', 'image/avif'],
]);

export type ArtworkErrorCode =
  | 'ARTWORK_INVALID_FORMAT'
  | 'ARTWORK_TOO_LARGE'
  | 'ARTWORK_PATH_REJECTED';

export class ArtworkStorageError extends Error {
  constructor(
    public readonly code: ArtworkErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ArtworkStorageError';
  }
}

export function detectImageFormat(bytes: Uint8Array): SupportedImageFormat | null {
  if (bytes.byteLength < 12) {
    // Allow minimal GIF header check if >= 6 bytes
    if (bytes.byteLength >= 6) {
      const gifSig = Buffer.from(bytes.subarray(0, 6)).toString('ascii');
      if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
        return SUPPORTED_MIME_MAP.get('image/gif')!;
      }
    }
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return SUPPORTED_MIME_MAP.get('image/png')!;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return SUPPORTED_MIME_MAP.get('image/jpeg')!;
  }

  // GIF: GIF87a / GIF89a
  const gifSig = Buffer.from(bytes.subarray(0, 6)).toString('ascii');
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return SUPPORTED_MIME_MAP.get('image/gif')!;
  }

  // WebP: RIFF <size> WEBP
  const riff = Buffer.from(bytes.subarray(0, 4)).toString('ascii');
  const webp = Buffer.from(bytes.subarray(8, 12)).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return SUPPORTED_MIME_MAP.get('image/webp')!;
  }

  // AVIF: ISO BMFF ftyp box with avif/avis brand
  const boxType = Buffer.from(bytes.subarray(4, 8)).toString('ascii');
  if (boxType === 'ftyp') {
    const majorBrand = Buffer.from(bytes.subarray(8, 12)).toString('ascii');
    if (majorBrand === 'avif' || majorBrand === 'avis') {
      return SUPPORTED_MIME_MAP.get('image/avif')!;
    }
    const boxSize = Math.min(
      bytes.byteLength,
      ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0 || bytes.byteLength,
    );
    for (let offset = 16; offset + 4 <= boxSize && offset + 4 <= 64; offset += 4) {
      const brand = Buffer.from(bytes.subarray(offset, offset + 4)).toString('ascii');
      if (brand === 'avif' || brand === 'avis') {
        return SUPPORTED_MIME_MAP.get('image/avif')!;
      }
    }
  }

  return null;
}

function sanitizeDisplayFileName(rawName: string, extension: string): string {
  const base = path.basename(rawName.replace(/\\/g, '/'));
  const stripped = base.replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, '_').trim();
  const safe = stripped || `artwork.${extension}`;
  return safe.slice(0, 120);
}

export function buildArtworkUrl(storedFileName: string): string {
  if (!ARTWORK_FILENAME_REGEX.test(storedFileName)) {
    throw new ArtworkStorageError(
      'ARTWORK_PATH_REJECTED',
      'Invalid managed artwork filename.',
    );
  }
  return `${ARTWORK_SCHEME}://${ARTWORK_HOST}/${storedFileName}`;
}

export function toStoredArtworkDTO(record: CustomAlbumArtworkRecord): StoredArtworkDTO {
  return {
    albumId: record.albumId,
    fileName: record.fileName,
    artworkUrl: buildArtworkUrl(record.filePath),
    mimeType: record.mimeType,
    fileSizeBytes: record.fileSizeBytes,
    createdAt: record.createdAt ?? record.updatedAt ?? new Date().toISOString(),
    updatedAt: record.updatedAt ?? new Date().toISOString(),
  };
}

export interface ArtworkReadResult {
  bytes: Uint8Array;
  mimeType: string;
}

export class ArtworkStorageService {
  public readonly artworkDir: string;

  constructor(artworkDir: string) {
    this.artworkDir = path.resolve(artworkDir);
    fs.mkdirSync(this.artworkDir, { recursive: true });
  }

  public resolveSafePath(storedFileName: string): string {
    if (
      typeof storedFileName !== 'string' ||
      storedFileName.includes('\0') ||
      storedFileName.includes('/') ||
      storedFileName.includes('\\') ||
      storedFileName.includes('..') ||
      storedFileName.includes('%') ||
      !ARTWORK_FILENAME_REGEX.test(storedFileName)
    ) {
      throw new ArtworkStorageError(
        'ARTWORK_PATH_REJECTED',
        'Artwork filename contains disallowed path characters.',
      );
    }

    const baseDir = path.resolve(this.artworkDir);
    const resolved = path.resolve(baseDir, storedFileName);
    if (!resolved.startsWith(baseDir + path.sep)) {
      throw new ArtworkStorageError(
        'ARTWORK_PATH_REJECTED',
        'Artwork path escapes storage directory.',
      );
    }
    return resolved;
  }

  private assertRealPathConfined(filePath: string): void {
    const realBase = fs.realpathSync(this.artworkDir);
    const realTarget = fs.realpathSync(filePath);
    if (!realTarget.startsWith(realBase + path.sep)) {
      throw new ArtworkStorageError(
        'ARTWORK_PATH_REJECTED',
        'Artwork file symlink escapes storage directory.',
      );
    }
  }

  public list(repo: CustomArtworkRepository): StoredArtworkDTO[] {
    return repo.listAll().map(toStoredArtworkDTO);
  }

  public get(repo: CustomArtworkRepository, albumId: string): StoredArtworkDTO | null {
    const record = repo.getByAlbumId(albumId);
    return record ? toStoredArtworkDTO(record) : null;
  }

  public save(repo: CustomArtworkRepository, input: SaveArtworkInput): StoredArtworkDTO {
    const bytes =
      input.bytes instanceof Uint8Array
        ? input.bytes
        : new Uint8Array(input.bytes);

    if (bytes.byteLength === 0) {
      throw new ArtworkStorageError(
        'ARTWORK_INVALID_FORMAT',
        'Artwork image file is empty.',
      );
    }
    if (bytes.byteLength > MAX_ARTWORK_FILE_BYTES) {
      throw new ArtworkStorageError(
        'ARTWORK_TOO_LARGE',
        `Artwork file exceeds maximum size of ${MAX_ARTWORK_FILE_BYTES / (1024 * 1024)} MB.`,
      );
    }

    const declaredFormat = SUPPORTED_MIME_MAP.get(input.mimeType.toLowerCase());
    if (!declaredFormat) {
      throw new ArtworkStorageError(
        'ARTWORK_INVALID_FORMAT',
        'Supported artwork formats are PNG, JPEG, WebP, GIF, and AVIF.',
      );
    }

    const detectedFormat = detectImageFormat(bytes);
    if (!detectedFormat || detectedFormat.mimeType !== declaredFormat.mimeType) {
      throw new ArtworkStorageError(
        'ARTWORK_INVALID_FORMAT',
        'Artwork file contents do not match a supported image format.',
      );
    }

    fs.mkdirSync(this.artworkDir, { recursive: true });

    const storedFileName = `${crypto.randomUUID()}.${detectedFormat.extension}`;
    const finalPath = this.resolveSafePath(storedFileName);
    const tempPath = path.join(this.artworkDir, `${crypto.randomUUID()}.tmp`);

    const previousRecord = repo.getByAlbumId(input.albumId);
    const safeDisplayName = sanitizeDisplayFileName(input.fileName, detectedFormat.extension);

    try {
      fs.writeFileSync(tempPath, bytes, { flag: 'wx' });
      fs.renameSync(tempPath, finalPath);
    } catch (error) {
      this.safeUnlink(tempPath);
      this.safeUnlink(finalPath);
      throw error;
    }

    let saved: CustomAlbumArtworkRecord;
    try {
      saved = repo.upsert({
        albumId: input.albumId,
        filePath: storedFileName,
        mimeType: detectedFormat.mimeType,
        fileName: safeDisplayName,
        fileSizeBytes: bytes.byteLength,
      });
    } catch (error) {
      this.safeUnlink(finalPath);
      throw error;
    }

    if (previousRecord && previousRecord.filePath !== storedFileName) {
      this.deleteStoredFile(previousRecord.filePath);
    }

    return toStoredArtworkDTO(saved);
  }

  public remove(repo: CustomArtworkRepository, albumId: string): boolean {
    const existing = repo.getByAlbumId(albumId);
    if (!existing) return false;

    const deleted = repo.delete(albumId);
    if (deleted) {
      this.deleteStoredFile(existing.filePath);
    }
    return deleted;
  }

  public readFile(storedFileName: string): ArtworkReadResult | null {
    const safePath = this.resolveSafePath(storedFileName);
    if (!fs.existsSync(safePath)) return null;

    const stat = fs.lstatSync(safePath);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw new ArtworkStorageError(
        'ARTWORK_PATH_REJECTED',
        'Artwork path must refer to a regular file.',
      );
    }

    this.assertRealPathConfined(safePath);

    const ext = path.extname(storedFileName).toLowerCase();
    const mimeType = EXTENSION_MIME_MAP.get(ext);
    if (!mimeType) {
      throw new ArtworkStorageError('ARTWORK_INVALID_FORMAT', 'Unsupported artwork extension.');
    }

    const buffer = fs.readFileSync(safePath);
    return {
      bytes: new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength),
      mimeType,
    };
  }

  private deleteStoredFile(storedFileName: string): void {
    try {
      const target = this.resolveSafePath(storedFileName);
      this.safeUnlink(target);
    } catch {
      // Ignore cleanup errors for stale/invalid legacy references.
    }
  }

  private safeUnlink(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Best-effort cleanup.
    }
  }
}
