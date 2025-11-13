# 🧪 Auto Resubscribe - Complete Testing Checklist

## Test Environment

**App**: NueraClient-Tool_9  
**Feature**: Auto Resubscribe on Connection  
**Date**: November 13, 2025  
**Status**: Ready for Testing  

---

## Pre-Test Setup

- [ ] App builds without errors: `npm run dev`
- [ ] App starts successfully: `npm start`
- [ ] Electron window opens
- [ ] Browser DevTools available (F12)
- [ ] Console panel accessible for log viewing
- [ ] MQTT test broker ready (e.g., test.mosquitto.org or local broker)

---

## Test 1: Basic Functionality - Auto Resubscribe ENABLED

**Objective**: Verify auto-resubscribe works when enabled (default)

### Setup
- [ ] App running
- [ ] No active MQTT connections

### Execute
1. [ ] Navigate to **Profile** page
2. [ ] Verify toggle "Auto Resubscribe on Connection" shows **enabled/ON**
3. [ ] Note the setting name in UI matches profile
4. [ ] Navigate to **Connections** page
5. [ ] Create or select an MQTT connection profile
6. [ ] Click **Connect**
7. [ ] Wait for connection success (green status)
8. [ ] Navigate to **Subscribe** page
9. [ ] Subscribe to a test topic (e.g., `test/topic` or `topic/test/data`)
10. [ ] Verify subscription shows in list with QoS and status

### Trigger Reconnection
11. [ ] Open browser console (F12)
12. [ ] Filter for `[MQTTService]` messages
13. [ ] **Option A**: Click **Disconnect** button then **Connect**
14. [ ] **Option B**: Simulate network outage (if possible)
15. [ ] Wait 2-3 seconds for reconnect

### Verify Results
16. [ ] Check console logs for: `Auto-resubscribe enabled: Re-subscribed to X topic(s)`
17. [ ] Verify subscription remains active in UI
18. [ ] Check if any new messages are received on the topic
19. [ ] **Expected**: Topics are auto-resubscribed ✅

### Screenshots/Logs
- [ ] Screenshot of Profile with toggle ON
- [ ] Console output showing re-subscription
- [ ] Subscribe page showing active topics after reconnect

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Test 2: Basic Functionality - Auto Resubscribe DISABLED

**Objective**: Verify topics do NOT auto-resubscribe when disabled

### Setup
- [ ] App running
- [ ] Connected to MQTT broker with active subscriptions
- [ ] At least one topic subscribed

### Execute
1. [ ] Navigate to **Profile** page
2. [ ] Toggle "Auto Resubscribe on Connection" to **OFF/DISABLED**
3. [ ] Verify toggle shows disabled state
4. [ ] Click **Save** button
5. [ ] Verify success message appears
6. [ ] Navigate to **Subscribe** page
7. [ ] Note current subscriptions (e.g., `test/topic`)

### Trigger Reconnection
8. [ ] Open browser console (F12)
9. [ ] Filter for `[MQTTService]` messages
10. [ ] Disconnect from MQTT broker
11. [ ] Wait for reconnection
12. [ ] Monitor console logs during reconnect

### Verify Results
13. [ ] Check console for: `Auto-resubscribe disabled: Skipping automatic re-subscription`
14. [ ] Go to **Subscribe** page
15. [ ] Verify subscription list is **EMPTY** or shows "not subscribed"
16. [ ] **Expected**: Topics are NOT auto-resubscribed ✅

### Screenshots/Logs
- [ ] Screenshot of Profile with toggle OFF
- [ ] Console output showing skip message
- [ ] Subscribe page showing empty topic list after reconnect

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Test 3: Runtime Configuration Update

**Objective**: Verify settings change takes effect immediately without restart

### Setup
- [ ] App running
- [ ] Connected to MQTT with active subscriptions
- [ ] Auto-resubscribe currently **ENABLED**

### Phase 1: Enable → Disable
1. [ ] Navigate to **Profile** page
2. [ ] Verify "Auto Resubscribe" is **ON**
3. [ ] Toggle to **OFF**
4. [ ] Click **Save**
5. [ ] Check console for: `Updated user settings. autoResubscribe: false`
6. [ ] Navigate to **Subscribe** page
7. [ ] Note number of active subscriptions (e.g., 3 topics)
8. [ ] Disconnect from MQTT
9. [ ] Wait for auto-reconnect (2-3 seconds)
10. [ ] Check **Subscribe** page
11. [ ] **Expected**: Subscriptions dropped, list empty ✅

