# Implementation Guide: Auto Resubscribe & Check Updates

## 📋 Overview

We need to implement 2 features. Let me break down exactly what needs to be done.

---

## Feature #1: 🔄 Auto Resubscribe on Connection

### Current Status
✅ **PARTIALLY DONE**: Lines 370-374 in MQTT_Service.js already re-subscribe to stored subscriptions on connection!

```javascript
// Line 370-374 in MQTT_Service.js
if (profileSubscriptions && profileSubscriptions.length > 0) {
    // Re-subscribe to persisted subscriptions for this profile
    for (const sub of profileSubscriptions) {
        this.subscribe(profileName, sub.topic, sub.qos);
    }
}
```

### What's Missing
The feature re-subscribes automatically, but we need to:
1. ✅ **Make it check the `autoResubscribe` setting** (conditionally)
2. ✅ **Handle the setting in the UI** (already done in Profile.jsx)
3. ✅ **Pass setting through IPC** (need to add)

### What We Need to Implement

#### Step 1: Add IPC handlers in main.js to get/save user settings

```javascript
// ADD THIS TO electron/main.js (around line 1150+)

/**
 * Get user settings (nickname, theme, language, autoResubscribe, autoCheckForUpdates)
 */
ipcMain.handle('get-user-settings', () => {
    try {
        const userSettings = store.get('userSettings', {
            nickname: 'MQTT Developer',
            theme: 'System',
            language: 'English',
            enableNotifications: true,
            autoResubscribe: true,
            autoCheckForUpdates: true,
        });
        return userSettings;
    } catch (error) {
        console.error('Failed to get user settings:', error);
        return {};
    }
});

/**
 * Save user settings
 */
ipcMain.handle('save-user-settings', (event, settings) => {
    try {
        if (!settings || typeof settings !== 'object') {
            throw new Error('Invalid settings object');
        }
        store.set('userSettings', settings);
        
        // Broadcast to all windows
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('user-settings-updated', settings);
        }
        
        console.log('User settings saved:', settings);
        return { success: true, message: 'User settings saved' };
    } catch (error) {
        console.error('Failed to save user settings:', error);
        return { success: false, message: error.message };
    }
});
```

#### Step 2: Modify MQTT_Service.js to check autoResubscribe setting

```javascript
// MODIFY Line 370-374 in electron/MQTT_files/MQTT_Service.js

// Before (current):
if (profileSubscriptions && profileSubscriptions.length > 0) {
    // Re-subscribe to persisted subscriptions for this profile
    for (const sub of profileSubscriptions) {
        this.subscribe(profileName, sub.topic, sub.qos);
    }
}

// After (with setting check):
if (profileSubscriptions && profileSubscriptions.length > 0) {
    // Check if autoResubscribe is enabled in user settings
    const autoResubscribeSetting = this.userSettings?.autoResubscribe !== false; // Default true
    
    if (autoResubscribeSetting) {
        // Re-subscribe to persisted subscriptions for this profile
        console.log(`Auto-resubscribing to ${profileSubscriptions.length} topics for profile '${profileName}'`);
        for (const sub of profileSubscriptions) {
            this.subscribe(profileName, sub.topic, sub.qos);
        }
    } else {
        console.log(`Auto-resubscribe disabled. Skipping resubscription for profile '${profileName}'.`);
    }
}
```

#### Step 3: Add method to MQTT_Service to receive user settings

```javascript
// ADD THIS TO MQTT_Service.js

/**
 * Update user settings at runtime (called from main.js when settings change)
 */
setUserSettings(userSettings) {
    this.userSettings = userSettings;
    console.log('MQTT_Service: User settings updated', userSettings);
}
```

#### Step 4: Pass settings to MQTT service when they change

```javascript
// ADD THIS TO electron/main.js (in settings:save handler around line 1176+)

// After line 1200 (around where settings are broadcast), add:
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

#### Step 5: Update Profile.jsx to use IPC handlers

```javascript
// In src/pages/Profile.jsx, replace the current useEffect and IPC calls:

// Replace this:
const fetchSettings = useCallback(async () => {
    try {
        const savedSettings = await window.api.getUserSettings();
        // ... etc
    }
}, []);

// With this that calls the correct IPC handler:
const fetchSettings = useCallback(async () => {
    try {
        const savedSettings = await window.api.invoke('get-user-settings');
        // ... rest stays the same
    }
}, []);

