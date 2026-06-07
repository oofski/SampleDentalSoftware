import type { Database } from './index';

export interface AppInfo {
  version: string;
  platform: string;
  dataPath: string;
}

export interface ImportResult {
  ok: boolean;
  canceled?: boolean;
  data?: Database;
  filePath?: string;
  error?: string;
}

export interface ExportResult {
  ok: boolean;
  canceled?: boolean;
  filePath?: string;
  error?: string;
}

/** The surface exposed by `electron/preload.js` via contextBridge. */
export interface MockDentalAPI {
  isElectron: true;
  loadData: () => Promise<Database | null>;
  saveData: (data: Database) => Promise<boolean>;
  getAppInfo: () => Promise<AppInfo>;
  exportData: (data: Database) => Promise<ExportResult>;
  importData: () => Promise<ImportResult>;
  onMenu: (channel: 'menu:backup' | 'menu:restore', handler: () => void) => () => void;
}

declare global {
  interface Window {
    mockDentalAPI?: MockDentalAPI;
  }
}

export {};
