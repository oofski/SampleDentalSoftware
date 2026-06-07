/**
 * Persistence abstraction.
 *
 * In the packaged app, data is read/written through the Electron preload
 * bridge (a JSON file in the OS user-data directory). When running in a plain
 * browser (e.g. `npm run dev:renderer` without Electron), it transparently
 * falls back to localStorage so the UI is fully testable without the shell.
 */

import type { Database } from '@/types';
import type { AppInfo, ExportResult, ImportResult } from '@/types/electron';

const LS_KEY = 'mockdental.db.v1';

function hasBridge(): boolean {
  return typeof window !== 'undefined' && !!window.mockDentalAPI;
}

export async function loadDatabase(): Promise<Database | null> {
  if (hasBridge()) {
    return window.mockDentalAPI!.loadData();
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as Database) : null;
  } catch {
    return null;
  }
}

export async function saveDatabase(db: Database): Promise<void> {
  if (hasBridge()) {
    await window.mockDentalAPI!.saveData(db);
    return;
  }
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to persist to localStorage:', err);
  }
}

export async function getAppInfo(): Promise<AppInfo> {
  if (hasBridge()) {
    return window.mockDentalAPI!.getAppInfo();
  }
  return { version: '1.0.0-web', platform: 'browser', dataPath: 'localStorage' };
}

/** Export a backup. In the browser this triggers a JSON file download. */
export async function exportDatabase(db: Database): Promise<ExportResult> {
  if (hasBridge()) {
    return window.mockDentalAPI!.exportData(db);
  }
  try {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mock-dental-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

/** Import a backup. In the browser this opens a file picker. */
export async function importDatabase(): Promise<ImportResult> {
  if (hasBridge()) {
    return window.mockDentalAPI!.importData();
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve({ ok: false, canceled: true });
      const reader = new FileReader();
      reader.onload = () => {
        try {
          resolve({ ok: true, data: JSON.parse(String(reader.result)) as Database });
        } catch (err) {
          resolve({ ok: false, error: String(err) });
        }
      };
      reader.readAsText(file);
    };
    input.click();
  });
}

export const isElectron = hasBridge;
