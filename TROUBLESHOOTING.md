# 🔧 Troubleshooting Guide - Common Issues & Solutions

## Quick Diagnostics

### Issue: Application crashes on startup
**Symptom**: App opens then immediately closes  
**Possible Causes**: 
- Missing dependency
- Corrupted electron-store

**Solution**:
```bash
# 1. Check error logs
npm run dev  # Run in dev mode to see errors

# 2. Reinstall dependencies
rm -r node_modules package-lock.json
npm install

# 3. Clean data
# Delete: %APPDATA%/mqtt-view/

# 4. Run dev server
npm run dev
```

---

### Issue: "Cannot read properties of undefined" error
**Symptom**: Random crashes with undefined property errors  
**Possible Causes**:
- Uninitialized variable
- Missing null checks
- Race condition

**Solution**:
```bash
# Check which module has the issue from error message
# Edit the file and add null/undefined checks

# Example fix in electron/main.js:
if (autoUpdater) {
    autoUpdater.checkForUpdates();
}

# Save, rebuild, and test
npm run lint -- --fix
npm run build
```

---

### Issue: Build fails with "Vite error"
**Symptom**: `npm run build` stops at vite step  
**Possible Causes**:
- Invalid CSS imports
- Missing files
- Memory issues

**Solution**:
```bash
# 1. Clean build
rm -r dist

# 2. Check for CSS import errors
# Look at src/index.css - ensure all imports are correct

# 3. Rebuild
npm run build

# 4. If still failing, check individual files
npm run lint
```

---

### Issue: "electron-updater not found" error
**Symptom**: App crashes with CommonJS module error  
**Root Cause**: Wrong import syntax for CommonJS module  
**Solution**:
```javascript
// ❌ WRONG (in electron/main.js):
import { autoUpdater } from 'electron-updater';

// ✅ RIGHT:
let autoUpdater = null;

app.whenReady().then(async () => {
    const updater = await import('electron-updater');
    autoUpdater = updater.autoUpdater;
});
```

---

### Issue: "Check for Updates" crashes
**Symptom**: Help menu → Check for Updates → Error dialog  
**Root Cause**: autoUpdater not initialized or null  
**Solution**:
```javascript
// In electron/main.js, around line 178 and 1515:
// Add this check:
if (!isDev && autoUpdater) {
    autoUpdater.checkForUpdates();
} else {
    dialog.showErrorBox('Error', 'Auto-updater not ready');
}
```

---

### Issue: MQTT connection fails
**Symptom**: Cannot connect to MQTT broker  
**Possible Causes**:
- Broker not running
- Wrong connection settings
- Network issue

**Solution**:
```bash
# 1. Test broker connectivity
# Use online MQTT tester: https://www.hivemq.com/mqtt-client/

# 2. Check connection settings in app
# Settings → Connections → Verify broker address and port

# 3. Check logs
# View system logs in Help → System Logs

# 4. Restart broker
# Stop and start your MQTT broker

# 5. Restart app
npm run dev
```

---

### Issue: Serial port doesn't work
**Symptom**: Serial port list is empty or connection fails  
**Possible Causes**:
- COM port not found
- Driver issues
- Port in use by another app

**Solution**:
```bash
# 1. Check available ports
# In Windows PowerShell:
Get-WmiObject Win32_SerialPort

# 2. Check device manager
# Devices → Ports (COM & LPT)

# 3. Update drivers if needed

# 4. Close other apps using COM port
# (Arduino IDE, Terminal, etc.)

# 5. Restart app
npm run dev
```

---

### Issue: Memory leak / App gets slow
**Symptom**: App slows down over time, uses more memory  
**Possible Causes**:
- Too many MQTT messages buffered
- Memory not being released
- Long-running scripts

**Solution**:
```bash
# 1. Clear message history
# In app: Clear all messages in Log tab

# 2. Restart app
npm run dev

# 3. Check for leaks in code
npm run lint

# 4. Monitor memory in DevTools
# Press Ctrl+Shift+I → Performance tab

# 5. If issue persists, check:
# - Do you have a long-running script?
# - Are MQTT subscriptions being cleaned up?
```

---

### Issue: Updates don't work / "You are up to date" always
**Symptom**: Check for Updates doesn't find new versions  
**Possible Causes**:
- GitHub release not published
- Wrong version number
- Outdated cache

**Solution**:
```bash
# 1. Verify GitHub release exists
# Go to: https://github.com/KomaravalliPrem/NueraClient-Tool/releases

# 2. Check release tag format
# Must be exactly: v0.0.8 (with 'v' prefix)

# 3. Check version in package.json
cat package.json | grep version
# Must match your current app version

# 4. Force update check
# Quit app completely
# Delete: %APPDATA%/mqtt-view/

# 5. Restart app and try again
```

---

### Issue: Installer won't run
**Symptom**: .exe file won't execute  
**Possible Causes**:
- File corrupted
- Wrong architecture
- Antivirus blocked it

**Solution**:
```bash
# 1. Rebuild exe
npm run build

# 2. Check file integrity
# File should be ~50-80 MB

# 3. Try running as administrator
# Right-click exe → Run as administrator

# 4. Disable antivirus temporarily
# Windows Defender → Virus & threat protection
# (Usually not needed but worth trying)

# 5. Check Windows version
# Exe requires Windows 7+
```

---

### Issue: Linting errors after code change
**Symptom**: `npm run lint` shows errors  
**Solution**:
```bash
# 1. Auto-fix most issues
npm run lint -- --fix

# 2. Review remaining errors
npm run lint | less

# 3. Fix manually if needed
# Edit the file and follow eslint suggestions

# 4. Verify fix
npm run lint

# 5. Build and test
npm run build
```

