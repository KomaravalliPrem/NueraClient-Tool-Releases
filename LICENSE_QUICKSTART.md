# License System - Quick Start Guide

## 🚀 Setup (5 Minutes)

### Step 1: Change Secret Key
**CRITICAL: Do this before distributing your app!**

Generate a secure key:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Update in **TWO** files:
1. `electron/LicenseManager.js` → Line 6
2. `tools/license-generator.js` → Line 7

Replace:
```javascript
const LICENSE_SECRET = 'YOUR_SECRET_KEY_CHANGE_THIS_IN_PRODUCTION';
```

### Step 2: Generate License
```bash
# Syntax: node tools/license-generator.js <email> <expiry> <instances>

# Example 1: 1-year license for 1 machine
node tools/license-generator.js john@example.com 2025-12-31 1

# Example 2: Lifetime license
node tools/license-generator.js jane@example.com null 1

# Example 3: 3-machine license
node tools/license-generator.js company@example.com 2026-01-01 3
```

### Step 3: User Activation
1. User opens app → Navigate to "License" page (add to menu)
2. User copies their **Machine ID**
3. User sends Machine ID to you
4. You generate license and send to user
5. User pastes license key → Click "Activate"

## 📋 Quick Reference

### License Format
```
<base64_payload>.<hmac_signature>
```

### Payload Contains
- Email address
- Expiry date (or null)
- Max instances allowed
- Creation timestamp

### Validation Checks
✅ Signature valid (not tampered)  
✅ Not expired  
✅ Machine ID matches  
✅ Activation limit not exceeded  

## 🔒 Security Features

| Feature | Description |
|---------|-------------|
| **Hardware Binding** | License tied to specific machine |
| **Offline Validation** | No internet required |
| **Tamper-Proof** | Cryptographic signature |
| **Encrypted Storage** | Local data encrypted |
| **One Instance** | Prevents sharing |

## 🛠️ Integration Checklist

- [x] LicenseManager.js created
- [x] License.jsx UI created
- [x] IPC handlers added to main.js
- [x] API exposed in preload.js
- [x] Route added to App.jsx
- [ ] **Change SECRET_KEY** ⚠️
- [ ] Add "License" to app menu
- [ ] Test activation flow
- [ ] Build and distribute

## 📱 Add to App Menu

Edit `src/components/Layout.jsx` or your menu component:

```jsx
<Link to="/license" className="menu-item">
  <Key className="w-5 h-5" />
  <span>License</span>
</Link>
```

## 🚨 Enforcement Modes

### Current: Soft (Trial Mode)
- App opens without license
- Shows license page
- User can still use app

### Production: Hard (Recommended)
Add to `electron/main.js` after license check:

```javascript
if (!licenseStatus.licensed) {
    dialog.showErrorBox(
        'License Required',
        'This application requires a valid license to run.\n\n' +
        'Please contact support@yourcompany.com'
    );
    app.quit();
    return;
}
```

## 📊 Testing

### Test Valid License
```bash
# Generate test license
node tools/license-generator.js test@test.com 2030-12-31 1

# Copy the output license key
# Paste in app and activate
```

### Test Expired License
```bash
# Generate expired license
node tools/license-generator.js test@test.com 2020-01-01 1

# Should show "License expired" error
```

### Test Multi-Instance
```bash
# Generate 2-instance license
node tools/license-generator.js test@test.com 2030-12-31 2

# Activate on first machine ✅
# Activate on second machine ✅
# Activate on third machine ❌ (limit reached)
```

## 🔧 Troubleshooting

**Q: Where is license data stored?**  
A: `%APPDATA%/mqtt-data/license-data.json` (Windows)

**Q: How to reset license?**  
A: Delete the file above or use "Deactivate" button

**Q: Can user transfer license?**  
A: Yes, deactivate on old machine, activate on new one

**Q: What if user reinstalls OS?**  
A: Machine ID changes, need new license or manual reset

## 📞 Support Workflow

1. **User requests license**
   - Collect: Email, Machine ID
   - Generate license
   - Send via email

2. **User reports activation issue**
   - Verify license key format
   - Check expiry date
   - Confirm machine ID
   - Check activation count

3. **User needs transfer**
   - Ask to deactivate from old machine
   - Or manually remove from activations
   - Generate new license if needed

## 🎯 Next Steps

1. ✅ Change SECRET_KEY
2. ✅ Test activation flow
3. ✅ Add to app menu
4. ✅ Choose enforcement mode
5. ✅ Build production app
6. ✅ Document for users
7. ✅ Set up support process

## 📚 Full Documentation

See `LICENSE_SYSTEM.md` for complete details.
