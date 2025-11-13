# 🚀 Deployment Guide - Build & Release v0.0.7

## 📋 Quick Start

**Goal**: Build the application and release it on GitHub so users can auto-update  
**Time Required**: ~2 minutes + GitHub release upload  
**Difficulty**: Easy  

---

## Step 1: Build Production Executable

### Windows Command
```bash
cd e:\Nuera_tool_Version_copy\NueraClient-Tool_9
npm run build
```

### What Happens
1. **Vite bundles** the React frontend
2. **electron-builder** packages it into Windows installer
3. Creates files in `out/` folder

### Expected Output
```
✓ built in 23.14s
  - dist/index.html
  - dist/assets/index-*.js (913 KB)
  - dist/assets/index-*.css (58 KB)
  
✓ Electron packaged successfully
  - out/MQTT_View Setup 0.0.7.exe
  - out/mqtt-view-0.0.7-x64.nsis.7z
```

### Build Time
- Vite: ~25 seconds
- Electron-builder: ~30 seconds
- **Total: ~1-2 minutes**

---

## Step 2: Verify Build Output

Check that these files exist:

```bash
# Check if exe was created
ls out/
# Should see: MQTT_View Setup 0.0.7.exe
```

### Files Created
| File | Purpose |
|------|---------|
| `out/MQTT_View Setup 0.0.7.exe` | Installer for users |
| `out/mqtt-view-0.0.7-x64.nsis.7z` | NSIS installer archive |
| `dist/` | Web bundle (index.html, CSS, JS) |

---

## Step 3: Create GitHub Release

### Go to Release Page
**URL**: https://github.com/KomaravalliPrem/NueraClient-Tool/releases/new

### Fill in Release Details

**Tag version**:
```
v0.0.7
```

**Release title**:
```
Version 0.0.7 - Production Ready with Critical Fixes
```

**Description** (Copy this):
```markdown
## What's Fixed
- ✅ Fixed autoUpdater CommonJS import issue
- ✅ Fixed "Check for Updates" error handling
- ✅ Fixed undefined variable errors
- ✅ Removed duplicate object keys
- ✅ All critical errors resolved

## What's New
- ✅ Auto-update system fully functional
- ✅ Users can check for updates from Help menu
- ✅ Automatic installation of new versions
- ✅ Comprehensive error handling

## Features Working
- ✅ MQTT Connection & Pub/Sub
- ✅ Serial Port Support
- ✅ AI Chat & Suggestions
- ✅ Plugin System
- ✅ Analytics & Data Processing
- ✅ Desktop Notifications
- ✅ Settings Persistence
- ✅ Dark Mode Support

## Installation
Download **MQTT_View Setup 0.0.7.exe** and run it.

Auto-update is now fully functional! Future updates will be installed automatically.

## For Users with v0.0.6
Just run the installer to upgrade. All your settings will be preserved.
```

### Upload Installer

1. **Click "Attach binaries by dropping them here"**
2. **Select file**: `out/MQTT_View Setup 0.0.7.exe`
3. **Wait** for upload to complete

### Publish Release

Click **"Publish release"** button

---

## Step 4: Verify Release

### Check GitHub
1. Go to: https://github.com/KomaravalliPrem/NueraClient-Tool/releases
2. You should see **v0.0.7** at the top
3. Installer should be downloadable

### Test Download
1. Download the exe from the release
2. Run the installer
3. Launch the application
4. Menu → Help → Check for Updates
5. Should say "You are up to date" (or offer v0.0.8 if available)

---

## Step 5: Test Auto-Update (Optional - For Next Release)

When you release v0.0.8:
1. Build it: `npm run build`
2. Create new GitHub release (v0.0.8)
3. Upload exe to v0.0.8 release
4. Users with v0.0.7 will get notified
5. They can auto-install v0.0.8

---

## Common Build Issues & Solutions

### Issue: "NODE_ENV=production is not supported"
**Solution**: Ignore warning, build continues normally ✅

### Issue: Build fails at Vite step
**Solution**: 
```bash
npm install  # Reinstall dependencies
npm run build  # Try again
```