### Phase 2: Disable → Enable
12. [ ] Navigate to **Profile** page
13. [ ] Toggle "Auto Resubscribe" to **ON**
14. [ ] Click **Save**
15. [ ] Check console for: `Updated user settings. autoResubscribe: true`
16. [ ] Disconnect from MQTT
17. [ ] Wait for auto-reconnect (2-3 seconds)
18. [ ] Check **Subscribe** page
19. [ ] **Expected**: Subscriptions restored, same topics active ✅

### Console Validation
- [ ] Two "Updated user settings" messages with correct boolean values
- [ ] One skip message (when disabled)
- [ ] One re-subscribe message (when enabled)

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Test 4: Multiple Connection Profiles

**Objective**: Verify auto-resubscribe works independently per profile

### Setup
- [ ] Create or have access to 2+ MQTT connection profiles
- [ ] Profile A: Connected to Broker A
- [ ] Profile B: Connected to Broker B (if available)

### Execute
1. [ ] Go to **Profile** page
2. [ ] Set "Auto Resubscribe" to **ON**
3. [ ] Save settings
4. [ ] Create/use Profile A connection
5. [ ] Connect to Profile A
6. [ ] Subscribe to topics on Profile A (e.g., `broker_a/topic`)
7. [ ] Switch to Profile B (or create new connection)
8. [ ] Connect to Profile B
9. [ ] Subscribe to different topics on Profile B (e.g., `broker_b/topic`)
10. [ ] Verify both profiles have subscriptions
11. [ ] Now go to **Profile** page
12. [ ] Set "Auto Resubscribe" to **OFF**
13. [ ] Save settings
14. [ ] Disconnect Profile A
15. [ ] Wait for reconnect
16. [ ] Check Profile A subscriptions: **Should be EMPTY**
17. [ ] Disconnect Profile B
18. [ ] Wait for reconnect
19. [ ] Check Profile B subscriptions: **Should be EMPTY**

### Expected Result
- [ ] Both profiles respect the same global setting ✅
- [ ] Both lose subscriptions when disabled ✅

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Test 5: Message Reception After Auto-Resubscribe

**Objective**: Verify messages are received after auto-resubscription

### Setup
- [ ] App connected to MQTT
- [ ] Test publisher ready (e.g., MQTT client, or another app publishing)
- [ ] Auto-resubscribe **ENABLED**

### Execute
1. [ ] Subscribe to topic: `test/autosub`
2. [ ] Verify subscription active
3. [ ] Publish message to `test/autosub` from external publisher
4. [ ] Verify message received in Subscribe page
5. [ ] Note message count (e.g., 1 message)
6. [ ] Disconnect MQTT
7. [ ] Publish another message from external publisher
8. [ ] Wait for auto-reconnect
9. [ ] Check if messages are now visible
10. [ ] Publish a new message to `test/autosub`
11. [ ] Verify new message received

### Expected Results
- [ ] Before disconnect: Messages received ✅
- [ ] After reconnect: Topic is subscribed ✅
- [ ] After reconnect: New messages received ✅

### Message Count Tracking
- [ ] Before disconnect: X messages
- [ ] Published while disconnected: Not visible (expected)
- [ ] After reconnect: Topic subscribed again ✅
- [ ] New publish: Received ✅

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Test 6: Persistence After App Restart

**Objective**: Verify settings persist after app restart

### Setup
- [ ] App running
- [ ] Auto-resubscribe setting configured

### Execute
1. [ ] Go to **Profile** page
2. [ ] Note current state of "Auto Resubscribe" toggle
3. [ ] Save current state
4. [ ] Completely close the app (⚠️ Clean exit)
5. [ ] Wait 2 seconds
6. [ ] Restart the app
7. [ ] Go to **Profile** page
8. [ ] **Expected**: Toggle state is same as before closing ✅

### Test Both States
- [ ] Restart with auto-resubscribe **ON**: Verify still ON ✅
- [ ] Set to **OFF**, save, restart: Verify still OFF ✅

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Test 7: Rapid Reconnects

**Objective**: Verify auto-resubscribe handles rapid reconnections

### Setup
- [ ] App running
- [ ] Connected to MQTT
- [ ] Multiple subscriptions active (3-5 topics)
- [ ] Auto-resubscribe **ENABLED**

### Execute
1. [ ] Open browser console
2. [ ] Disconnect MQTT
3. [ ] Immediately reconnect (within 1 second of disconnect)
4. [ ] Repeat 2-3 times rapidly
5. [ ] Monitor console for errors or duplicate messages
6. [ ] Check subscription list after each cycle

### Expected Results
- [ ] No errors in console ✅
- [ ] No duplicate subscriptions created ✅
- [ ] Topics remain subscribed ✅
- [ ] No memory leaks or resource issues ✅

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Test 8: Error Scenarios

**Objective**: Verify graceful handling of edge cases

### Scenario 8A: Connection Refused
1. [ ] Configure MQTT to non-existent broker
2. [ ] Set auto-resubscribe **ON**
3. [ ] Attempt connection
4. [ ] **Expected**: Error message, no crash ✅

