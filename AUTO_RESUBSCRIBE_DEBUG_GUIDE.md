# 🐛 AUTO RESUBSCRIBE - DEBUGGING GUIDE

## Issue: Auto-Resubscribe Works Even When Disabled

**Status**: Investigating  
**Date**: November 13, 2025  

---

## 📊 Problem Description

When you:
1. Go to Profile page
2. Toggle "Auto Resubscribe" to **OFF** (disabled)
3. Click **Save**
4. Disconnect from MQTT
5. Wait for reconnection

**Expected Result**: Topics should NOT auto-resubscribe  
**Actual Result**: Topics ARE auto-resubscribing anyway ❌

---

## 🔍 What I Added - Enhanced Logging

I've added comprehensive console logging to trace the issue. Here's what to look for:

### Step 1: Check Settings Save (Profile.jsx)

Open **DevTools Console** (F12) and toggle the setting, then click Save.

**Look for these console logs**:

```
[Profile.jsx] Saving settings: {
  nickname: "MQTT Developer",
  theme: "System",
  language: "English",
  autoResubscribe: false,     ← Check this value!
  autoCheckForUpdates: true
}

[Profile.jsx] Auto Resubscribe value: false
[Profile.jsx] Save response: {success: true, message: "User profile updated successfully."}
```

**What This Tells You**:
- ✅ If `autoResubscribe: false` → Setting is being saved correctly in UI
- ❌ If `autoResubscribe: true` → Toggle isn't actually toggling

---

### Step 2: Check Backend Settings (main.js)

In **DevTools Console**, look for main.js logs:

```
[main.js] Received save-user-settings request with: {...}
[main.js] autoResubscribe value: false
[main.js] Settings saved to store
[main.js] Calling mqttService.setUserSettings with: {...}
[main.js] MQTT service settings updated
```

**What This Tells You**:
- ✅ If `autoResubscribe value: false` → Setting reached the backend
- ❌ If value is `true` → Something changed between UI and backend
- ❌ If "MQTT service settings updated" missing → mqttService.setUserSettings() not found

---

### Step 3: Check MQTT Service (MQTT_Service.js)

Look for these logs when service updates:

```
[MQTTService] Updated user settings. autoResubscribe: false
```

And when connection happens:

```
[MQTTService] On Connect Handler - Current userSettings: {
  nickname: "MQTT Developer",
  theme: "System",
  language: "English",
  autoResubscribe: false,     ← Critical check
  autoCheckForUpdates: true
}

[MQTTService] shouldAutoResubscribe evaluated to: false
[MQTTService] autoResubscribe value from settings: false
[MQTTService] Auto-resubscribe DISABLED - Skipping automatic re-subscription
```

**What This Tells You**:
- ✅ If shows `false` → Logic is working correctly
- ❌ If shows `true` → Setting never made it to MQTT service
- ❌ If missing → connect handler not being called

---

## 🧪 Testing Steps to Identify the Problem

### Test 1: Verify UI Toggle Works

1. Open DevTools Console (F12)
2. Go to **Profile** page
3. Click "Auto Resubscribe" toggle to turn it **OFF**
4. Look at console

**Expected**: You should see one of these patterns:

**PASS** ✅:
```
[Profile.jsx] Saving settings: {..., autoResubscribe: false, ...}
[Profile.jsx] Auto Resubscribe value: false
```

**FAIL** ❌:
```
[Profile.jsx] Saving settings: {..., autoResubscribe: true, ...}
```
→ If this, toggle isn't working in UI

---

### Test 2: Verify Settings Reach Backend

1. Keep DevTools Console open
2. In Profile: Toggle OFF and click **Save**
3. Look for main.js logs

**PASS** ✅:
```
[main.js] Received save-user-settings request with: {..., autoResubscribe: false}
[main.js] autoResubscribe value: false
```

**FAIL** ❌:
```
[main.js] Received save-user-settings request with: {..., autoResubscribe: true}
```
→ Setting changed between UI and backend (bug in IPC)

