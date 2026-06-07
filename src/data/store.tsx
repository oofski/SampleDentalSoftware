/**
 * Global practice-data store.
 *
 * Holds the entire `Database` in React state, loads/seeds it on startup, and
 * persists changes (debounced) through the persistence abstraction. Mutations
 * use a small Immer-like pattern: `update(draft => { ... })` receives a deep
 * clone you can freely mutate; the result is saved automatically.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Database } from '@/types';
import type { AppInfo } from '@/types/electron';
import { createSeedDatabase } from './seed';
import {
  exportDatabase,
  getAppInfo,
  importDatabase,
  loadDatabase,
  saveDatabase,
} from './persistence';

interface DataContextValue {
  db: Database;
  appInfo: AppInfo | null;
  /** Mutate the database via a recipe applied to a deep clone. */
  update: (recipe: (draft: Database) => void) => void;
  /** Replace the whole database (used by restore). */
  replaceDatabase: (db: Database) => void;
  /** Re-seed fresh demo data. */
  resetToSeed: () => void;
  backup: () => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>;
  restore: () => Promise<{ ok: boolean; canceled?: boolean; error?: string }>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database | null>(null);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initial load (or seed on first run).
  useEffect(() => {
    let active = true;
    (async () => {
      const [loaded, info] = await Promise.all([loadDatabase(), getAppInfo()]);
      if (!active) return;
      setAppInfo(info);
      if (loaded && loaded.meta) {
        setDb(loaded);
      } else {
        const seeded = createSeedDatabase();
        setDb(seeded);
        void saveDatabase(seeded);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const schedulePersist = useCallback((next: Database) => {
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => void saveDatabase(next), 350);
  }, []);

  const update = useCallback(
    (recipe: (draft: Database) => void) => {
      setDb((prev) => {
        if (!prev) return prev;
        const draft = structuredClone(prev) as Database;
        recipe(draft);
        schedulePersist(draft);
        return draft;
      });
    },
    [schedulePersist],
  );

  const replaceDatabase = useCallback(
    (next: Database) => {
      setDb(next);
      void saveDatabase(next);
    },
    [],
  );

  const resetToSeed = useCallback(() => {
    const seeded = createSeedDatabase();
    setDb(seeded);
    void saveDatabase(seeded);
  }, []);

  const backup = useCallback(async () => {
    if (!db) return { ok: false };
    return exportDatabase(db);
  }, [db]);

  const restore = useCallback(async () => {
    const result = await importDatabase();
    if (result.ok && result.data) {
      replaceDatabase(result.data);
      return { ok: true };
    }
    return { ok: false, canceled: result.canceled, error: result.error };
  }, [replaceDatabase]);

  if (!db) {
    return (
      <div className="boot">
        <div className="boot-mark" />
        <p>Loading Mock Dental…</p>
      </div>
    );
  }

  return (
    <DataContext.Provider
      value={{ db, appInfo, update, replaceDatabase, resetToSeed, backup, restore }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within a DataProvider');
  return ctx;
}

/** Convenience hook returning just the database. */
export function useDb(): Database {
  return useData().db;
}
