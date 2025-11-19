# License System Documentation

## Overview
This application uses a secure offline license system with hardware binding to prevent unauthorized usage.

## Features
- ✅ **Offline Validation** - No internet required after activation
- ✅ **Hardware Binding** - One license per machine
- ✅ **Expiry Support** - Time-limited or lifetime licenses
- ✅ **Multi-Instance Control** - Limit activations per license
- ✅ **Tamper-Proof** - Cryptographic signature validation

## How It Works

### 1. License Generation (Admin/Vendor Side)
```bash
# Generate a license key
node tools/license-generator.js user@example.com 2025-12-31 1

# Parameters:
# - Email: User's email address
# - Expiry Date: YYYY-MM-DD or "null" for lifetime
# - Max Instances: Number of machines allowed (default: 1)
```

### 2. User Activation
1. User opens the app and navigates to License page
2. User copies their Machine ID
3. User sends Machine ID to you (vendor)
4. You generate a license key for that user
5. User pastes the license key and clicks "Activate"

### 3. Validation Process
- App validates license signature (prevents tampering)
- Checks expiry date
- Verifies machine ID matches
- Checks activation limit

## Security Features

### Hardware Binding
- Uses `node-machine-id` to generate unique machine identifier
- Based on: MAC address, hostname, and system UUID
- Prevents license sharing between machines

### Cryptographic Signing
- HMAC-SHA256 signature
- Secret key stored in code (obfuscated in production build)
- Tamper detection

### Secure Storage
- License data encrypted with `electron-store`
- Activation records stored locally
- Machine ID verification on every app start

## Configuration

### Change Secret Key (IMPORTANT!)
**Before production, change the secret key in both files:**

1. `electron/LicenseManager.js`:
```javascript
const LICENSE_SECRET = 'YOUR_SECRET_KEY_CHANGE_THIS_IN_PRODUCTION';
```

2. `tools/license-generator.js`:
```javascript
const LICENSE_SECRET = 'YOUR_SECRET_KEY_CHANGE_THIS_IN_PRODUCTION';
```

**Use a strong random key:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Usage Examples

### Generate Lifetime License
```bash
node tools/license-generator.js john@example.com null 1
```

### Generate 1-Year License
```bash
node tools/license-generator.js jane@example.com 2025-12-31 1
```

### Generate Multi-Instance License (3 machines)
```bash
node tools/license-generator.js company@example.com 2026-01-01 3
```

## API Reference

### Frontend (React)
```javascript
// Check license status
const status = await window.api.license.check();
// Returns: { licensed: boolean, message: string, data: object }

// Activate license
const result = await window.api.license.activate(licenseKey);
// Returns: { success: boolean, message: string }

// Get license info
const info = await window.api.license.getInfo();
// Returns: { email, expiryDate, daysRemaining, valid, machineId }

// Get machine ID
const machineId = await window.api.license.getMachineId();

// Deactivate license
const result = await window.api.license.deactivate();
```

### Backend (Electron Main)
```javascript
import LicenseManager from './LicenseManager.js';

const licenseManager = new LicenseManager();

// Check license
const status = licenseManager.checkLicense();

// Activate
const result = licenseManager.activateLicense(licenseKey);

// Get info
const info = licenseManager.getLicenseInfo();
```

## Enforcement Options

### Option 1: Soft Enforcement (Current)
- App opens regardless of license status
- Shows license page if unlicensed
- User can still access app (trial mode)

### Option 2: Hard Enforcement (Recommended for Production)
Add to `main.js` after license check:
```javascript
if (!licenseStatus.licensed) {
    // Show license-only window
    const licenseWindow = new BrowserWindow({
        width: 600,
        height: 400,
        resizable: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });
    
    licenseWindow.loadURL('http://localhost:5173/#/license');
    return; // Don't create main window
}
```

### Option 3: Feature Limitation
```javascript
// In React components
const { licensed } = await window.api.license.check();

if (!licensed) {
    // Disable premium features
    return <div>This feature requires a valid license</div>;
}
```

## Troubleshooting

### License Not Activating
- Check if license key is copied correctly (no extra spaces)
- Verify expiry date hasn't passed
- Ensure machine ID matches the one license was generated for

### "Already Activated on Another Machine"
- License is already in use on a different computer
- User must deactivate from the other machine first
- Or generate a new license with higher `maxInstances`

### License Lost After Reinstall
- License data is stored in: `%APPDATA%/mqtt-data/license-data.json`
- Backup this file before reinstalling
- Or deactivate before uninstalling

## Best Practices

1. **Keep Secret Key Secure**
   - Don't commit to public repositories
   - Use environment variables in production
   - Rotate keys periodically

2. **License Distribution**
   - Send licenses via secure channels (email, customer portal)
   - Include clear activation instructions
   - Provide support contact

3. **Monitoring**
   - Log activation attempts
   - Track license usage
   - Monitor for abuse patterns

4. **User Experience**
   - Clear error messages
   - Easy activation process
   - Grace period for expired licenses

## Advanced: Online Validation (Optional)

For real-time validation and revocation, implement a license server:

```javascript
// In LicenseManager.js
async validateOnline(licenseKey) {
    const response = await fetch('https://your-server.com/api/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            licenseKey, 
            machineId: this.machineId 
        })
    });
    
    return await response.json();
}
```

## Support

For issues or questions about the license system:
1. Check this documentation
2. Review `electron/LicenseManager.js` code
3. Test with `tools/license-generator.js`
4. Contact: your-support@email.com
