import crypto from 'node:crypto';

export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Normalizes local media paths for uniqueness checks without mutating the stored display path.
 * Windows drive/UNC paths are normalized case-insensitively with backslashes.
 * POSIX paths keep case sensitivity and collapse duplicate slashes.
 */
export function normalizeMediaPath(filePath: string): string {
  const trimmed = filePath.trim();
  const isWindowsPath = /^[a-zA-Z]:[\\/]/.test(trimmed) || trimmed.startsWith('\\\\');

  if (isWindowsPath) {
    return trimmed.replace(/\//g, '\\').replace(/\\+$/, (match, offset) => {
      return offset <= 2 ? match : '';
    }).toLowerCase();
  }

  const collapsed = trimmed.replace(/\/+/g, '/');
  return collapsed.length > 1 ? collapsed.replace(/\/+$/, '') : collapsed;
}

export function normalizeSearchQuery(query: string): string {
  return query.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function assertNonDataUrlReference(filePath: string, fieldName: string): void {
  const normalized = filePath.trim().toLowerCase();
  if (!normalized) {
    throw new Error(`${fieldName} must be a non-empty file path reference.`);
  }
  if (normalized.startsWith('data:')) {
    throw new Error(`${fieldName} must reference a file path, not inline base64/data URL content.`);
  }
}

export function sha256(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function parseJsonOrNull<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function parseJsonArray(raw: string | null | undefined): string[] {
  const parsed = parseJsonOrNull<unknown>(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((entry): entry is string => typeof entry === 'string');
}

export function isRecordUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  return code === 'SQLITE_CONSTRAINT_UNIQUE' || code === 'SQLITE_CONSTRAINT_PRIMARYKEY';
}

export function getSqliteErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}
