# Fix: Removed Duplicate Desktop Notifications Toggle from Profile Tab

## Problem Found
There were **two separate notification toggles** in the application, causing confusion:

1. ✅ **Settings Tab** (`Settings.jsx`) - "Show Desktop Notifications" 
   - Part of "Application Preferences"
   - Properly integrated with app-wide settings system
   - Broadcasts changes to all components via `window.appSettings`

2. ❌ **Profile Tab** (`Profile.jsx`) - "Enable Desktop Notifications" (REMOVED)
   - Duplicate setting
   - Confusing for users (two places to toggle the same setting)
   - Not part of the main settings system

## Decision: Remove from Profile Tab

✅ **Kept**: Desktop Notifications toggle in **Settings.jsx**
- This is the primary location for application-wide settings
- Properly integrated with backend sync and app-wide broadcasting
- Consistent with the architecture

❌ **Removed**: Desktop Notifications toggle from **Profile.jsx**
- Profile tab should focus on user-specific data (nickname, theme, language)
- Application preferences belong in the Settings tab
- Eliminates confusion and maintains single source of truth

## Changes Made

### `src/pages/Profile.jsx`
1. **Removed** the "Enable Desktop Notifications" toggle from the General Preferences section
2. **Removed** `enableNotifications` from state destructuring
3. **Removed** unused `Bell` icon import

### Result
**Profile Tab** now contains only:
- **User Information**: Nickname, Platform
- **General Preferences**: Application Theme, Interface Language
- **User-Specific Toggles**: Auto Resubscribe on Connection, Automatically Check for Updates
- **Application Details**: Version, Build Type

**Settings Tab** remains as the single source of truth for:
- MQTT Connection Settings
- **Application Preferences** (including "Show Desktop Notifications")
- Log Level
- AI Copilot Settings

## User Experience Improvement

✅ Clearer UI - Users now know where to find notification settings
✅ Single Source of Truth - Only one place to toggle notifications
✅ Reduced Confusion - No conflicting settings in different tabs
✅ Architectural Consistency - All app-wide settings in one dedicated tab

## Testing

To verify the fix:
1. Navigate to the **Profile tab** → You should NOT see "Enable Desktop Notifications" toggle anymore
2. Navigate to the **Settings tab** → The "Show Desktop Notifications" toggle is still there in "Application Preferences"
3. Toggle it on/off and save → Notifications should respond app-wide
