import { ARTWORK_FILENAME_REGEX, ARTWORK_HOST, ARTWORK_SCHEME } from '../ipc/validators';
import { ArtworkStorageError, type ArtworkStorageService } from './artworkStorage';

export interface ProtocolLike {
  registerSchemesAsPrivileged: (
    schemes: Array<{
      scheme: string;
      privileges: {
        standard: boolean;
        secure: boolean;
        supportFetchAPI: boolean;
        corsEnabled: boolean;
        stream: boolean;
      };
    }>,
  ) => void;
  handle: (
    scheme: string,
    handler: (request: Request) => Response | Promise<Response>,
  ) => void;
}

export function registerArtworkProtocolScheme(protocol: Pick<ProtocolLike, 'registerSchemesAsPrivileged'>): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: ARTWORK_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: false,
        stream: false,
      },
    },
  ]);
}

function createTextResponse(status: number, body: string): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export function handleArtworkProtocolRequest(
  artworkStorage: ArtworkStorageService,
  requestUrl: string,
  method = 'GET',
): Response {
  const upperMethod = method.toUpperCase();
  if (upperMethod !== 'GET' && upperMethod !== 'HEAD') {
    return createTextResponse(405, 'Method Not Allowed');
  }

  if (
    requestUrl.includes('\0') ||
    requestUrl.includes('\\') ||
    /%2e|%2f|%5c/i.test(requestUrl)
  ) {
    return createTextResponse(403, 'Forbidden');
  }

  let parsed: URL;
  try {
    parsed = new URL(requestUrl);
  } catch {
    return createTextResponse(400, 'Bad Request');
  }

  if (parsed.protocol !== `${ARTWORK_SCHEME}:` || parsed.hostname !== ARTWORK_HOST) {
    return createTextResponse(403, 'Forbidden');
  }

  const rawPath = parsed.pathname;
  if (!rawPath.startsWith('/') || rawPath.slice(1).includes('/')) {
    return createTextResponse(403, 'Forbidden');
  }

  const fileName = rawPath.slice(1);
  if (!ARTWORK_FILENAME_REGEX.test(fileName)) {
    return createTextResponse(403, 'Forbidden');
  }

  try {
    const file = artworkStorage.readFile(fileName);
    if (!file) {
      return createTextResponse(404, 'Not Found');
    }

    const headers = {
      'Content-Type': file.mimeType,
      'Content-Length': String(file.bytes.byteLength),
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    };

    if (upperMethod === 'HEAD') {
      return new Response(null, { status: 200, headers });
    }

    return new Response(Buffer.from(file.bytes), { status: 200, headers });
  } catch (error) {
    if (error instanceof ArtworkStorageError) {
      return createTextResponse(403, 'Forbidden');
    }
    return createTextResponse(500, 'Internal Server Error');
  }
}

export function registerArtworkProtocolHandler(
  protocol: Pick<ProtocolLike, 'handle'>,
  artworkStorage: ArtworkStorageService,
): void {
  protocol.handle(ARTWORK_SCHEME, (request) =>
    handleArtworkProtocolRequest(artworkStorage, request.url, request.method),
  );
}
