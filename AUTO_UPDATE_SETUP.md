# Auto-Update Setup Guide

## Overview
The app is configured to check for updates from public GitHub releases published to the dedicated releases repository: `NueraClient-Tool-Releases`.

## How It Works

1. **Development & Staging**: You develop on the main `NueraClient-Tool` repo.
2. **Release Process**: When ready to release, push a Git tag (e.g., `git tag v0.0.11 && git push origin v0.0.11`).
3. **GitHub Actions**: The workflow (`.github/workflows/release.yml`) automatically:
   - Builds the Electron app for Windows
   - Publishes release artifacts to `NueraClient-Tool-Releases` public repo
   - Keeps the token secure (only stored in GitHub Actions secrets, never in distributed binaries)
4. **Client Updates**: Installed apps check `NueraClient-Tool-Releases` for new releases and auto-update.

## Setup Instructions

### 1. Generate a Personal Access Token (PAT)
1. Go to GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Click "Generate new token (classic)"
3. Name: `GITHUB_TOKEN_RELEASES` (or similar)
4. Scopes: Check `public_repo` (only needed for public releases)
5. Click "Generate token" and copy the token immediately

### 2. Add the Token to GitHub Actions Secrets
1. Go to your **NueraClient-Tool** repo (main development repo)
2. Settings → Secrets and variables → Actions
3. Click "New repository secret"
4. Name: `GH_TOKEN`
5. Value: Paste the token you generated above
6. Click "Add secret"

### 3. Create a Tag and Push to Trigger the Workflow
```bash
# From your local NueraClient-Tool repo
git tag v0.0.11
git push origin v0.0.11
```

The GitHub Actions workflow will then:
- Build the app
- Publish release artifacts to `NueraClient-Tool-Releases`
- Your distributed users can now update via the app's "Check for Updates"

### 4. Verify the Workflow
1. Go to your repo → Actions
2. You should see a workflow run for the tag
3. Check the logs to confirm: `electron-builder` successfully published to the releases repo

## Security Notes

- **Token Safety**: The `GH_TOKEN` is only used in GitHub Actions; it's never embedded in the app binary.
- **Public Releases**: Releases are public, so no token is needed by distributed apps to check for updates.
- **Token Rotation**: If the token is compromised, regenerate it and update the secret in GitHub Actions.

## Troubleshooting

### Workflow fails with "Failed to publish"
- Verify the `GH_TOKEN` is correctly set in GitHub Actions secrets
- Ensure the token has at least `public_repo` scope
- Check the Actions logs for detailed error messages

### App doesn't detect updates
- Confirm `package.json` `build.publish` points to `NueraClient-Tool-Releases` (it should now)
- Ensure a release is published in `NueraClient-Tool-Releases` with Windows assets (.exe or NSIS)
- Check the app's main process logs for auto-updater messages

## Manual Workflow Run (Optional)
If you need to re-publish without a tag:
1. Go to repo → Actions → select the "Build and Release" workflow
2. Click "Run workflow" → choose branch → "Run workflow"
3. Manually set the version and publish

---

For questions, check the GitHub Actions workflow output or the electron-updater documentation.
