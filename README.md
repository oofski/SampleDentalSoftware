# 🦷 Mock Dental

**A sample, offline-first dental practice management application for resource-limited clinics.**

Mock Dental is a clean, modern desktop application that demonstrates what a custom
practice-management system can look like for dental clinics that today rely on paper,
spreadsheets, or nothing at all. It runs **entirely on the local computer** — no
internet connection, no cloud account, and no monthly fees required — and ships as a
simple **Windows installer**.

> This is a **mockup / reference build** populated with realistic synthetic data. No
> real patient information is included. It is intended as a starting point that can be
> tailored to each clinic's actual workflow.

---

## ✨ Highlights

- **Works 100% offline.** All data is stored in a single local file on the computer.
- **One-click backups.** Export/restore the whole practice to a `.json` file (vital where
  hardware fails and internet is unreliable).
- **Four role-based views** — Administrator, Doctor, Front Desk, and Hygienist — each with a
  tailored workspace and permissions.
- **Configurable currency & locale** so it fits clinics in any country.
- **Modern, calm UI** (teal + slate) designed for long clinical days.
- **Windows installer** built with electron-builder; a GitHub Actions workflow produces the
  downloadable `.exe` automatically.

---

## 🧩 Modules

Mock Dental is organized into the 12 modules of a complete DPM platform. Per the project
brief, the **core clinical and operational modules are fully built out**, while the more
specialized modules ship as clearly-labelled **"Coming soon"** placeholders that can be
enabled on request.

| # | Module | Status |
|---|--------|--------|
| 1 | Scheduling & Appointment Management | ✅ **Fully built** |
| 2 | Patient Records & Clinical Charting | ✅ **Fully built** |
| 3 | Treatment Planning & Case Presentation | ✅ **Fully built** |
| 4 | Imaging & Radiology | ✅ **Fully built** |
| 5 | Billing & Revenue Cycle Management | 🔒 Placeholder |
| 6 | Insurance & Eligibility Verification | 🔒 Placeholder |
| 7 | Patient Communication & Engagement | 🔒 Placeholder |
| 8 | Reporting & Practice Analytics | ✅ **Fully built** |
| 9 | Inventory & Supply Management | ✅ **Fully built** |
| 10 | Staff & HR Management | 🔒 Placeholder |
| 11 | Compliance & Security (HIPAA) | 🔒 Placeholder |
| 12 | Multi-Location & DSO Tools | 🔒 Placeholder |

See [`docs/FEATURES.md`](docs/FEATURES.md) for the full feature breakdown of each module.

---

## 👥 Roles & views

Sign in by simply choosing a role on the welcome screen (no password — this is a demo).
Each role reshapes the navigation and the available actions:

| Role | Focus |
|------|-------|
| **Administrator** | Full access to every module, analytics, and practice configuration |
| **Doctor** | Clinical charting, treatment planning, imaging, and production analytics |
| **Front Desk** | Scheduling, patient intake, billing/insurance entry, communication |
| **Hygienist** | Hygiene schedule, periodontal charting, recalls, and supplies |

You can switch roles at any time from the top-right of the app to see how the workspace
changes.

---

## 🚀 Getting started (development)

**Prerequisites:** [Node.js](https://nodejs.org/) 18+ and npm.

```bash
npm install      # install dependencies
npm run dev      # launch the app in development (Vite + Electron)
```

The same UI also runs in a plain browser for quick iteration:

```bash
npm run dev:renderer   # then open http://localhost:5173
```

In the browser, data is stored in `localStorage`; in the packaged desktop app, it is stored
in a JSON file in the OS user-data directory.

### Useful scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Run the desktop app with hot reload |
| `npm run build` | Type-check and build the renderer |
| `npm run typecheck` | TypeScript strict type-check |
| `npm run lint` | ESLint (Rules of Hooks + correctness) |
| `npm run icons` | Regenerate app icons from `build/icon.svg` |
| `npm run dist` | Build the **Windows installer** into `release/` |

---

## 📦 Building the Windows installer

### Option A — GitHub Actions (recommended, no Windows needed)

This repo includes a workflow at
[`.github/workflows/build-windows.yml`](.github/workflows/build-windows.yml) that builds the
installer on a Windows runner.

1. Push the repo to GitHub.
2. Open the **Actions** tab → **Build Windows Installer** → **Run workflow**.
3. When it finishes, download the **`MockDental-Windows-Installer`** artifact — it contains
   `Mock Dental-Setup-1.0.0.exe`.

Pushing a tag like `v1.0.0` additionally attaches the installer to a GitHub Release.

### Option B — build locally on Windows

```bash
npm install
npm run dist
```

The installer is written to `release/Mock Dental-Setup-1.0.0.exe`.

> electron-builder packages a native Windows app, so the installer is most reliably built
> **on Windows** (or via the GitHub Action above). See [`docs/INSTALL.md`](docs/INSTALL.md)
> for the end-user installation guide.

---

## 🗄️ Data, privacy & backups

- All practice data lives in **one local file** (`mockdental-db.json`) in the app's user-data
  directory. The exact path is shown under **Settings → Data & Backup**.
- Use **Settings → Data & Backup** (or the **File** menu) to **Backup** to a file you control
  and **Restore** it later — ideal for moving between machines or guarding against hardware
  failure.
- Nothing is ever sent over the network. The app makes **no external connections**.

---

## 🛠️ Tech stack

- **Electron** — offline desktop shell, packaged with **electron-builder** (NSIS installer)
- **React + TypeScript + Vite** — fast, strictly-typed UI
- **Hand-built SVG charts** and a custom design system — no heavy runtime dependencies
- Secure Electron defaults: context isolation on, Node integration off, a strict CSP, and a
  tiny IPC bridge for local file persistence

See the inline comments and [`CLAUDE.md`](CLAUDE.md) for architecture details. A high-level
map of the source tree:

```
electron/        Electron main process + preload bridge (local file persistence)
src/
  auth/          Roles, permissions, login, and the auth context
  components/    UI kit (cards, modals, charts) and the app shell (sidebar/topbar)
  data/          Domain types, seed generator, store, selectors, analytics
  pages/         One folder per module (scheduling, patients, treatment, …)
  styles/        Design tokens and component styles
build/           App icon source + generated icons
```

---

## 📄 License

Released under the [MIT License](LICENSE).