---

### Test 3: Verify MQTT Service Receives Settings

1. Keep DevTools open
2. In Profile: Toggle OFF and click **Save**
3. Look for these logs:

**PASS** ✅:
```
[main.js] Calling mqttService.setUserSettings with: {..., autoResubscribe: false}
[main.js] MQTT service settings updated
[MQTTService] Updated user settings. autoResubscribe: false
```

**FAIL** ❌:
```
[main.js] Calling mqttService.setUserSettings with: {..., autoResubscribe: true}
[main.js] MQTT service settings updated
[MQTTService] Updated user settings. autoResubscribe: true
```
→ Setting is being corrupted somewhere

---

### Test 4: Verify Connect Handler Checks Setting

1. Keep DevTools open
2. In Profile: Toggle OFF and click **Save**
3. Go to Subscribe page and subscribe to a topic
4. Disconnect MQTT
5. Wait for reconnection
6. Check console during reconnection

**PASS** ✅:
```
[MQTTService] On Connect Handler - Current userSettings: {..., autoResubscribe: false}
[MQTTService] shouldAutoResubscribe evaluated to: false
[MQTTService] autoResubscribe value from settings: false
[MQTTService] Auto-resubscribe DISABLED - Skipping automatic re-subscription
```
→ Settings correct, but still auto-resubscribing = something else is wrong

**FAIL** ❌:
```
[MQTTService] On Connect Handler - Current userSettings: {..., autoResubscribe: true}
[MQTTService] shouldAutoResubscribe evaluated to: true
[MQTTService] Auto-resubscribe ENABLED - Resubscribing to X topic(s)...
[MQTTService] Auto-resubscribe enabled: Re-subscribed to X topic(s)
```
→ Setting never made it to MQTT service

---

## 🎯 Possible Root Causes

### Cause 1: Toggle in UI Not Working
**Symptoms**: Console shows `autoResubscribe: true` when you toggle OFF  
**Location**: Check Profile.jsx toggle logic  
**Fix**: Verify handleChange is called with `false` value

### Cause 2: Settings Not Saved to Store
**Symptoms**: Main.js logs show old value after toggle  
**Location**: Check electron-store configuration  
**Fix**: Verify store.set() is actually persisting changes

### Cause 3: MQTT Service Not Receiving Updates
**Symptoms**: Main.js saves correctly, but MQTT logs show old value  
**Location**: Check mqttService.setUserSettings() method  
**Fix**: Verify method exists and is being called

### Cause 4: Settings Not Loaded on App Start
**Symptoms**: Logs show `autoResubscribe: true` even after saving OFF  
**Location**: Check MQTT_Service constructor  
**Fix**: Verify `this.userSettings = this.store.get('userSettings', {})` 

### Cause 5: Multiple MQTT Service Instances
**Symptoms**: One instance has new setting, another has old  
**Location**: Check how mqttService is initialized  
**Fix**: Ensure only one instance exists

### Cause 6: Race Condition
**Symptoms**: Reconnection happens before settings update completes  
**Location**: Check timing of calls  
**Fix**: Add await or Promise handling

---

## 🔧 How to Debug Step-by-Step

### Option A: Quick Check (5 minutes)

1. Open DevTools (F12)
2. Go to Profile page
3. Toggle "Auto Resubscribe" OFF
4. Click Save
5. **Look for error messages in console**
6. **Check if it shows `autoResubscribe: false` in all logs**

### Option B: Detailed Check (15 minutes)

1. Clear console
2. Go to Profile
3. Toggle OFF, Save
4. **Check**: Is `autoResubscribe: false` in all main.js logs?
5. Subscribe to topic
6. Disconnect MQTT
7. **Check**: Are connect handler logs showing `autoResubscribe: false`?
8. **Check**: Does it say "Auto-resubscribe DISABLED"?
9. **Verify**: Topics NOT re-subscribed?

---

## 💾 Console Output Examples

