# 🚀 Quick Start: Implementing Both Features

## Simple 3-Step Implementation

---

## STEP 1: Auto Resubscribe (30 minutes)

### 1.1 Modify MQTT_Service.js (Line ~370)

**LOCATION**: `electron/MQTT_files/MQTT_Service.js` around line 370

**FIND THIS CODE:**
```javascript
if (profileSubscriptions && profileSubscriptions.length > 0) {
    // Re-subscribe to persisted subscriptions for this profile
    for (const sub of profileSubscriptions) {
        this.subscribe(profileName, sub.topic, sub.qos);
    }
}
```

**REPLACE WITH:**
```javascript
if (profileSubscriptions && profileSubscriptions.length > 0) {
    // Check if autoResubscribe is enabled (default: true)
    const shouldAutoResubscribe = this.userSettings?.autoResubscribe !== false;
    
    if (shouldAutoResubscribe) {
        // Re-subscribe to persisted subscriptions for this profile
        console.log(`✅ Auto-resubscribing ${profileSubscriptions.length} topics for '${profileName}'`);
        for (const sub of profileSubscriptions) {
            this.subscribe(profileName, sub.topic, sub.qos);
        }
    } else {
        console.log(`⏸️  Auto-resubscribe disabled for '${profileName}'`);
    }
}
```

### 1.2 Add method to MQTT_Service class

**LOCATION**: Add to `electron/MQTT_files/MQTT_Service.js` (somewhere in the class, e.g., after constructor)

```javascript
/**
 * Update user settings (called from main.js when settings change)
 * @param {object} userSettings - User settings object
 */
setUserSettings(userSettings) {
    this.userSettings = userSettings || {};
    console.log('📋 MQTT Service user settings updated:', this.userSettings);
}
```

### 1.3 Update main.js to pass settings to MQTT service

**LOCATION**: In `electron/main.js` around line 1200 (inside the `settings:save` handler)

**FIND THIS:**
```javascript
ipcMain.handle('settings:save', async (event, newSettings) => {
    try {
        // ... existing code ...
        store.set('settings', newSettings);
        
        // Notify renderer windows
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('settings-updated', newSettings);
        }
        
        return { success: true };
    } catch (error) {
        // ...
    }
});
```

**ADD THIS INSIDE THE HANDLER (after line storing settings, before return):**
```javascript
        // Apply user settings to MQTT service
        try {
            const userSettings = store.get('userSettings', {});
            if (mqttService && typeof mqttService.setUserSettings === 'function') {
                mqttService.setUserSettings(userSettings);
            }
        } catch (e) {
            console.warn('Failed to apply user settings to MQTT service:', e);
        }
```

### 1.4 Update Profile.jsx IPC calls

**LOCATION**: `src/pages/Profile.jsx` in the `fetchSettings` function

**FIND THIS:**
```javascript
const fetchSettings = useCallback(async () => {
    try {
        // ⭐ Call the new IPC API to get saved settings
        const savedSettings = await window.api.getUserSettings();
```

**REPLACE WITH:**
```javascript
const fetchSettings = useCallback(async () => {
    try {
        // Get user settings from main process
        const savedSettings = await window.api.invoke('get-user-settings');
```

**ALSO FIND THE SAVE PART:**
```javascript
const handleSave = async () => {
    // ...
    try {
        // ⭐ 2. Implement IPC call to save settings
        const response = await window.api.saveUserSettings(settings);
```

**REPLACE WITH:**
```javascript
const handleSave = async () => {
    // ...
    try {
        const response = await window.api.invoke('save-user-settings', settings);
```

✅ **DONE! Auto Resubscribe is now fully functional!**

---

## STEP 2: Check for Updates (1-2 hours)

### 2.1 Create update-checker.js

**CREATE NEW FILE**: `electron/update-checker.js`