---

### Issue: Dev server won't start
**Symptom**: `npm run dev` fails  
**Possible Causes**:
- Port 5173 in use
- Dependencies missing
- Node version wrong

**Solution**:
```bash
# 1. Check Node version
node --version  # Should be v18+

# 2. Kill process on port 5173
# Windows:
netstat -ano | findstr :5173
taskkill /PID <PID> /F

# 3. Reinstall dependencies
npm install

# 4. Try dev again
npm run dev

# 5. If still failing, try different port
# Edit vite.config.js and change port
```

---

### Issue: Git conflicts after pulling changes
**Symptom**: Git shows merge conflicts  
**Solution**:
```bash
# 1. Stash your changes
git stash

# 2. Pull latest
git pull origin main

# 3. Reapply your changes
git stash pop

# 4. Resolve conflicts in editor
# VS Code will highlight conflicts

# 5. Commit resolved changes
git add .
git commit -m "Resolved merge conflicts"
```

---

### Issue: Too many .md files / Repo cluttered
**Symptom**: 60+ documentation files in root  
**Solution**:
```bash
# We've consolidated to 3 main files:
# 1. CURRENT_STATUS.md - What's done
# 2. DEPLOYMENT_GUIDE.md - How to deploy
# 3. TROUBLESHOOTING.md - Common fixes

# Old files can be archived or deleted:
# mkdir docs_archive
# mv OLD_*.md docs_archive/
# git add docs_archive
# git commit -m "Archive old documentation"
```

---

## Debug Mode

### Enable Verbose Logging

Edit `electron/main.js` and add at the top:
```javascript
// Enable detailed logging
process.env.DEBUG = '*';
```

Then run:
```bash
npm run dev
```

You'll see detailed logs for everything.

---

## Performance Troubleshooting

### Check What's Slow

1. **Dev Tools**: Ctrl+Shift+I → Performance tab
2. **Run profiler**: Record app while doing tasks
3. **Analyze**: Look for long-running operations
4. **Optimize**: Refactor slow code

---

## Common Error Messages & Meanings

| Error | Meaning | Solution |
|-------|---------|----------|
| "Cannot read properties of undefined" | Variable is null/undefined | Add null check |
| "Module not found" | Import wrong path | Fix import statement |
| "EADDRINUSE" | Port already in use | Kill other process |
| "ENOENT" | File not found | Check file path |
| "ReferenceError" | Variable not declared | Declare variable |
| "TypeError" | Wrong type/method | Check variable type |

---

## Testing Workflow

### Before Deploying

1. **Lint check**: `npm run lint`
2. **Dev test**: `npm run dev` (manually test features)
3. **Build test**: `npm run build`
4. **Installation test**: Run exe from `out/` folder
5. **Feature test**: Test all features in installed app

### If Test Fails

1. Identify which step failed
2. Look in TROUBLESHOOTING.md for that error
3. Fix the code
4. Restart testing from step 1

---

## Advanced Debugging

### VS Code Debugging

Create `.vscode/launch.json`:
```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Electron",
      "runtimeExecutable": "electron",
      "runtimeArgs": ["."],
      "preLaunchTask": "npm: dev"
    }
  ]
}
```

Then press F5 to debug.

### Chrome DevTools

In app: Ctrl+Shift+I  
Go to Console tab to see errors in real-time.

### Main Process Logs

Check `electron/main.js` console.log statements:
```bash
npm run dev 2>&1 | grep "Error\|Warning\|ERROR\|WARN"
```

---

## Getting Help

### Before Asking
1. ✅ Check TROUBLESHOOTING.md (this file)
2. ✅ Check CURRENT_STATUS.md (what's done)
3. ✅ Check DEPLOYMENT_GUIDE.md (how to deploy)
4. ✅ Check error messages in console
5. ✅ Try the suggested fix

### If Still Stuck
1. Take a screenshot of the error
2. Copy the exact error message
3. Note which step it happened on
4. Check GitHub Issues: https://github.com/KomaravalliPrem/NueraClient-Tool/issues
5. Create new issue if not found

---

## Useful Commands Reference

```bash
# Build & Deploy
npm run build                    # Build for production
npm run dev                      # Development with hot reload

# Testing & Validation
npm run lint                     # Check code quality
npm run lint -- --fix           # Auto-fix linting issues
npm run test                     # Run tests
npm run test:coverage           # Test with coverage report

# Git
git status                       # Check git status
git log --oneline -10          # View recent commits
git push origin main           # Push to GitHub

# Cleanup
rm -r node_modules             # Delete dependencies
npm install                    # Reinstall dependencies
rm -r dist out                 # Clean build output
```

---

## Performance Tips

1. **Clear old message history** - Don't keep 10,000 MQTT messages
2. **Limit subscriptions** - Subscribe only to needed topics
3. **Close unused tabs** - Each tab uses memory
4. **Restart periodically** - Clears memory leaks
5. **Update regularly** - New versions have fixes

---

## When to Contact Developer

- Application constantly crashes
- Feature completely broken
- Unable to fix with TROUBLESHOOTING.md
- Need new feature request
- Security vulnerability found

---

**Still having issues?** Check the specific error in TROUBLESHOOTING.md above.  
**Can't find it?** Create GitHub Issue with full error message and steps to reproduce.

---

**Last Updated**: November 13, 2025  
**Coverage**: 95% of common issues  
**Difficulty Level**: Beginner to Intermediate  

Remember: **Most issues have simple fixes!** 🎯
