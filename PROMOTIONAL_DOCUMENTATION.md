# MQTT-View (NueraClient-Tool) — Customer-Facing Product Brief

## Executive Summary (3–5 lines)
MQTT-View is a modern, secure, and user-friendly desktop MQTT client for Windows that accelerates IoT development and operations. Built with Electron and React, it provides reliable connection management, publish/subscribe tools, scripting, plugin extensibility, and real-time analytics. Automatic updates are handled via GitHub Releases (with private-repo support), and the product ships as a signed Windows installer for straightforward deployment.

## Product Overview
MQTT-View (NueraClient-Tool) is designed for engineers and operations teams who manage devices and data streams using the MQTT protocol. It bundles essential tools into a single desktop application: connect and manage brokers, publish and subscribe to topics, run custom transformation scripts, visualize analytics, and extend behavior with sandboxed plugins.

Key benefits
- Quick onboarding: intuitive UI, prebuilt components, and sample plugins reduce setup time.
- Extensible: plugin API and script editor enable custom automations and integrations.
- Reliable updates: built-in auto-update mechanism minimizes manual maintenance.
- Secure operations: supports private releases with token-based access and follows secure packaging practices.

Core features (customer-focused)
- Connection manager: create, store, and organize broker profiles with authentication options.
- Publish/Subscribe panels: single-click publish, saved templates, and live subscription logs.
- Script editor & execution: edit and run JavaScript scripts to transform messages and trigger workflows.
- Plugin system: install sandboxed plugins (examples included) to add capabilities without modifying the app core.
- Analytics: lightweight charts and visualizations for message throughput and topic metrics.
- Auto-updates: seamless updates from GitHub Releases; supports private repositories via tokenized access.

Technical Snapshot (concise)
- Frontend: React + Vite for fast developer iteration and responsive UI.
- Backend: Electron main process manages native APIs, IPC, and services (MQTT, Serial, AI). Key logic lives in `electron/main.js`.
- Persistence: `electron-store` for user settings and saved profiles; migrations handled at startup.
- Packaging: `electron-builder` produces signed Windows installers and update metadata (`latest.yml`, `.blockmap`).
- Auto-updater: `electron-updater` with GitHub provider; private repo support via `GH_TOKEN`.

Architecture & Integration
- Single-process architecture with clear separation:
  - Renderer (`src/`) — UI and user workflows.
  - Main (`electron/main.js`) — native integrations, services, auto-updater, plugin manager, and IPC endpoints.
- Integrations: supports MQTT brokers (any standard broker), serial port devices, and optional AI assistance modules.
- Extensibility: plugins live under `electron/sample-plugins/`; plugins are sandboxed to protect the core app.

Deployment & Update Strategy
- Build artifacts: installers (.exe) plus `latest.yml` and `.blockmap` (for delta updates).
- Publish workflow:
  - Recommended: CI pipeline (GitHub Actions) builds on tag push and uses `GH_TOKEN` stored as a secret to publish artifacts automatically.
  - Manual: create a Git tag (recommend `vX.Y.Z`, e.g., `v0.0.9`), run `npm run build`, upload `.exe`, `latest.yml`, and `.blockmap` to the GitHub Release, and mark the release as published.
- Private repo considerations: use a PAT (`GH_TOKEN`) with `repo` scope during publishing; do not distribute tokens with the app. The app will use the GitHub API to read releases when a token is present.

Security & Compliance
- Installer signing: sign installers to reduce warnings and ensure integrity (recommended for production distributions).
- Secrets handling: tokens are used only in build/publish environments; avoid embedding any secret in the distributed application.
- Network security: the updater and GitHub API calls rely on TLS; ensure client machines have current root CAs and outbound access to `api.github.com`.
- Least privilege: for private-publish workflows, issue tokens with minimal scopes and rotate them regularly.

Customer Onboarding (quick start)
1. Download the signed Windows installer from the release page and run the installer.
2. Launch MQTT-View and open `Connections` to add a broker profile.
3. Use `Publish` / `Subscribe` pages to test message flows. Save frequently used templates.
4. For scripted automation, open `Script` and use `Code Editor` to create transformations.
5. To install plugins, use `Plugins` page and follow the documentation in the installed plugin manifest.

Support & SLA Options
- Standard Support: community-driven troubleshooting and documentation.
- Premium Support (optional): SLA-backed support, private builds, and dedicated account support (can be provided as a managed service).
- Professional Services: integration consulting, custom plugin development, and CI/CD setup for automated secure publishing.

Roadmap (suggested customer-facing items)
- Windows: Improved MSI-based installer option for enterprise deployment.
- Auto-update: Add update progress UI and rollout control (staged rollouts).
- Security: Enterprise authentication options and SSO integration for access-controlled updates.
- Integrations: Cloud gateways, IoT Hub connectors, and more analytics visualizations.

How we verify updates (for customers)
- CI publishes artifacts with `electron-builder` producing `latest.yml` and `.blockmap`.
- App checks for updates on startup (if allowed by settings) and validates that the latest release has compatible Windows assets before attempting download.
- Customers can opt out of auto-updates in the app `Profile` settings.

Contact & Next Steps
- For purchasing, enterprise deployment, or custom integrations, contact: [provide contact email/team].
- Next recommended step: schedule a 30-minute demo with a technical walkthrough and environment-specific publishing plan.

---
*Prepared 2025-11-14 — promotional, customer-ready brief.*
