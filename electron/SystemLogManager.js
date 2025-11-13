// SystemLogManager.js

import Store from 'electron-store';

// Initialize a separate Electron Store instance for system logs
const systemLogStore = new Store({ 
    name: 'system-logs',
    projectName: 'mqtt-view',
        defaults: {
                logs: [] // Array to store system log objects
        },
        // Keep logs clean
        maxLogs: 1000 
});

// Also open the main application store to read runtime settings (logLevel)
const appStore = new Store({ name: 'mqtt-data', projectName: 'mqtt-view' });

// Severity mapping for levels to numeric values for comparison
const SEVERITY = {
    debug: 10,
    info: 20,
    success: 20, // treat success as info-level for logs
    warning: 30,
    error: 40,
    'script-error': 40
};

const getConfiguredLogLevelSeverity = () => {
    try {
        const configured = appStore.get('settings.app.logLevel', 'info');
        return SEVERITY[configured] ?? SEVERITY.info;
        } catch {
            // Fallback to info if anything goes wrong
            return SEVERITY.info;
        }
};

/**
 * Adds a new system log entry, persists it, and broadcasts it to the renderer.
 * @param {Electron.WebContents} webContents - The webContents object of the main window for sending IPC messages.
 * @param {string} profileName - The name of the connection profile (or 'System' if general).
 * @param {string} message - The main log message.
 * @param {string} details - Optional detailed information (e.g., error stack, broker URL).
 */
const addSystemLog = (webContents, profileName, level, message, details = '') => {
    // Enforce configured log-level: skip logs below the configured severity
    const configuredSeverity = getConfiguredLogLevelSeverity();
    const incomingSeverity = SEVERITY[level] ?? SEVERITY.info;
    if (incomingSeverity < configuredSeverity) {
        // Skip logging this entry due to log-level filter
        return;
    }

    const newLog = {
        id: Date.now() + Math.random(), // Simple unique ID
        profileName: profileName || 'System',
        level,
        message,
        details,
        timestamp: Date.now(),
    };

    let logs = systemLogStore.get('logs', []);
    
    // Prepend new log (for displaying newest first in the Log tab)
    logs.unshift(newLog); 

    // Limit log size (e.g., 1000 entries)
    if (logs.length > systemLogStore.get('maxLogs', 1000)) {
        logs = logs.slice(0, systemLogStore.get('maxLogs', 1000));
    }

    systemLogStore.set('logs', logs);

    // Notify the renderer process with the new log (used by onNewSystemLog)
    if (webContents && !webContents.isDestroyed()) {
        webContents.send('system-new-log', newLog);
    }
};

const getSystemLogs = () => {
    return systemLogStore.get('logs', []);
};

const clearAllSystemLogs = () => {
    systemLogStore.set('logs', []);
};

export {
    addSystemLog,
    getSystemLogs,
    clearAllSystemLogs,
};
