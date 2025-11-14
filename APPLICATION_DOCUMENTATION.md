# MQTT-View (NueraClient-Tool) — Application Documentation

## Executive Summary
MQTT-View is a desktop MQTT client built with Electron (main process) and React + Vite (renderer). It provides connection management, publish/subscribe panels, script execution, plugin support, and analytics for MQTT workflows. The app uses `electron-updater` and GitHub Releases to provide automatic updates; for private repos it supports using a `GH_TOKEN`. The project packages releases with `electron-builder` and stores settings using `electron-store`.

## High-level Architecture
- Electron main process: `electron/main.js` — application lifecycle, IPC, auto-updater orchestration, plugin manager, services (MQTT, Serial, AI), and system logging.
- Renderer (UI): `src/` — React components and pages (Dashboard, Connections, Publish, Subscribe, Script, Plugins, Settings, Profile, etc.). Built with Vite for development and production builds.
- Services and helper modules:
  - `electron/MQTT_files/MQTT_Service.js` — MQTT connection and message handling in main process.
  - `electron/Serial_files/Serial_Service.js` — Serial port handling.
  - `electron/AI_files/AIService.js` — AI helper modules.
  - `electron/PluginManager.js` — Plugin lifecycle and sandboxing.
- Persistence: `electron-store` is used to persist application data in `mqtt-data` store (connections, user settings, messages, scripts).
- Auto-update: `electron-updater` (v6.6.2) with `electron-builder` publishing to GitHub releases. The main process performs pre-flight checks to validate GitHub releases and Windows assets before invoking `checkForUpdatesAndNotify()`.

## Key Files and Purposes
- `package.json` — app metadata, build config (`build.publish` points to GitHub), scripts (`dev`, `build`), dependencies.
- `electron/main.js` — app startup, store migrations, load auto-updater, validate releases, wire IPC event handlers, and initialize services.
- `src/` — React application (UI components and pages). Notable components:
  - `components/CodeEditor.jsx` — script editing
  - `components/MqttPanel.jsx` — publish/subscribe UI
  - `pages/Connections.jsx`, `Publish.jsx`, `Subscribe.jsx`, `Plugins.jsx`, `Profile.jsx` — major app pages.
- `electron/sample-plugins/` — sample plugin implementations demonstrating plugin API and manifests.
- `dist/`, `out/` (after build) — build artifacts, installers, and update metadata (`latest.yml`, `.blockmap`) created by `electron-builder`.

## Build, Release & Auto-update Process
1. Development
   - Start dev environment with HMR: `npm run dev` (runs Vite and Electron concurrently).
   - Auto-updater is skipped in normal dev mode; use `DEBUG_AUTO_UPDATER=true` to force-check behavior for testing.

2. Production build
   - Run: `npm run build` (executes `vite build && electron-builder`). Output artifacts appear in `dist` and `out` (installer files).
   - Important artifacts for GitHub release (Windows target):
     - Installer `.exe` (e.g., `MQTT-View Setup v0.0.9.exe`)
     - `latest.yml` (metadata used by `electron-updater`)
     - `.blockmap` (enables differential updates)
   - For private repositories: set `GH_TOKEN` (Personal Access Token with `repo` scope) in CI or on the publishing machine. Do NOT ship this token in the distributed app.

3. Publish
   - Manual: Create a Git tag (recommended `v0.0.9`), create a GitHub Release (publish, not draft) and upload the installer, `latest.yml`, and `.blockmap`.
   - CI: Use GitHub Actions to run `electron-builder --publish=onTag` with `GH_TOKEN` stored as a secret; this automates release creation and artifact upload.

4. Auto-update runtime behavior
   - On app start (production), `electron/main.js` checks the `userSettings.autoCheckForUpdates` flag (defaults true).
   - When `GH_TOKEN` is present (private repo), the main process now prefers the GitHub API (`/releases`) to validate releases; otherwise it checks `releases.atom`.
   - If a Windows asset and metadata are found, it invokes `autoUpdater.checkForUpdatesAndNotify()`; otherwise, it logs and shows a helpful dialog to the user.

## Security & Best Practices
- Do NOT embed `GH_TOKEN` or other long-lived secrets in distributed builds. Use CI to publish releases and store tokens in CI secrets.
- For private repo updates, prefer a secure update host or token-limited publishing pipeline that does not expose credentials to end users.
- Rotate tokens and limit scope (`repo` is required for private repos; avoid granting broader scopes if possible).
- Consider publishing releases to a secure S3 bucket or using a private update server if you cannot safely expose release metadata.

## Testing & Troubleshooting
- If update checks fail with 404 or connection errors:
  - Confirm the release is published and has Windows assets (not draft).
  - Ensure `build.publish` owner/repo in `package.json` matches the GitHub repository.
  - For private repos, confirm `GH_TOKEN` is set and has `repo` scope, and ensure the machine has outbound access to `api.github.com` (proxy/firewall may block requests).
  - Check system time and TLS root CAs (TLS handshake errors may appear as connection failures).
- Logs: main process logs include `[AutoUpdater]` prefix to help debug updater steps.

## How to Create a Release (manual quick steps)
```powershell
# Tag and push
git tag -a v0.0.9 -m "Release v0.0.9"
git push origin v0.0.9

# Build locally
npm run build

# Upload artifacts manually via GitHub UI or use gh CLI:
# gh release create v0.0.9 "out\MQTT-View Setup 0.0.9.exe" "out\latest.yml" "out\MQTT-View Setup 0.0.9.exe.blockmap" -t "v0.0.9" -n "Release v0.0.9"
```

## Next Steps / Recommendations for Production
- Set up a GitHub Actions workflow to build and publish on tag push, using `GH_TOKEN` stored as a secret.
- Ensure CI produces `latest.yml` and `.blockmap` and uploads them with the installer.
- Run a test production install on a clean Windows VM to verify auto-update flow end-to-end.

---
*Generated on 2025-11-14 by project assistant.*
