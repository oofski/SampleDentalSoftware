# Mock Dental — notes for Claude Code

Offline-first dental practice-management **mockup**. Electron + React + TypeScript + Vite,
packaged to a Windows installer with electron-builder. No network calls anywhere.

## Commands
- `npm run dev` — run the desktop app (Vite + Electron)
- `npm run dev:renderer` — run just the UI in a browser at :5173
- `npm run typecheck` — `tsc --noEmit` (strict; must stay green)
- `npm run lint` — ESLint (Rules of Hooks + correctness)
- `npm run build` — type-check + Vite build
- `npm run dist` — build the Windows installer into `release/`
- `npm run icons` — regenerate `build/icon.{png,ico}` from `build/icon.svg`

## Architecture
- `electron/main.js` + `electron/preload.js` — CommonJS. Persist the whole DB to a JSON file in
  `app.getPath('userData')` via a tiny IPC bridge. Hardened: contextIsolation on, nodeIntegration
  off, sandbox on, strict CSP in `index.html`.
- `src/data/store.tsx` — `DataProvider`. `useDb()` returns the `Database`; `useData()` exposes
  `update(draft => { … })` (Immer-style deep-clone mutate + debounced persist), plus
  `backup/restore/resetToSeed`.
- `src/data/persistence.ts` — Electron file IO with a `localStorage` fallback for browser dev.
- `src/data/seed.ts` — deterministic synthetic data, anchored to "today" at first run.
- `src/data/selectors.ts` / `analytics.ts` — pure derived data used across pages.
- `src/auth/` — roles & permissions (`ROLE_PERMISSIONS`), login, `useAuth()`.
- `src/components/` — UI kit (`ui/`), SVG charts (`charts/`), app shell (`layout/`).
- `src/pages/<module>/` — one folder per module; routes wired in `src/App.tsx` behind `<Guard>`.

## Conventions
- Strict TS, no `any` where avoidable; tsc enforces unused-symbol checks.
- Page-specific CSS is **co-located** (e.g. `pages/imaging/imaging.css`) and imported by the
  page; shared design tokens/classes live in `src/styles/`.
- All money is formatted via `formatMoney(amount, db.settings.currency)`; currency is
  user-configurable in Settings.
- Modules 1–4, 8, 9 are fully built; 5, 6, 7, 10, 11, 12 are `ComingSoon` placeholders.
- Keep everything offline — never add network calls or remote assets.
