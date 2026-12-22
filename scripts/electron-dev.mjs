import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const DEFAULT_DEV_SERVER_URL = 'http://127.0.0.1:5173';
const ALLOWED_DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function validateDevServerUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' || !ALLOWED_DEV_HOSTS.has(parsed.hostname)) {
    throw new Error(`AIDEM_DEV_SERVER_URL must be an http:// localhost URL, received: ${rawUrl}`);
  }
  return parsed.href.replace(/\/$/, '');
}

async function runBuild() {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.resolve('scripts/electron-build.mjs')], {
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`electron-build exited with code ${code ?? 'unknown'}`));
    });
  });
}

async function waitForServer(url, viteChild, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (viteChild && viteChild.exitCode !== null) {
      throw new Error(`Vite dev server exited early with code ${viteChild.exitCode}`);
    }
    try {
      const response = await fetch(url, { method: 'GET' });
      if (response.ok) return;
    } catch {
      // Server not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for dev server at ${url}`);
}

function stopChild(child) {
  if (!child || child.exitCode !== null || child.killed) return;
  child.kill('SIGTERM');
}

async function main() {
  const externalUrl = process.env.AIDEM_DEV_SERVER_URL;
  const devServerUrl = validateDevServerUrl(externalUrl ?? DEFAULT_DEV_SERVER_URL);

  await runBuild();

  let viteChild = null;
  if (!externalUrl) {
    const viteBin = path.resolve('node_modules/vite/bin/vite.js');
    const parsed = new URL(devServerUrl);
    viteChild = spawn(
      process.execPath,
      [
        viteBin,
        '--host',
        parsed.hostname,
        '--port',
        parsed.port || '5173',
        '--strictPort',
      ],
      { stdio: 'inherit' },
    );
  }

  let electronChild = null;

  const cleanup = () => {
    stopChild(electronChild);
    stopChild(viteChild);
  };

  process.on('SIGINT', () => {
    cleanup();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(143);
  });

  try {
    await waitForServer(devServerUrl, viteChild);

    const electronBinary = require('electron');
    if (typeof electronBinary !== 'string') {
      throw new Error('Could not resolve Electron executable path.');
    }

    electronChild = spawn(electronBinary, ['.'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        AIDEM_DEV_SERVER_URL: devServerUrl,
      },
    });

    const exitCode = await new Promise((resolve, reject) => {
      electronChild.on('error', reject);
      electronChild.on('exit', (code) => resolve(code ?? 0));
    });

    cleanup();
    process.exit(exitCode);
  } catch (error) {
    cleanup();
    throw error;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