```javascript
import { app } from 'electron';

/**
 * Check for app updates from GitHub releases
 */
export async function checkForUpdates(owner = 'your-github-username', repo = 'NueraClient-Tool') {
    try {
        const currentVersion = app.getVersion(); // e.g., "1.0.0"
        console.log('Checking for updates... Current version:', currentVersion);
        
        // Fetch latest release from GitHub API
        const response = await fetch(
            `https://api.github.com/repos/${owner}/${repo}/releases/latest`,
            {
                headers: { 'User-Agent': 'MQTT-Desktop-Client' }
            }
        );
        
        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status}`);
        }
        
        const data = await response.json();
        const latestVersion = data.tag_name.replace(/^v/, ''); // "v1.0.1" -> "1.0.1"
        
        const hasUpdate = isNewerVersion(latestVersion, currentVersion);
        
        console.log(`Latest version: ${latestVersion}, Has update: ${hasUpdate}`);
        
        return {
            hasUpdate,
            currentVersion,
            latestVersion,
            downloadUrl: data.html_url, // Link to release page
            releaseNotes: data.body
        };
        
    } catch (error) {
        console.error('Update check failed:', error);
        return { hasUpdate: false, error: error.message };
    }
}

/**
 * Compare semantic versions
 * Returns true if newVersion > currentVersion
 */
export function isNewerVersion(newVersion, currentVersion) {
    const parse = (v) => v.split('.').map(Number);
    const newParts = parse(newVersion);
    const currentParts = parse(currentVersion);
    
    for (let i = 0; i < Math.max(newParts.length, currentParts.length); i++) {
        const newPart = newParts[i] || 0;
        const currentPart = currentParts[i] || 0;
        
        if (newPart > currentPart) return true;
        if (newPart < currentPart) return false;
    }
    
    return false;
}

export default { checkForUpdates, isNewerVersion };
```

### 2.2 Add update checking to main.js

**LOCATION**: Top of `electron/main.js`, add import:

```javascript
import { checkForUpdates } from './update-checker.js';
```

**LOCATION**: After `let pluginManager;` declaration around line 30, add:

```javascript
let updateCheckInterval; // For periodic update checks
```

**LOCATION**: Add these new functions before `app.on('ready', ...)` (around line 300-400):

```javascript
/**
 * Start checking for updates periodically
 */
function startUpdateChecker() {
    const userSettings = store.get('userSettings', {});
    
    // Only start if enabled
    if (!userSettings.autoCheckForUpdates) {
        console.log('Auto-check for updates is disabled');
        return;
    }
    
    console.log('Starting update checker...');
    
    // Check on startup
    performUpdateCheck();
    
    // Check every 6 hours
    updateCheckInterval = setInterval(performUpdateCheck, 6 * 60 * 60 * 1000);
}

/**
 * Perform the actual update check
 */
async function performUpdateCheck() {
    try {
        // Change 'your-username' to your actual GitHub username
        const result = await checkForUpdates('your-github-username', 'NueraClient-Tool');
        
        if (result.hasUpdate && mainWindow && !mainWindow.isDestroyed()) {
            console.log(`📦 Update available: ${result.latestVersion}`);
            mainWindow.webContents.send('update-available', result);
        }
    } catch (error) {
        console.error('Update check error:', error);
    }
}

/**
 * Stop the update checker
 */
function stopUpdateChecker() {
    if (updateCheckInterval) {
        clearInterval(updateCheckInterval);
        updateCheckInterval = null;
    }
}
```

**LOCATION**: In the `app.on('ready', ...)` handler, after the app is set up and mainWindow is created, add:

```javascript
    // Start update checker
    startUpdateChecker();
    
    // Restart checker when user changes settings
    ipcMain.on('user-settings-changed', (userSettings) => {
        if (userSettings?.autoCheckForUpdates) {
            if (!updateCheckInterval) {
                startUpdateChecker();
            }
        } else {
            stopUpdateChecker();
        }
    });
```

**LOCATION**: In the `app.on('quit', ...)` or at app shutdown, add:

```javascript
    // Cleanup update checker
    stopUpdateChecker();
```

### 2.3 Create UpdateNotification component

**CREATE NEW FILE**: `src/components/UpdateNotification.jsx`

