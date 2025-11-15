# License Server Setup Guide

## Overview
The license server tracks all license activations centrally, enforcing the `maxInstances` limit across all machines.

## Quick Start

### 1. Install Dependencies
```bash
cd tools
npm install express
```

### 2. Start License Server
```bash
node license-server.js
```

Server runs on `http://localhost:3001` by default.

### 3. Configure App
Set the license server URL in production:

**Windows:**
```cmd
set LICENSE_SERVER_URL=https://your-domain.com
```

**Linux/Mac:**
```bash
export LICENSE_SERVER_URL=https://your-domain.com
```

## API Endpoints

### POST /api/license/activate
Activate a license on a machine.

**Request:**
```json
{
  "licenseKey": "base64payload.signature",
  "machineId": "abc123...",
  "email": "customer@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "message": "License activated successfully"
}
```

### POST /api/license/validate
Check if license is valid for a machine.

**Request:**
```json
{
  "licenseKey": "base64payload.signature",
  "machineId": "abc123..."
}
```

**Response:**
```json
{
  "valid": true,
  "message": "License valid",
  "data": { "email": "...", "expiryDate": "...", "maxInstances": 3 }
}
```

### POST /api/license/deactivate
Deactivate license on a machine.

**Request:**
```json
{
  "licenseKey": "base64payload.signature",
  "machineId": "abc123..."
}
```

**Response:**
```json
{
  "success": true,
  "message": "License deactivated successfully"
}
```

### GET /api/admin/activations
View all activations (admin only).

**Response:**
```json
{
  "total": 5,
  "activations": [
    {
      "email": "customer@example.com",
      "machineId": "abc123...",
      "activatedAt": "2025-01-15T10:30:00Z"
    }
  ]
}
```

## Database

Activations are stored in `license-db.json`:

```json
{
  "licenses": {},
  "activations": [
    {
      "licenseKey": "...",
      "machineId": "...",
      "email": "...",
      "activatedAt": "..."
    }
  ]
}
```

## Production Deployment

### Option 1: Deploy to Cloud (Recommended)

**Heroku:**
```bash
heroku create your-license-server
git push heroku main
heroku config:set SECRET_KEY=your-secret-key
```

**AWS/Azure/GCP:**
Deploy as a Node.js app with persistent storage.

### Option 2: Self-Host

Run on your own server with PM2:
```bash
npm install -g pm2
pm2 start license-server.js
pm2 save
pm2 startup
```

### Security Recommendations

1. **Use HTTPS** in production
2. **Add authentication** for admin endpoints
3. **Rate limiting** to prevent abuse
4. **Backup** `license-db.json` regularly
5. **Change SECRET_KEY** to match your app

## Offline Mode

If the license server is unreachable, the app falls back to local validation (less secure but allows offline usage).

To disable online validation entirely, set in `LicenseManager.js`:
```javascript
this.useOnlineValidation = false;
```

## Testing

Generate a test license:
```bash
node license-generator.js test@example.com 2025-12-31 3
```

Try activating on multiple machines - the 4th activation will be rejected!