### Scenario 8B: Connection Timeout
1. [ ] Configure valid broker that's slow to respond
2. [ ] Attempt connection
3. [ ] **Expected**: Graceful timeout, no infinite loops ✅

### Scenario 8C: Settings Not Found
1. [ ] Manually delete userSettings from store (for testing)
2. [ ] Restart app
3. [ ] **Expected**: App defaults to auto-resubscribe ON ✅

### Scenario 8D: MQTT Service Unavailable
1. [ ] In console, verify mqttService check happens safely
2. [ ] **Expected**: No undefined errors in logs ✅

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Test 9: UI/UX Verification

**Objective**: Verify user interface works as expected

### Profile Page
- [ ] Toggle renders correctly
- [ ] Toggle has proper on/off states
- [ ] Toggle is clickable
- [ ] Label text is clear and visible
- [ ] Save button works
- [ ] Success message appears
- [ ] Setting persists after save

### Subscribe Page
- [ ] Subscriptions show/hide correctly based on connection
- [ ] Subscription list updates after reconnect
- [ ] Topic names are readable
- [ ] QoS values are shown
- [ ] Status indicators update

### Connection/Disconnect
- [ ] Connection status updates clearly
- [ ] Reconnect triggers automatically
- [ ] Disconnect works immediately
- [ ] No UI freezes during reconnect

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Test 10: Performance Verification

**Objective**: Verify no performance impact

### Memory Usage
- [ ] Check DevTools memory before/after auto-resubscribe
- [ ] No significant increase in memory usage
- [ ] No memory leak after multiple reconnects

### Connection Speed
- [ ] Measure time to reconnect with auto-resubscribe enabled
- [ ] Compare with manual subscription time
- [ ] Should be similar or faster

### CPU Usage
- [ ] Check DevTools CPU during auto-resubscribe
- [ ] Should be minimal (< 5% spike)
- [ ] Returns to normal immediately after

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Regression Testing

**Objective**: Verify no existing features broke

### Core MQTT Features
- [ ] Connect to MQTT ✅
- [ ] Disconnect from MQTT ✅
- [ ] Publish messages ✅
- [ ] Manual subscribe ✅
- [ ] Manual unsubscribe ✅
- [ ] Message reception ✅
- [ ] Message persistence ✅

### Profile Features
- [ ] Save user settings (nickname, theme, language) ✅
- [ ] Toggle desktop notifications ✅
- [ ] Change theme ✅
- [ ] Change language ✅

### Other Features
- [ ] Analytics still works ✅
- [ ] Scripts still execute ✅
- [ ] Serial port still works ✅
- [ ] Plugins still load ✅
- [ ] System logs still capture ✅

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Final Verification

### Code Review
- [ ] All changes compile without errors ✅
- [ ] No TypeScript warnings ✅
- [ ] No ESLint warnings ✅
- [ ] Code follows existing patterns ✅
- [ ] Comments are clear ✅

### Logging
- [ ] Console messages are helpful for debugging ✅
- [ ] No spam or excessive logging ✅
- [ ] Error messages are clear ✅

### Documentation
- [ ] Auto-resubscribe toggle is labeled clearly ✅
- [ ] User can find setting in Profile ✅
- [ ] Setting purpose is obvious from label ✅

### Result
- [ ] PASS ✅ or FAIL ❌

---

## Summary Report

### Test Results
| Test # | Test Name | Result | Notes |
|--------|-----------|--------|-------|
| 1 | Auto Resubscribe Enabled | ⏳ | |
| 2 | Auto Resubscribe Disabled | ⏳ | |
| 3 | Runtime Config Update | ⏳ | |
| 4 | Multiple Profiles | ⏳ | |
| 5 | Message Reception | ⏳ | |
| 6 | Persistence After Restart | ⏳ | |
| 7 | Rapid Reconnects | ⏳ | |
| 8 | Error Scenarios | ⏳ | |
| 9 | UI/UX Verification | ⏳ | |
| 10 | Performance | ⏳ | |

### Overall Status
- Total Tests: 10
- Passed: ⏳
- Failed: ⏳
- Passed %: ⏳

### Issues Found
```
(None yet - fill in if any issues discovered during testing)
```

### Sign-Off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Tester | ________ | __/__/__ | ________ |
| Reviewer | ________ | __/__/__ | ________ |
| Approver | ________ | __/__/__ | ________ |

---

## Notes & Observations

```
(Space for tester notes and observations)

```

---

**Testing Status**: 🟢 Ready to Execute  
**Last Updated**: November 13, 2025  
**Feature**: Auto Resubscribe on Connection  
**Build**: Development (npm run dev)
