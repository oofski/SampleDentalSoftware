# Installing Mock Dental on Windows

Mock Dental runs as a normal Windows desktop application. It does **not** need an internet
connection and does **not** require administrator rights.

## 1. Get the installer

Obtain `Mock Dental-Setup-1.0.0.exe` in one of these ways:

- **From a GitHub Release** (if published): download the `.exe` from the release assets.
- **From GitHub Actions:** open the repo's **Actions** tab → the latest **Build Windows
  Installer** run → download the **`MockDental-Windows-Installer`** artifact and unzip it.
- **Built yourself on Windows:** run `npm install` then `npm run dist`; the installer appears
  in the `release/` folder.

## 2. Run the installer

1. Double-click `Mock Dental-Setup-1.0.0.exe`.
2. Windows SmartScreen may warn that the app is from an "unknown publisher" (the build is not
   code-signed). Click **More info → Run anyway**.
3. Choose an install location if prompted, then finish the wizard.
4. Mock Dental installs to your user account and adds **Start Menu** and **Desktop**
   shortcuts. No admin rights are needed.

## 3. First launch

- Pick a role on the welcome screen (Administrator, Doctor, Front Desk, or Hygienist).
- The app starts pre-loaded with realistic **sample data** so you can explore every feature.
- To start clean, go to **Settings → Data & Backup → Reset to demo data** (this only ever
  affects the local sample database).

## 4. Your data & backups

- All data is saved locally in `mockdental-db.json`. The exact location is shown in
  **Settings → Data & Backup** (typically `C:\Users\<you>\AppData\Roaming\Mock Dental\`).
- **Back up regularly:** **Settings → Data & Backup → Backup practice data** writes a single
  file you can copy to a USB drive or another computer.
- **Restore:** **Settings → Data & Backup → Restore from backup** loads a previously saved
  file.

## Uninstalling

Use **Windows Settings → Apps → Mock Dental → Uninstall**. By design, your data file is left
in place so an accidental uninstall does not lose patient records. Delete the user-data folder
manually if you also want to remove the data.

## Troubleshooting

- **"Windows protected your PC":** click **More info → Run anyway** (unsigned build).
- **Antivirus flags the installer:** unsigned Electron apps are sometimes flagged; allow it if
  you trust the source, or build it yourself from the code.
- **App won't start:** delete `mockdental-db.json` from the user-data folder to reset, then
  relaunch (this clears local data).