### When Working Correctly (OFF Setting)

```console
[Profile.jsx] Saving settings: {nickname: "MQTT Developer", theme: "System", language: "English", autoResubscribe: false, autoCheckForUpdates: true}

[Profile.jsx] Auto Resubscribe value: false

[Profile.jsx] Save response: {success: true, message: "User profile updated successfully."}

[main.js] Received save-user-settings request with: {nickname: "MQTT Developer", theme: "System", language: "English", autoResubscribe: false, autoCheckForUpdates: true}

[main.js] autoResubscribe value: false

[main.js] Settings saved to store

[main.js] Calling mqttService.setUserSettings with: {nickname: "MQTT Developer", theme: "System", language: "English", autoResubscribe: false, autoCheckForUpdates: true}

[main.js] MQTT service settings updated

[MQTTService] Updated user settings. autoResubscribe: false

[Reconnection happens]

[MQTTService] On Connect Handler - Current userSettings: {nickname: "MQTT Developer", theme: "System", language: "English", autoResubscribe: false, autoCheckForUpdates: true}

[MQTTService] shouldAutoResubscribe evaluated to: false

[MQTTService] autoResubscribe value from settings: false

[MQTTService] Auto-resubscribe DISABLED - Skipping automatic re-subscription
```

**This means**: ✅ Feature working as intended

---

### When Broken (Still Auto-Subscribing)

```console
[MQTTService] On Connect Handler - Current userSettings: {nickname: "MQTT Developer", theme: "System", language: "English", autoResubscribe: true, autoCheckForUpdates: true}

[MQTTService] shouldAutoResubscribe evaluated to: true

[MQTTService] Auto-resubscribe ENABLED - Resubscribing to 3 topic(s)...

[MQTTService] Auto-resubscribe enabled: Re-subscribed to 3 topic(s)
```

**This means**: ❌ Setting showing as `true` when it should be `false`

---

## 📋 Debugging Checklist

### Profile.jsx Level
- [ ] Toggle changes UI visually
- [ ] Save logs show correct value
- [ ] Alert message appears

### main.js Level
- [ ] Logs show setting was received
- [ ] Logs show setting was saved to store
- [ ] Logs show MQTT service was called

### MQTT_Service Level
- [ ] Logs show settings were received
- [ ] Logs show new setting value when connect fires
- [ ] shouldAutoResubscribe evaluates correctly

### Final Verification
- [ ] When OFF: No auto-resubscribe happens
- [ ] When ON: Auto-resubscribe works
- [ ] Toggle works in real-time (no restart needed)

---

## 🆘 What To Do Next

### Send Me Console Output

1. Clear console
2. Perform the exact steps to trigger the bug
3. **Copy ALL console output** (Ctrl+A, Ctrl+C in console)
4. **Tell me**:
   - Did you toggle to OFF or ON?
   - Did you click Save?
   - Did you disconnect/reconnect?
   - What do the logs show?

### Example Report

```
I toggled Auto Resubscribe to OFF and clicked Save.

Console showed:
[Profile.jsx] Auto Resubscribe value: false
[main.js] autoResubscribe value: false
[MQTTService] Updated user settings. autoResubscribe: false

Then I disconnected and reconnected MQTT.

Console showed:
[MQTTService] On Connect Handler - Current userSettings: {... autoResubscribe: false}
[MQTTService] shouldAutoResubscribe evaluated to: false
[MQTTService] Auto-resubscribe DISABLED - Skipping automatic re-subscription

But topics still auto-resubscribed anyway!
```

---

## 🎯 Summary

I've added enhanced logging to help identify exactly where the bug is:

1. **Profile.jsx** - Logs when you toggle and save
2. **main.js** - Logs when settings arrive and are passed to MQTT
3. **MQTT_Service.js** - Logs when settings are received and when connection checks them

**Next Step**: Run the debugging tests above and share the console output with the specific values showing.

This will help us pinpoint exactly where the setting is being lost or ignored!