### Issue: electron-builder fails
**Solution**:
```bash
npm install electron-builder --save-dev
npm run build
```

### Issue: Executable not created
**Solution**:
```bash
# Clean build
rm -r dist out
npm run build  # Full rebuild
```

---

## Advanced: Manual Release (Without GitHub Web UI)

If you prefer command line:

```bash
# Install GitHub CLI (if not installed)
winget install gh

# Login to GitHub
gh auth login

# Create release
gh release create v0.0.7 \
  out/MQTT_View\ Setup\ 0.0.7.exe \
  --title "Version 0.0.7 - Production Ready" \
  --notes "Auto-update system fixed. Ready for production."
```

---

## Deployment Checklist

### Before Building
- [ ] All code changes committed to Git
- [ ] Latest changes pulled from main branch
- [ ] No uncommitted changes in working directory

### Building
- [ ] Run `npm run build` successfully
- [ ] Check exe file exists in `out/` folder
- [ ] Verify file size (should be ~50-80 MB)

### GitHub Release
- [ ] Created release with tag v0.0.7
- [ ] Added descriptive release notes
- [ ] Uploaded exe to release
- [ ] Release is published (not draft)

### Post-Release
- [ ] Can download exe from GitHub release
- [ ] Installer runs without errors
- [ ] Application launches correctly
- [ ] Auto-update check works

---

## Version Strategy

### Semantic Versioning
```
v0.0.7  (Current)
  ↓
v0.0.8  (Next patch - bug fixes)
  ↓
v0.1.0  (Minor - new features)
  ↓
v1.0.0  (Major - significant changes)
```

### Update Version
To release next version:

1. Edit `package.json`:
```json
"version": "0.0.8"
```

2. Build:
```bash
npm run build
```

3. Create GitHub release v0.0.8

4. Users with v0.0.7 get notified automatically! ✨

---

## How Auto-Update Works for Users

### For Users with v0.0.7

```
User launches app
    ↓
Auto-updater checks GitHub
    ↓
Finds v0.0.8 available
    ↓
Notifies user "Update available"
    ↓
User clicks "Install Update"
    ↓
Downloads exe from GitHub
    ↓
Installs in background
    ↓
App restarts with v0.0.8
    ↓
User sees "Update complete!"
```

### Configuration in Code
Auto-update is configured in `electron/main.js`:
- Checks GitHub releases: `KomaravalliPrem/NueraClient-Tool`
- Automatically notifies users
- Handles installation and restart

---

## Post-Deployment Support

### If Users Report Issues
1. Check GitHub Issues
2. Fix the problem
3. Commit fix to `main` branch
4. Build next version (0.0.8)
5. Create new release
6. Users auto-update automatically

### Tracking Releases
```bash
# View all releases
gh release list

# View specific release
gh release view v0.0.7

# Delete release (if needed)
gh release delete v0.0.7
```

---

## Backup & Safety

### Before First Release
```bash
# Backup just in case
git tag backup-before-v0.0.7
git push origin backup-before-v0.0.7
```

### If Something Goes Wrong
```bash
# Revert to previous commit
git revert <commit-hash>

# Or revert entire release
git tag -d v0.0.7
git push origin :v0.0.7
```

---

## Next Steps After Deployment

1. **Monitor** GitHub Issues for user reports
2. **Track** how many users upgrade to v0.0.7
3. **Plan** next version (v0.0.8)
4. **Add** new features or fixes
5. **Repeat** build and release process

---

## Support

### Having Build Issues?
Check: **TROUBLESHOOTING.md**

### Need to Fix Something?
Edit code → `npm run lint` → `npm run build` → New release

### Want to Add Features?
Edit files in `src/` or `electron/` → Rebuild → Release

---

**You're ready to deploy! Let's ship it!** 🚀

---

## Quick Reference Commands

```bash
# Build the app
npm run build

# Test before building
npm run dev

# Check linting
npm run lint

# Fix linting issues
npm run lint -- --fix

# Push to GitHub
git push origin main

# Create release (GitHub CLI)
gh release create v0.0.7 out/MQTT_View\ Setup\ 0.0.7.exe
```

---

**Next Action**: Run `npm run build` now!
