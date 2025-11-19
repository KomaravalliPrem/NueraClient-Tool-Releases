// LicenseManager.js - Secure License Validation System
import crypto from 'crypto';
import pkg from 'node-machine-id';
const { machineIdSync } = pkg;
import Store from 'electron-store';

// Secure license secret management
let LICENSE_SECRET = process.env.LICENSE_SECRET || 'default-fallback-secret';
const LICENSE_SERVER_URL = process.env.LICENSE_SERVER_URL || 'https://license-server-c29m.onrender.com';
const store = new Store({ name: 'license-data', encryptionKey: 'your-encryption-key' });

class LicenseManager {
    constructor() {
        this.machineId = machineIdSync();
        this.timeOffset = 0; // Offset between local and network time
        this.useOnlineValidation = true; // Set to false for offline-only mode
    }

    /**
     * Get current time (network time if available, fallback to local)
     * @returns {Date}
     */
    async getCurrentTime() {
        try {
            // Try to get network time from worldtimeapi.org
            const response = await fetch('https://worldtimeapi.org/api/timezone/Etc/UTC', {
                timeout: 5000
            });
            const data = await response.json();
            return new Date(data.datetime);
        } catch (error) {
            console.warn('[License] Failed to fetch network time, using local time:', error.message);
            return new Date(); // Fallback to local time
        }
    }

    /**
     * Generate a license key (Run this on your server/admin tool)
     * @param {Object} licenseData - { email, expiryDate, maxInstances }
     * @returns {string} - License key
     */
    generateLicense(licenseData) {
        const payload = {
            email: licenseData.email,
            expiryDate: licenseData.expiryDate, // ISO date string
            maxInstances: licenseData.maxInstances || 1,
            createdAt: new Date().toISOString()
        };

        const payloadStr = JSON.stringify(payload);
        const payloadBase64 = Buffer.from(payloadStr).toString('base64');
        const signature = crypto
            .createHmac('sha256', LICENSE_SECRET)
            .update(payloadBase64)
            .digest('hex');

        return `${payloadBase64}.${signature}`;
    }

    /**
     * Validate license key
     * @param {string} licenseKey
     * @returns {Promise<Object>} - { valid, message, data }
     */
    async validateLicense(licenseKey) {
        try {
            if (!licenseKey || typeof licenseKey !== 'string') {
                return { valid: false, message: 'Invalid license format' };
            }

            const [payloadBase64, signature] = licenseKey.split('.');
            if (!payloadBase64 || !signature) {
                return { valid: false, message: 'Malformed license key' };
            }

            // Verify signature - must match server algorithm
            const expectedSignature = crypto
                .createHmac('sha256', LICENSE_SECRET)
                .update(payloadBase64)
                .digest('hex');
            
            const payloadStr = Buffer.from(payloadBase64, 'base64').toString('utf8');

            if (signature !== expectedSignature) {
                return { valid: false, message: 'License signature invalid (tampered)' };
            }

            const payload = JSON.parse(payloadStr);

            // Check expiry using network time
            if (payload.expiryDate) {
                const expiryDate = new Date(payload.expiryDate);
                const currentTime = await this.getCurrentTime();
                if (expiryDate < currentTime) {
                    return { valid: false, message: 'License expired', data: payload };
                }
            }

            return { valid: true, message: 'License valid', data: payload };
        } catch (error) {
            return { valid: false, message: 'License validation error: ' + error.message };
        }
    }

