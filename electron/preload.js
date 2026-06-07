// @ts-check
'use strict';

/**
 * Mock Dental — preload bridge.
 *
 * Exposes a minimal, explicitly-enumerated API to the renderer via
 * contextBridge. The renderer has no direct access to Node, the filesystem,
 * or `ipcRenderer`; it can only call the functions defined here.
 */

const { contextBridge, ipcRenderer } = require('electron');

/** @typedef {(data: unknown) => void} MenuHandler */

contextBridge.exposeInMainWorld('mockDentalAPI', {
  /** True when running inside Electron (vs. a plain browser during dev). */
  isElectron: true,

  /** Load the persisted database, or `null` on first run. */
  loadData: () => ipcRenderer.invoke('data:load'),

  /** Persist the full database object to disk (atomic write). */
  saveData: (data) => ipcRenderer.invoke('data:save', data),

  /** App version, platform, and on-disk data path (for the Settings screen). */
  getAppInfo: () => ipcRenderer.invoke('app:info'),

  /** Export a backup copy to a user-chosen file. */
  exportData: (data) => ipcRenderer.invoke('data:export', data),

  /** Import a backup file chosen by the user. */
  importData: () => ipcRenderer.invoke('data:import'),

  /** Subscribe to native-menu triggered actions (backup / restore). */
  onMenu: (/** @type {string} */ channel, /** @type {MenuHandler} */ handler) => {
    const allowed = ['menu:backup', 'menu:restore'];
    if (!allowed.includes(channel)) return () => {};
    const listener = (/** @type {unknown} */ _e, /** @type {unknown} */ payload) =>
      handler(payload);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
});