```jsx
import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

export default function UpdateNotification() {
    const [updateInfo, setUpdateInfo] = useState(null);
    
    useEffect(() => {
        // Listen for update notification from main process
        if (!window.api || typeof window.api.on !== 'function') {
            return;
        }
        
        const unsubscribe = window.api.on('update-available', (data) => {
            console.log('Update notification received:', data);
            setUpdateInfo(data);
        });
        
        return () => {
            if (typeof unsubscribe === 'function') {
                unsubscribe();
            }
        };
    }, []);
    
    if (!updateInfo) return null;
    
    return (
        <div className="fixed bottom-4 right-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-4 rounded-lg shadow-2xl max-w-sm z-50 animate-pulse">
            <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                    <Download className="w-5 h-5" />
                    <h3 className="font-bold text-lg">Update Available!</h3>
                </div>
                <button
                    onClick={() => setUpdateInfo(null)}
                    className="text-white hover:bg-white/20 p-1 rounded transition"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>
            
            <p className="text-sm mb-1">
                New version <span className="font-bold">{updateInfo.latestVersion}</span> available
            </p>
            <p className="text-xs text-blue-100 mb-3">
                Current: {updateInfo.currentVersion}
            </p>
            
            {updateInfo.releaseNotes && (
                <p className="text-xs mb-3 line-clamp-2 text-blue-100">
                    {updateInfo.releaseNotes}
                </p>
            )}
            
            <div className="flex gap-2">
                <a 
                    href={updateInfo.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 bg-white text-blue-600 px-3 py-2 rounded font-semibold hover:bg-gray-100 transition text-center text-sm"
                >
                    Download Now
                </a>
                <button
                    onClick={() => setUpdateInfo(null)}
                    className="px-3 py-2 bg-white/20 hover:bg-white/30 rounded transition text-sm"
                >
                    Later
                </button>
            </div>
        </div>
    );
}
```

### 2.4 Add component to App.jsx

**LOCATION**: `src/App.jsx`

**FIND:**
```jsx
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
```

**ADD AFTER:**
```jsx
import UpdateNotification from "./components/UpdateNotification";
```

**FIND:**
```jsx
return (
    <>
      <Router>
        <ErrorBoundary>
          <Layout>
            {/* ... routes ... */}
          </Layout>
        </ErrorBoundary>
      </Router>

      <ToastContainer position="top-right" autoClose={3000} />
    </>
  );
```

**CHANGE TO:**
```jsx
return (
    <>
      <Router>
        <ErrorBoundary>
          <Layout>
            {/* ... routes ... */}
          </Layout>
        </ErrorBoundary>
      </Router>

      <UpdateNotification />
      <ToastContainer position="top-right" autoClose={3000} />
    </>
  );
```

### 2.5 Update preload.js (if needed)

**LOCATION**: Check `electron/preload.js` - make sure these IPC methods are exposed:

```javascript
// Should already exist or add if missing:
api.invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);
api.on = (channel, callback) => {
    const listener = (event, ...args) => callback(...args);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.off(channel, listener);
};
```

✅ **DONE! Check for Updates is now fully functional!**

---

## Testing

### Test Auto Resubscribe ✅
```
1. Go to Subscribe tab
2. Subscribe to: home/temp, home/humidity
3. Close app
4. Open app again
5. ✅ Should see subscriptions restored
6. Go to Profile → Toggle Auto Resubscribe OFF
7. Close & open app again
8. ❌ Subscriptions should NOT restore
```

### Test Check Updates ✅
```
1. Create a GitHub release v1.0.1
2. Set your current app version to 1.0.0 in package.json
3. Run app with autoCheckForUpdates ON
4. Wait ~5 seconds
5. ✅ Should see "Update Available!" notification
6. Click "Download Now"
7. ✅ Should open GitHub release page
```

---

## Summary

| Task | File | Changes | Time |
|------|------|---------|------|
| Auto Resubscribe | MQTT_Service.js | 3 sections | 30 min |
| Auto Resubscribe | main.js | 1 section | 10 min |
| Auto Resubscribe | Profile.jsx | 2 lines | 5 min |
| Check Updates | update-checker.js | NEW file | 20 min |
| Check Updates | main.js | 3 sections | 15 min |
| Check Updates | UpdateNotification.jsx | NEW file | 15 min |
| Check Updates | App.jsx | 2 changes | 5 min |

**TOTAL TIME: 3-4 hours** ⏱️

Both features can be fully implemented in a single session!

---

## ⚠️ Important Notes

1. **GitHub Username**: Replace `'your-github-username'` with your actual GitHub username
2. **Version Format**: Must be in `package.json` as semantic version (e.g., "1.0.0")
3. **App Version**: The app version comes from `package.json` version field
4. **Network Required**: Update checking requires internet connection

---

## Next Steps

Ready to implement? Let me know which feature to start with, or both!