// And replace save with:
const handleSave = async () => {
    if (!settings) return;
    setIsSaving(true);
    try {
        const response = await window.api.invoke('save-user-settings', settings);
        if (response.success) {
            setInitialSettings(settings);
            doToast.success('Settings saved!');
        } else {
            doToast.error(`Error: ${response.message}`);
        }
    } catch (error) {
        doToast.error(`Save failed: ${error.message}`);
    } finally {
        setIsSaving(false);
    }
};
```

---

## Feature #2: ⬆️ Automatically Check for Updates

### What We Need to Do

This requires:
1. Getting the current app version
2. Checking a remote server for the latest version
3. Comparing versions
4. Showing a notification if update available
5. Providing download/install option

### Implementation

#### Step 1: Create update-checker.js module

```javascript
// CREATE: electron/update-checker.js

import { app } from 'electron';
import fetch from 'node-fetch'; // or use built-in fetch in Node 18+

/**
 * Check for app updates
 * Compares current version with latest release on GitHub
 */
export async function checkForUpdates() {
    try {
        const currentVersion = app.getVersion(); // e.g., "1.0.0"
        
        // Option 1: Check GitHub API (free, no server required)
        const latestVersion = await checkGitHubReleases(
            'your-username', 
            'NueraClient-Tool'
        );
        
        if (latestVersion && isNewerVersion(latestVersion, currentVersion)) {
            return {
                hasUpdate: true,
                currentVersion,
                latestVersion,
                downloadUrl: `https://github.com/your-username/NueraClient-Tool/releases/tag/${latestVersion}`
            };
        }
        
        return {
            hasUpdate: false,
            currentVersion,
            latestVersion: currentVersion
        };
        
    } catch (error) {
        console.error('Failed to check for updates:', error);
        return { hasUpdate: false, error: error.message };
    }
}

/**
 * Fetch latest version from GitHub API
 */
async function checkGitHubReleases(owner, repo) {
    try {
        const response = await fetch(
            `https://api.github.com/repos/${owner}/${repo}/releases/latest`,
            {
                headers: {
                    'User-Agent': 'MQTT-Desktop-Client'
                }
            }
        );
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        // Extract version from tag (e.g., "v1.0.0" -> "1.0.0")
        return data.tag_name.replace(/^v/, '');
        
    } catch (error) {
        console.error('Failed to fetch GitHub releases:', error);
        return null;
    }
}

/**
 * Compare versions
 * Returns true if newVersion > currentVersion
 */
function isNewerVersion(newVersion, currentVersion) {
    const newParts = newVersion.split('.').map(Number);
    const currentParts = currentVersion.split('.').map(Number);
    
    for (let i = 0; i < Math.max(newParts.length, currentParts.length); i++) {
        const newPart = newParts[i] || 0;
        const currentPart = currentParts[i] || 0;
        
        if (newPart > currentPart) return true;
        if (newPart < currentPart) return false;
    }
    
    return false;
}

export default {
    checkForUpdates,
    checkGitHubReleases,
    isNewerVersion
};
```

#### Step 2: Add periodic check in main.js

```javascript
// ADD THIS TO electron/main.js (after mqttService and other services initialize)

import { checkForUpdates } from './update-checker.js';

let updateCheckInterval;

/**
 * Start periodic update checking
 */
function startUpdateChecker(userSettings) {
    // Check if autoCheckForUpdates is enabled
    if (!userSettings?.autoCheckForUpdates) {
        console.log('Auto-check for updates is disabled');
        return;
    }
    
    // Check on startup
    checkUpdatesAndNotify();
    
    // Check every 6 hours (in production, use whatever interval you prefer)
    updateCheckInterval = setInterval(() => {
        checkUpdatesAndNotify();
    }, 6 * 60 * 60 * 1000); // 6 hours
}

/**
 * Check and notify user if update available
 */
async function checkUpdatesAndNotify() {
    try {
        const result = await checkForUpdates();
        
        if (result.hasUpdate && mainWindow && !mainWindow.isDestroyed()) {
            // Send update notification to renderer
            mainWindow.webContents.send('update-available', {
                currentVersion: result.currentVersion,
                latestVersion: result.latestVersion,
                downloadUrl: result.downloadUrl
            });
            
            console.log(`Update available: ${result.latestVersion} (current: ${result.currentVersion})`);
        }
    } catch (error) {
        console.error('Error during update check:', error);
    }
}

/**
 * Stop update checker
 */
function stopUpdateChecker() {
    if (updateCheckInterval) {
        clearInterval(updateCheckInterval);
        updateCheckInterval = null;
    }
}

// Call when app ready with user settings
app.on('ready', () => {
    // ... existing code ...
    
    const userSettings = store.get('userSettings', {});
    startUpdateChecker(userSettings);
});

// Add IPC handler to listen for setting changes
ipcMain.on('user-settings-updated', (userSettings) => {
    if (userSettings?.autoCheckForUpdates) {
        if (!updateCheckInterval) {
            startUpdateChecker(userSettings);
        }
    } else {
        stopUpdateChecker();
    }
});

