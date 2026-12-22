import { app, BrowserWindow, ipcMain, protocol, session } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  registerArtworkProtocolHandler,
  registerArtworkProtocolScheme,
} from './artwork/artworkProtocol';
import { ArtworkStorageService } from './artwork/artworkStorage';
import { openAidemDatabase, type AidemDatabaseManager } from './database';
import { registerAidemIpcHandlers } from './ipc/handlers';

// Must execute before app 'ready' event so aidem-artwork:// behaves as a secure standard scheme.
registerArtworkProtocolScheme(protocol);

const ALLOWED_DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function parseValidatedDevServerUrl(rawUrl: string | undefined): URL | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:') return null;
    if (!ALLOWED_DEV_HOSTS.has(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

const devServerUrl = parseValidatedDevServerUrl(process.env.AIDEM_DEV_SERVER_URL);
const rendererIndexPath = path.join(__dirname, '../dist/index.html');
const prodIndexUrl = pathToFileURL(rendererIndexPath);

function stripHashAndQuery(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  parsed.hash = '';
  parsed.search = '';
  return parsed.href;
}

function isTrustedSender(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (devServerUrl) {
      return parsed.origin === devServerUrl.origin;
    }
    return parsed.protocol === 'file:' && stripHashAndQuery(parsed.href) === prodIndexUrl.href;
  } catch {
    return false;
  }
}

let mainWindow: BrowserWindow | null = null;
let databaseManager: AidemDatabaseManager | null = null;
let artworkStorage: ArtworkStorageService | null = null;

function initializeDatabase(): void {
  const dbPath = path.join(app.getPath('userData'), 'aidem.db');
  try {
    databaseManager = openAidemDatabase({ dbPath });
    if (databaseManager.initResult.warning) {
      console.warn(`[Aidem DB] ${databaseManager.initResult.warning}`);
    }
  } catch (error) {
    console.error('[Aidem DB] Failed to initialize SQLite database:', error);
    databaseManager = null;
  }
}

function initializeArtworkStorage(): void {
  const artworkDir = path.join(app.getPath('userData'), 'artwork');
  try {
    artworkStorage = new ArtworkStorageService(artworkDir);
    registerArtworkProtocolHandler(protocol, artworkStorage);
  } catch (error) {
    console.error('[Aidem Artwork] Failed to initialize artwork storage:', error);
    artworkStorage = null;
  }
}

function shutdownDatabase(): void {
  if (!databaseManager) return;
  databaseManager.close();
  databaseManager = null;
}

function configureSessionSecurity(): void {
  const defaultSession = session.defaultSession;
  defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
  defaultSession.setPermissionCheckHandler(() => false);
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 640,
    minHeight: 520,
    show: false,
    backgroundColor: '#0b0d11',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isTrustedSender(targetUrl)) {
      event.preventDefault();
    }
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  if (devServerUrl) {
    void win.loadURL(devServerUrl.href);
    if (process.env.AIDEM_OPEN_DEVTOOLS === '1') {
      win.webContents.openDevTools({ mode: 'detach' });
    }
  } else {
    void win.loadFile(rendererIndexPath);
  }

  return win;
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    initializeDatabase();
    initializeArtworkStorage();
    configureSessionSecurity();
    registerAidemIpcHandlers({
      ipcMain,
      isTrustedSender,
      getDatabaseManager: () => databaseManager,
      getArtworkStorage: () => artworkStorage,
      getRuntimeInfo: () => ({
        platform: process.platform,
        arch: process.arch,
        electronVersion: process.versions.electron,
        appVersion: app.getVersion(),
        runtimeLabel: `Electron Desktop (${process.platform} ${process.arch})`,
      }),
    });
    mainWindow = createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
      }
    });
  });

  app.on('before-quit', () => {
    shutdownDatabase();
  });

  app.on('will-quit', () => {
    shutdownDatabase();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
