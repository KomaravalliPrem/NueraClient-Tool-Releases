# Auto-Update Console Output Reference

## What to Expect in Console

### ✅ Development Mode
```
[AutoUpdater] Auto-update is disabled in development mode
```
Auto-update is **intentionally disabled** during `npm run dev`. Only works in production builds.

---

## Production Build - Successful Startup

### Scenario: App is up-to-date

```
[AutoUpdater] Checking for updates...
[AutoUpdater] Latest version on GitHub: v0.0.7
[AutoUpdater] Current version: v0.0.7
[AutoUpdater] No updates available - already up to date ✓
```

**User sees**: ✅ "You're up to date" notification (optional)

---

### Scenario: Update is available

```
[AutoUpdater] Checking for updates...
[AutoUpdater] Latest version on GitHub: v0.0.8
[AutoUpdater] Current version: v0.0.7
[AutoUpdater] Update available: v0.0.8 (newer than current 0.0.7)
[AutoUpdater] Starting download of v0.0.8...
[AutoUpdater] Downloaded: MQTT_View Setup 0.0.8.exe (45.2 MB)
[AutoUpdater] Update downloaded and ready to install
```

**User sees**: 🔔 "Update Available" popup with install option

---

### Scenario: User clicks "Check for Updates"

```
[Menu] Check for Updates clicked
[IPC] update:check-for-updates requested
[AutoUpdater] Checking for updates (manual)...
[AutoUpdater] No new versions available
```

Or if new version exists:

```
[Menu] Check for Updates clicked
[IPC] update:check-for-updates requested
[AutoUpdater] Checking for updates (manual)...
[AutoUpdater] Update available: v0.0.8
[AutoUpdater] Starting download...
```

---

### Scenario: User clicks "Install & Restart"

```
[IPC] update:install-and-restart requested
[AutoUpdater] Installing update and restarting...
[AutoUpdater] Quitting and installing v0.0.8...
```

**Then app**:
1. ✋ Closes gracefully
2. 📥 Installs new version
3. 🔄 Restarts with new version
4. ✅ Shows new version running

---

## Common Error Messages

### Error: GitHub Repository Not Found

```
[AutoUpdater] Error: 404 - Repository not found
```

**Cause**: 
- Wrong repository name in `package.json`
- Repository doesn't exist on GitHub

**Fix**:
```json
{
  "publish": {
    "provider": "github",
    "owner": "KomaravalliPrem",
    "repo": "NueraClient-Tool"  // ← Must exist on GitHub
  }
}
```

---

### Error: Version Mismatch

```
[AutoUpdater] Error: No releases found with version matching 0.0.7
```

**Cause**: 
- GitHub release tag is `v0.0.8` but package.json says `0.0.7`
- Release doesn't have a `.exe` file attached

**Fix**:
- Ensure release tag matches: `v` + version from package.json
- Ensure `.exe` is in release assets

---

### Error: Network Timeout

```
[AutoUpdater] Error: Request timeout checking for updates
```

**Cause**: 
- Network connectivity issue
- GitHub is unreachable
- Proxy/firewall blocking access

**Fix**: 
- Check internet connection
- Try manually from Help menu
- Check firewall settings

---

## Verbose Logging (Development)

To see more details during development, add this to main.js:

```javascript
// Add after autoUpdater import
autoUpdater.logger = require('electron-log');
autoUpdater.logger.transports.file.level = 'info';
autoUpdater.logger.transports.console.level = 'info';
```

This will log to:
- Console
- File: `%APPDATA%/MQTT_View/logs/electron-log.txt`

---

## Expected Console Output Timeline

### First Run (v0.0.7):
```
App Starting (Production)
  ↓
[AutoUpdater] Checking for updates...
  ↓
[AutoUpdater] No updates available ✓
  ↓
App Ready
  ↓
... user works in app ...
  ↓
User checks Help → "Check for Updates"
  ↓
[Menu] Check for Updates clicked
[AutoUpdater] Checking for updates (manual)...
[AutoUpdater] No new versions available
```

### After Release of v0.0.8:
```
App Starting (Production)
  ↓
[AutoUpdater] Checking for updates...
  ↓
[AutoUpdater] Update available: v0.0.8
[AutoUpdater] Downloading...
  ↓
User sees: 🔔 "Update Available" 
  ↓
User clicks "Install Now"
  ↓
[IPC] update:install-and-restart requested
  ↓
App quits and installs
  ↓
App restarts with v0.0.8
```

---

## Debugging Checklist

If auto-update isn't working:

- [ ] Check console for `[AutoUpdater]` messages
- [ ] Verify GitHub repository exists: https://github.com/KomaravalliPrem/NueraClient-Tool
- [ ] Check package.json version matches release tag
- [ ] Ensure `.exe` file is in release assets
- [ ] Try manually: Help → "Check for Updates"
- [ ] Check internet connection
- [ ] Rebuild app: `npm run build`
- [ ] Create new release with correct tag format: `v0.0.X`

---

## Success Indicators

✅ You'll see if it's working when:

1. Console shows `[AutoUpdater] Checking for updates...`
2. If new version exists: Shows `Update available: v0.0.8`
3. Help menu has "Check for Updates" option
4. Clicking it prints to console
5. Notification system is triggered

---

## Performance Notes

- **First check**: ~2-3 seconds (network request to GitHub)
- **Subsequent checks**: ~1-2 seconds (cached metadata)
- **Download**: ~30-60 seconds (depends on file size & internet)
- **Install**: ~5-10 seconds (file extraction & replacement)

---

**For any issues, check the console output above and match your output to these examples!** 🔍
