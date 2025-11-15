// License Server - Centralized activation tracking
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const app = express();
app.use(express.json());

const SECRET_KEY = 'YOUR_SECRET_KEY_CHANGE_THIS_IN_PRODUCTION'; // Must match app's key
const DB_FILE = path.join(process.cwd(), 'license-db.json');

// Initialize database
let db = { licenses: {}, activations: [] };
if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function saveDB() {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function validateLicenseSignature(licenseKey) {
    const [payloadBase64, signature] = licenseKey.split('.');
    if (!payloadBase64 || !signature) return null;
    
    const expectedSignature = crypto.createHmac('sha256', SECRET_KEY).update(payloadBase64).digest('hex');
    if (signature !== expectedSignature) return null;
    
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf8'));
    return payload;
}

// Activate license
app.post('/api/license/activate', (req, res) => {
    const { licenseKey, machineId, email } = req.body;
    
    if (!licenseKey || !machineId) {
        return res.status(400).json({ success: false, message: 'Missing required fields' });
    }
    
    const payload = validateLicenseSignature(licenseKey);
    if (!payload) {
        return res.status(400).json({ success: false, message: 'Invalid license signature' });
    }
    
    // Check expiry
    if (payload.expiryDate && new Date(payload.expiryDate) < new Date()) {
        return res.status(400).json({ success: false, message: 'License expired' });
    }
    
    // Check if already activated on this machine
    const existing = db.activations.find(a => a.licenseKey === licenseKey && a.machineId === machineId);
    if (existing) {
        return res.json({ success: true, message: 'License already activated on this machine' });
    }
    
    // Check activation limit
    const activationsForLicense = db.activations.filter(a => a.licenseKey === licenseKey);
    if (activationsForLicense.length >= payload.maxInstances) {
        return res.status(403).json({ 
            success: false, 
            message: `License activation limit reached (${payload.maxInstances} machine(s))`,
            activations: activationsForLicense.map(a => ({ machineId: a.machineId.substring(0, 8) + '...', activatedAt: a.activatedAt }))
        });
    }
    
    // Activate
    db.activations.push({
        licenseKey,
        machineId,
        email: payload.email,
        activatedAt: new Date().toISOString()
    });
    saveDB();
    
    res.json({ success: true, message: 'License activated successfully' });
});

// Validate license
app.post('/api/license/validate', (req, res) => {
    const { licenseKey, machineId } = req.body;
    
    if (!licenseKey || !machineId) {
        return res.status(400).json({ valid: false, message: 'Missing required fields' });
    }
    
    const payload = validateLicenseSignature(licenseKey);
    if (!payload) {
        return res.status(400).json({ valid: false, message: 'Invalid license signature' });
    }
    
    // Check expiry
    if (payload.expiryDate && new Date(payload.expiryDate) < new Date()) {
        return res.json({ valid: false, message: 'License expired' });
    }
    
    // Check if activated on this machine
    const activation = db.activations.find(a => a.licenseKey === licenseKey && a.machineId === machineId);
    if (!activation) {
        return res.json({ valid: false, message: 'License not activated on this machine' });
    }
    
    res.json({ valid: true, message: 'License valid', data: payload });
});

// Deactivate license
app.post('/api/license/deactivate', (req, res) => {
    const { licenseKey, machineId } = req.body;
    
    if (!licenseKey || !machineId) {
        return res.status(400).json({ success: false, message: 'Missing required fields' });
    }
    
    const initialLength = db.activations.length;
    db.activations = db.activations.filter(a => !(a.licenseKey === licenseKey && a.machineId === machineId));
    
    if (db.activations.length < initialLength) {
        saveDB();
        res.json({ success: true, message: 'License deactivated successfully' });
    } else {
        res.status(404).json({ success: false, message: 'Activation not found' });
    }
});

// Admin: List all activations
app.get('/api/admin/activations', (req, res) => {
    res.json({ 
        total: db.activations.length,
        activations: db.activations.map(a => ({
            email: a.email,
            machineId: a.machineId.substring(0, 8) + '...',
            activatedAt: a.activatedAt
        }))
    });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`License Server running on port ${PORT}`);
    console.log(`Database: ${DB_FILE}`);
});