    /**
     * Activate license on this machine (online validation)
     * @param {string} licenseKey
     * @returns {Promise<Object>} - { success, message }
     */
    async activateLicense(licenseKey) {
        // First validate signature locally
        const validation = await this.validateLicense(licenseKey);
        if (!validation.valid) {
            return { success: false, message: validation.message };
        }

        if (this.useOnlineValidation) {
            try {
                // Contact license server for activation
                const response = await fetch(`${LICENSE_SERVER_URL}/api/license/activate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        licenseKey,
                        machineId: this.machineId,
                        email: validation.data.email
                    }),
                    timeout: 10000
                });

                const result = await response.json();
                
                if (result.success) {
                    // Store license locally after server confirms
                    store.set('currentLicense', {
                        key: licenseKey,
                        data: validation.data,
                        machineId: this.machineId
                    });
                }
                
                return result;
            } catch (error) {
                console.error('[License] Server activation failed:', error.message);
                return { 
                    success: false, 
                    message: 'Cannot reach license server. Please check your internet connection.' 
                };
            }
        } else {
            // Fallback to local activation (offline mode)
            store.set('currentLicense', {
                key: licenseKey,
                data: validation.data,
                machineId: this.machineId
            });
            return { success: true, message: 'License activated (offline mode)' };
        }
    }

    /**
     * Check if current machine has valid license (online validation)
     * @returns {Promise<Object>} - { licensed, message, data }
     */
    async checkLicense() {
        const currentLicense = store.get('currentLicense');
        
        if (!currentLicense) {
            return { licensed: false, message: 'No license found' };
        }

        // Verify machine ID
        if (currentLicense.machineId !== this.machineId) {
            return { 
                licensed: false, 
                message: 'License not valid for this machine' 
            };
        }

        if (this.useOnlineValidation) {
            try {
                // Validate with server
                const response = await fetch(`${LICENSE_SERVER_URL}/api/license/validate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        licenseKey: currentLicense.key,
                        machineId: this.machineId
                    }),
                    timeout: 10000
                });

                const result = await response.json();
                
                if (!result.valid) {
                    return { licensed: false, message: result.message, data: currentLicense.data };
                }
                
                return { licensed: true, message: 'License valid', data: result.data };
            } catch (error) {
                console.warn('[License] Server validation failed, using local validation:', error.message);
                // Fallback to local validation if server unreachable
            }
        }

        // Local validation (offline mode or fallback)
        const validation = await this.validateLicense(currentLicense.key);
        
        if (!validation.valid) {
            return { 
                licensed: false, 
                message: validation.message,
                data: currentLicense.data 
            };
        }

        return { 
            licensed: true, 
            message: 'License valid',
            data: validation.data 
        };
    }

    /**
     * Deactivate license on this machine (online)
     * @returns {Promise<Object>} - { success, message }
     */
    async deactivateLicense() {
        const currentLicense = store.get('currentLicense');
        
        if (!currentLicense) {
            return { success: false, message: 'No active license found' };
        }

        if (this.useOnlineValidation) {
            try {
                // Deactivate on server
                const response = await fetch(`${LICENSE_SERVER_URL}/api/license/deactivate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        licenseKey: currentLicense.key,
                        machineId: this.machineId
                    }),
                    timeout: 10000
                });

                const result = await response.json();
                
                if (result.success) {
                    store.delete('currentLicense');
                }
                
                return result;
            } catch (error) {
                console.error('[License] Server deactivation failed:', error.message);
                return { 
                    success: false, 
                    message: 'Cannot reach license server. Please check your internet connection.' 
                };
            }
        } else {
            // Offline deactivation
            store.delete('currentLicense');
            return { success: true, message: 'License deactivated (offline mode)' };
        }
    }

    /**
     * Get license info
     * @returns {Object|null}
     */
    async getLicenseInfo() {
        const currentLicense = store.get('currentLicense');
        if (!currentLicense) return null;

        const validation = await this.validateLicense(currentLicense.key);
        
        const daysRemaining = await this.getDaysRemaining(currentLicense.data.expiryDate);
        
        return {
            email: currentLicense.data.email || '',
            expiryDate: currentLicense.data.expiryDate || null,
            daysRemaining: daysRemaining,
            valid: validation.valid,
            machineId: this.machineId.substring(0, 8) + '...' // Partial for display
        };
    }

    /**
     * Get days remaining until expiry
     * @param {string} expiryDate
     * @returns {number}
     */
    async getDaysRemaining(expiryDate) {
        if (!expiryDate) return Infinity;
        const expiry = new Date(expiryDate);
        const now = await this.getCurrentTime();
        const diff = expiry - now;
        return Math.ceil(diff / (1000 * 60 * 60 * 24));
    }

    /**
     * Get machine ID for license generation
     * @returns {string}
     */
    getMachineId() {
        return this.machineId;
    }
}

export default LicenseManager;
