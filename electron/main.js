// @ts-check
'use strict';

/**
 * Mock Dental — Electron main process.
 *
 * Responsibilities:
 *  - Create the application window with a hardened security profile.
 *  - Persist all practice data to a single JSON file in the OS user-data
 *    directory (fully offline; no network calls anywhere in the app).
 *  - Expose a tiny, explicit IPC surface (load / save / export / import).
 *
 * The app is intentionally network-free. There is no auto-updater, no
 * telemetry, and no remote content — everything ships inside the installer.
 */

const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');

const isDev = process.env.NODE_ENV === 'development';
const DEV_SERVER_URL = 'http://localhost:5173';

/** Absolute path to the on-disk database (created on first save). */
function dbPath() {
  return path.join(app.getPath('userData'), 'mockdental-db.json');
}

/** Read the database file, returning `null` when it does not yet exist. */
async function readDatabase() {
  try {
    const raw = await fsp.readFile(dbPath(), 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    console.error('[mockdental] Failed to read database:', err);
    return null;
  }
}

/**
 * Atomically persist the database: write to a temp file, then rename. This
 * prevents a half-written file from corrupting the practice's data if the
 * machine loses power mid-write — a real concern on the hardware this targets.
 */
async function writeDatabase(data) {
  const target = dbPath();
  const tmp = `${target}.tmp`;
  const payload = JSON.stringify(data, null, 2);
  await fsp.writeFile(tmp, payload, 'utf-8');
  await fsp.rename(tmp, target);
  return true;
}

/** @type {BrowserWindow | null} */
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 680,
    show: false,
    backgroundColor: '#0f172a',
    title: 'Mock Dental',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Renderer cannot reach the network; this is a defensive default.
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow && mainWindow.show());

  if (isDev) {
    mainWindow.loadURL(DEV_SERVER_URL);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  // Open external links (e.g. documentation) in the OS browser, never in-app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Block any attempt to navigate the main frame away from our bundle.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowed = isDev ? DEV_SERVER_URL : 'file://';
    if (!url.startsWith(allowed)) event.preventDefault();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/** Minimal native menu — keeps the chrome clean while retaining essentials. */
function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Backup Practice Data…',
          accelerator: 'CmdOrCtrl+B',
          click: () => mainWindow && mainWindow.webContents.send('menu:backup'),
        },
        {
          label: 'Restore From Backup…',
          click: () => mainWindow && mainWindow.webContents.send('menu:restore'),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      role: 'help',
      submenu: [
        {
          label: 'About Mock Dental',
          click: () =>
            dialog.showMessageBox({
              type: 'info',
              title: 'About Mock Dental',
              message: 'Mock Dental',
              detail:
                'A sample, offline-first dental practice management application ' +
                `for resource-limited clinics.\n\nVersion ${app.getVersion()}\n` +
                'Runs entirely on this computer. No internet connection required.',
            }),
        },
      ],
    },
  ];
  // @ts-ignore - electron menu template typing is loose
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------------------------------------------------------------------------
// IPC: the entire trusted surface between renderer and disk.
// ---------------------------------------------------------------------------
function registerIpc() {
  ipcMain.handle('data:load', () => readDatabase());

  ipcMain.handle('data:save', (_event, data) => writeDatabase(data));

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    dataPath: dbPath(),
  }));

  // Export a backup copy to a user-chosen location.
  ipcMain.handle('data:export', async (_event, data) => {
    if (!mainWindow) return { ok: false, canceled: true };
    const stamp = new Date().toISOString().slice(0, 10);
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Backup Practice Data',
      defaultPath: `mock-dental-backup-${stamp}.json`,
      filters: [{ name: 'Mock Dental Backup', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { ok: false, canceled: true };
    await fsp.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return { ok: true, filePath };
  });

  // Import a backup the user selects; returns parsed data for the renderer.
  ipcMain.handle('data:import', async () => {
    if (!mainWindow) return { ok: false, canceled: true };
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Restore Practice Data From Backup',
      properties: ['openFile'],
      filters: [{ name: 'Mock Dental Backup', extensions: ['json'] }],
    });
    if (canceled || filePaths.length === 0) return { ok: false, canceled: true };
    try {
      const raw = await fsp.readFile(filePaths[0], 'utf-8');
      return { ok: true, data: JSON.parse(raw), filePath: filePaths[0] };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  });
}

// Enforce a single running instance so two windows never fight over the file.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    // Defensively ensure the user-data directory exists.
    try {
      fs.mkdirSync(app.getPath('userData'), { recursive: true });
    } catch {
      /* directory already exists */
    }
    registerIpc();
    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
