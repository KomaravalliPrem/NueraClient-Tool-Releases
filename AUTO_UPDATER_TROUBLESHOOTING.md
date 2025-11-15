# Auto-Updater Troubleshooting Guide

## Issue: Auto-Updater Not Working / No Updates Shown

### Diagnostic Checklist

#### 1. **Version Mismatch** (CRITICAL)
- [ ] `package.json` version matches the app version shown in Application Details
- [ ] Current: `package.json` = `1.0.0`, App shows: `v1.0.0` ✓ FIXED
- **Why**: electron-updater compares versions to detect updates. Mismatch breaks detection.

#### 2. **Public Releases Repository Setup**
- [ ] New repo created: `https://github.com/KomaravalliPrem/NueraClient-Tool-Releases`
- [ ] Repo is PUBLIC (not private)
- [ ] At least ONE release exists with Windows assets (.exe or .nsis)

#### 3. **GitHub Actions Secret**
- [ ] `GH_TOKEN` secret added to main repo (NueraClient-Tool) Settings → Secrets
- [ ] Token has `public_repo` scope (or broader)
- [ ] Token is valid (not expired)

#### 4. **Release Published Correctly**
After pushing a tag (e.g., `git tag v1.0.1 && git push origin v1.0.1`):
- [ ] Workflow runs successfully (check Actions tab)
- [ ] Release appears in `NueraClient-Tool-Releases` repo Releases page
- [ ] Release contains:
  - [ ] `.exe` file (e.g., `MQTT-View Setup 1.0.1.exe`)
  - [ ] `.yml` file (e.g., `latest.yml`)
  - [ ] `.nsis` blockmap file (optional but recommended)

#### 5. **Feed URL Configuration**
- [ ] `package.json` `build.publish` points to the public releases repo: ✓
  ```json
  "publish": {
    "provider": "github",
    "owner": "KomaravalliPrem",
    "repo": "NueraClient-Tool-Releases"
  }
  ```

#### 6. **Check for Updates UX**
- [ ] Help → Check for Updates shows a message (check DevTools console for errors)
- [ ] Expected behavior:
  - First time: "Checking for updates..."
  - If update available: "Update available" message + download progress
  - If no update: "You are already using the latest version"
  - If error: Error message displayed

---

## How to Debug

### Enable Debug Logging
1. Open app DevTools: `Ctrl+Shift+I`
2. Go to Console tab
3. Look for `[AutoUpdater]` and `[IPC]` messages
4. Key messages to look for:
   - `[AutoUpdater] Feed URL configured for NueraClient-Tool-Releases`
   - `[AutoUpdater] Checking for updates...`
   - `[AutoUpdater] Update available: v1.0.1`
   - Or: `[AutoUpdater] Error: ...`

### Check the Releases Manually
```bash
# List releases from your public repo
curl -s https://api.github.com/repos/KomaravalliPrem/NueraClient-Tool-Releases/releases | jq '.[] | {tag_name, assets}'
```

### Verify latest.yml Exists
The `latest.yml` file is critical. It should contain:
```yaml
version: 1.0.1
files:
  - url: MQTT-View Setup 1.0.1.exe
    sha512: <hash>
    size: <bytes>
```
Check if it exists:
```bash
curl -s https://github.com/KomaravalliPrem/NueraClient-Tool-Releases/releases/download/v1.0.1/latest.yml
```

---

## Common Issues & Fixes

### Issue: "No releases found" or "404"
**Cause**: No releases in the public repo yet
**Fix**: 
1. Create the `NueraClient-Tool-Releases` repo if not done
2. Push a tag from main repo: `git tag v1.0.1 && git push origin v1.0.1`
3. Ensure GitHub Actions workflow runs successfully
4. Verify releases appear in the public repo

### Issue: "Update available" message appears but no download progress
**Cause**: Update is detected but not downloaded
**Fix**: Restart the app or manually click "Install and Restart"

### Issue: App shows "v1.0.0" but `package.json` says "1.0.0" (version mismatch)
**Cause**: Version string format inconsistency
**Fix**: Ensure `package.json` version matches app display (both should be "1.0.0" or "v1.0.0")

### Issue: "Auto-update disabled in development mode"
**Cause**: Running in dev mode (isDev = true)
**Fix**: Either:
- Set `DEBUG_AUTO_UPDATER=true` env var before starting app: `set DEBUG_AUTO_UPDATER=true && npm run dev`
- Build and run packaged app: `npm run build`

---

## Next Steps

1. **Verify public repo setup** (NueraClient-Tool-Releases is public)
2. **Add GitHub Actions secret** (`GH_TOKEN` with public_repo scope)
3. **Push a new tag** to trigger workflow:
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
4. **Monitor workflow** (Actions tab in GitHub)
5. **Check the public repo** for new release with .exe + latest.yml
6. **Test the app**:
   - Build: `npm run build`
   - Install the .exe
   - Open and go to Help → Check for Updates
   - Watch DevTools Console for `[AutoUpdater]` messages

---

## Still Not Working?

Share the following from DevTools Console (Help → DevTools):
- All `[AutoUpdater]` log messages
- Any red error messages
- Network tab showing requests to github.com/KomaravalliPrem/NueraClient-Tool-Releases
