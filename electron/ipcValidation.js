// ipcValidation.js - Input validation for IPC handlers
// Security: Validates and sanitizes IPC inputs to prevent injection attacks

/**
 * Validates profile name
 */
export function validateProfileName(profileName) {
    if (!profileName || typeof profileName !== 'string') {
        throw new Error('Invalid profile name');
    }
    if (profileName.length > 100) {
        throw new Error('Profile name too long');
    }
    // Allow alphanumeric, spaces, hyphens, underscores
    if (!/^[a-zA-Z0-9\s\-_]+$/.test(profileName)) {
        throw new Error('Profile name contains invalid characters');
    }
    return profileName.trim();
}

/**
 * Validates MQTT topic
 */
export function validateTopic(topic) {
    if (!topic || typeof topic !== 'string') {
        throw new Error('Invalid topic');
    }
    if (topic.length > 500) {
        throw new Error('Topic too long');
    }
    // MQTT topic validation
    if (/[\x00-\x1F\x7F]/.test(topic)) {
        throw new Error('Topic contains control characters');
    }
    return topic.trim();
}

/**
 * Validates QoS level
 */
export function validateQoS(qos) {
    const qosNum = parseInt(qos, 10);
    if (isNaN(qosNum) || qosNum < 0 || qosNum > 2) {
        throw new Error('Invalid QoS level (must be 0, 1, or 2)');
    }
    return qosNum;
}

/**
 * Validates connection ID
 */
export function validateConnectionId(id) {
    if (!id || typeof id !== 'string') {
        throw new Error('Invalid connection ID');
    }
    if (id.length > 100) {
        throw new Error('Connection ID too long');
    }
    return id.trim();
}

/**
 * Validates file path (prevents path traversal)
 */
export function validateFilePath(filePath) {
    if (!filePath || typeof filePath !== 'string') {
        throw new Error('Invalid file path');
    }
    
    // Prevent path traversal
    const normalized = filePath.replace(/\\/g, '/');
    if (normalized.includes('../') || normalized.includes('..\\')) {
        throw new Error('Path traversal detected');
    }
    
    return filePath;
}

/**
 * Validates script name
 */
export function validateScriptName(name) {
    if (!name || typeof name !== 'string') {
        throw new Error('Invalid script name');
    }
    if (name.length > 100) {
        throw new Error('Script name too long');
    }
    if (!/^[a-zA-Z0-9\s\-_]+$/.test(name)) {
        throw new Error('Script name contains invalid characters');
    }
    return name.trim();
}

/**
 * Validates plugin ID
 */
export function validatePluginId(id) {
    if (!id || typeof id !== 'string') {
        throw new Error('Invalid plugin ID');
    }
    if (id.length > 100) {
        throw new Error('Plugin ID too long');
    }
    if (!/^[a-zA-Z0-9\-_]+$/.test(id)) {
        throw new Error('Plugin ID contains invalid characters');
    }
    return id.trim();
}

/**
 * Sanitizes object to prevent prototype pollution
 */
export function sanitizeObject(obj) {
    if (!obj || typeof obj !== 'object') {
        return obj;
    }
    
    const sanitized = {};
    for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            // Prevent prototype pollution
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
                continue;
            }
            sanitized[key] = obj[key];
        }
    }
    return sanitized;
}