// Clean up on app quit
app.on('quit', () => {
    stopUpdateChecker();
});
```

#### Step 3: Add UI notification in renderer

```javascript
// ADD THIS TO src/components/UpdateNotification.jsx or src/pages/Dashboard.jsx

import { useEffect, useState } from 'react';

export default function UpdateNotificationListener() {
    const [updateAvailable, setUpdateAvailable] = useState(null);
    
    useEffect(() => {
        if (!window.api || typeof window.api.on !== 'function') {
            return;
        }
        
        const unsubscribe = window.api.on('update-available', (data) => {
            setUpdateAvailable(data);
            console.log('Update available:', data);
        });
        
        return () => {
            if (typeof unsubscribe === 'function') {
                unsubscribe();
            }
        };
    }, []);
    
    if (!updateAvailable) return null;
    
    return (
        <div className="fixed bottom-4 right-4 bg-blue-500 text-white p-4 rounded-lg shadow-lg max-w-sm">
            <h3 className="font-bold mb-2">
                Update Available: v{updateAvailable.latestVersion}
            </h3>
            <p className="text-sm mb-3">
                Current version: v{updateAvailable.currentVersion}
            </p>
            <div className="flex gap-2">
                <a 
                    href={updateAvailable.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-white text-blue-500 px-3 py-1 rounded font-semibold hover:bg-gray-100 transition"
                >
                    Download
                </a>
                <button
                    onClick={() => setUpdateAvailable(null)}
                    className="bg-blue-600 px-3 py-1 rounded hover:bg-blue-700 transition"
                >
                    Later
                </button>
            </div>
        </div>
    );
}
```

#### Step 4: Update Profile.jsx to handle update checks

```javascript
// In src/pages/Profile.jsx, when user changes autoCheckForUpdates setting,
// we need to notify the main process

// Add after handleSave() success:
// The settings are already being saved to backend via IPC,
// so the main process will receive the 'user-settings-updated' event
// and start/stop the update checker automatically
```

---

## Summary of Changes Needed

### Files to Create
```
✨ NEW: electron/update-checker.js
        └─ Handles version checking logic
        
✨ NEW: src/components/UpdateNotification.jsx (or add to Dashboard.jsx)
        └─ Shows update notification to user
```

### Files to Modify
```
📝 MODIFY: electron/main.js
   ├─ Add get-user-settings IPC handler
   ├─ Add save-user-settings IPC handler  
   ├─ Import update-checker.js
   ├─ Add startUpdateChecker function
   ├─ Add checkUpdatesAndNotify function
   ├─ Call on app ready
   └─ Listen for setting changes

📝 MODIFY: electron/MQTT_files/MQTT_Service.js
   ├─ Add userSettings property
   ├─ Add setUserSettings method
   └─ Check autoResubscribe before resubscribing (line 370)

📝 MODIFY: src/pages/Profile.jsx
   └─ Fix IPC handler calls to use correct names
```

---

## Implementation Difficulty & Effort

| Feature | Difficulty | Time | Priority |
|---------|-----------|------|----------|
| **Auto Resubscribe** | 🟢 EASY | 1-2 hours | HIGH |
| **Check Updates** | 🟡 MEDIUM | 2-3 hours | MEDIUM |
| **Both Together** | 🟡 MEDIUM | 3-4 hours | - |

### Why Auto Resubscribe is Easy
- Re-subscribe logic already exists ✅
- Just need to add conditional check
- IPC handlers already exist mostly
- Minimal risk

### Why Check Updates is Medium  
- Need to handle version comparison
- Need to decide on update source (GitHub, custom server, etc.)
- Need to add notification UI
- Need to handle edge cases (no internet, API errors, etc.)

---

## Testing Checklist

### For Auto Resubscribe
- [ ] Subscribe to multiple topics
- [ ] Close app
- [ ] Open app again
- [ ] Verify topics re-subscribed automatically
- [ ] Toggle setting OFF
- [ ] Repeat - topics should NOT re-subscribe
- [ ] Toggle setting ON
- [ ] Test with network disconnects

### For Check Updates
- [ ] Install current version
- [ ] Release new version (v1.0.1)
- [ ] Run app with check updates enabled
- [ ] Verify notification appears
- [ ] Click "Download"
- [ ] Verify takes to release page
- [ ] Toggle check updates OFF
- [ ] Restart app
- [ ] Verify no notification

---

## Recommendation

**Priority Order to Implement:**
1. **FIRST**: Auto Resubscribe (easier, already 80% done)
2. **SECOND**: Check Updates (depends on your GitHub repo setup)

Both can be implemented in a single session (3-4 hours total).

Would you like me to implement one or both of these features?
