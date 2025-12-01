// main.js - Main process file for the Electron application
import { app, BrowserWindow, ipcMain, dialog, shell, Menu } from 'electron';
import path from 'path';
import os from 'os';
import Store from 'electron-store';
import MQTTService from './MQTT_files/MQTT_Service.js';
import SerialService from './Serial_files/Serial_Service.js';
import AIService from './AI_files/AIService.js';
import PluginManager from './PluginManager.js';
import fs from 'fs/promises';
import { fileURLToPath } from 'url'; // Corrected syntax
import { dirname } from 'path'; // Explicitly import dirname
import { addSystemLog, getSystemLogs, clearAllSystemLogs } from './SystemLogManager.js';
import { createSaveUserSettingsHandler } from './saveHandler.js';
import { runMigrations, getMigrationStatus, validateStoreIntegrity } from './StoreMigrations.js';
import LicenseManager from './LicenseManager.js';

// ⭐ FIXED: electron-updater is a CommonJS module, use dynamic import
let autoUpdater = null;
let autoUpdaterReady = false;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const isDev = !app.isPackaged;
const DEBUG_AUTO_UPDATER = process.env.DEBUG_AUTO_UPDATER === 'true';
const ENABLE_DEVTOOLS = process.env.ENABLE_DEVTOOLS === 'true';
const LOG_LEVEL = process.env.LOG_LEVEL || (isDev ? 'debug' : 'error');
let devToolsEnabled = isDev && ENABLE_DEVTOOLS;

// ⭐ FIXED: Load auto-updater properly
let autoUpdaterLoadPromise = null;

async function loadAutoUpdater() {
    try {
        const updaterModule = await import('electron-updater');
        console.log('[AutoUpdater] Module imported. Keys:', Object.keys(updaterModule));
        
        // Handle both default export and named export
        const updater = updaterModule.autoUpdater || updaterModule.default?.autoUpdater;
        
        if (!updater) {
            console.warn('[AutoUpdater] autoUpdater not found in module. Available exports:', Object.keys(updaterModule));
            autoUpdater = null;
            autoUpdaterReady = false;
            return;
        }
        
        autoUpdater = updater;
        autoUpdater.logger = console;
        autoUpdaterReady = true;
        console.log('[AutoUpdater] Ready for updates');
    } catch (error) {
        console.warn('[AutoUpdater] Failed to load:', error.message);
        autoUpdater = null;
        autoUpdaterReady = false;
    }
}

// Start loading immediately
autoUpdaterLoadPromise = loadAutoUpdater();

// Using public GitHub releases — no GH token needed for updater to check public releases

// Public releases will be used for auto-update checks; helper GitHub API calls removed.
let mainWindow;
let scriptSandboxWindow; // Dedicated hidden window for script execution
let mqttService;
let serialService; // Renamed from serialPortService to align with user's provided main.js
let aiService; // AI service instance - now module-level so it's accessible in IPC handlers
let pluginManager; // Plugin manager instance
let systemLogger;
let licenseManager; // License manager instance
let productionLogger; // Production logger instance
let secureScriptRunner; // Secure script runner instance

// Initialize Electron Store
const store = new Store({
    name: 'mqtt-data', // Aligned name
    defaults: {
        mqttConnections: [],
        mqttSubscriptions: [],
        mqttMessages: {}, // Raw MQTT messages for Log tab
        mqttScripts: [], // User-defined processing scripts
        mqttAnalyticsData: {}, // Processed data for Analytics tab (real-time updates)
        publishTemplates: [], // Aligned name
        serialPortConfig: {},
        userSettings: {
            nickname: 'MQTT Developer',
            theme: 'System',
            language: 'English',
            enableNotifications: true,
            autoResubscribe: true,
            autoCheckForUpdates: true,
            devToolsEnabled: false, // ⭐ NEW: Store DevTools preference
        },
        settings: {
            mqtt: {
                autoReconnect: true,
                saveCredentials: true,
                confirmDisconnect: true,
                defaultTimeout: 30,
                keepAlive: 60,
                maxReconnectAttempts: 5,
                reconnectInterval: 4
            },
            app: {
                showNotifications: true,
                jsonHighlighting: true,
                logLevel: 'info' // info, warning, error, debug
            },
            ai: {
                enabled: false,
                apiKey: '',
                model: 'gemini-2.5-flash' // Using user's default model
            }
        },
        lastPublishedMessage: {
            profileName: '',
            topic: '',
            payload: '',
            qos: 0,
            retain: false,
            format: 'Plain Text',
            numMessages: 1,
            delay: 0
        },
        dashboardSortOrder: 'created-desc', // Default to newest first
        mqttAnalyticsPlots: [], // Keep this for Analytics tab persistence,
        lastScriptData: {
            script: '',
            input: '',
            inputFormat: 'JSON'
        },
        aiConversationHistory: [],
    }
});

const MAX_MESSAGES_PER_TOPIC = 200; // Max raw messages for log tab
const MAX_MESSAGE_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours retention by default
const MAX_ANALYTICS_DATA_POINTS = 500; // Max processed data points for analytics tab

function createWindow() {
    // Suppress DevTools protocol errors
    process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = true;

    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        icon: path.join(__dirname, '..', 'src', 'assets', 'electron_icon.ico'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            devTools: isDev || ENABLE_DEVTOOLS,
            webSecurity: true,
            // Suppress Autofill warnings by configuring Chrome settings
            additionalArguments: ['--disable-autofill-keyboard-accessory-view']
        },
    });

    if (isDev) {
        mainWindow.loadURL('http://localhost:5173');
        if (ENABLE_DEVTOOLS) {
            mainWindow.webContents.openDevTools();
        }
    } else {
        mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
    }

    // Re-establish serial port and MQTT connection on app start if they were open
    // This logic is now handled by the SerialService and MQTTService themselves
    // and their interaction with the persisted store.
}

/**
 * Creates the application menu with File and Help menus
 */
const createMenu = () => {
    const template = [
        {
            label: 'File',
            submenu: [
                { role: 'quit', label: 'Exit' }
            ]
        },
        {
            label: 'Edit',
            submenu: [
                { role: 'undo' },
                { role: 'redo' },
                { type: 'separator' },
                { role: 'cut' },
                { role: 'copy' },
                { role: 'paste' }
            ]
        },
        {
            label: 'View',
            submenu: [
                { role: 'reload' },
                { role: 'forceReload' },
                { type: 'separator' },
                // ⭐ NEW: Toggle DevTools menu item
                {
                    label: 'Toggle Developer Tools',
                    accelerator: 'Ctrl+Shift+I',
                    click: () => {
                        if (mainWindow) {
                            if (mainWindow.webContents.isDevToolsOpened()) {
                                mainWindow.webContents.closeDevTools();
                                devToolsEnabled = false;
                            } else {
                                mainWindow.webContents.openDevTools();
                                devToolsEnabled = true;
                            }
                            console.log('[Menu] DevTools toggled. Enabled:', devToolsEnabled);
                        }
                    }
                }
            ]
        },
        {
            label: 'Help',
            submenu: [
                {
                    label: 'Check for Updates',
                    click: async () => {
                        console.log('[Menu] Check for Updates clicked');
                        
                        // Ensure auto-updater is loaded
                        if (autoUpdaterLoadPromise) {
                            await autoUpdaterLoadPromise;
                        }
                        
                        if (isDev && !DEBUG_AUTO_UPDATER) {
                            console.log('[Menu] Auto-update disabled in dev mode');
                            dialog.showMessageBox(mainWindow, {
                                type: 'info',
                                title: 'Dev Mode',
                                message: 'Auto-update is disabled in development mode'
                            });
                            return;
                        }

                        if (!autoUpdater || !autoUpdaterReady) {
                            console.error('[Menu] Auto-updater not ready:', { ready: autoUpdaterReady, exists: !!autoUpdater });
                            dialog.showErrorBox('Update Error', 'Auto-updater failed to initialize. Please restart the application.');
                            return;
                        }

                        try {
                            console.log('[Menu] Calling autoUpdater.checkForUpdates()');
                            await autoUpdater.checkForUpdates();
                        } catch (error) {
                            console.error('[Menu] Error checking for updates:', error);
                            dialog.showErrorBox('Update Error', 'Failed to check for updates: ' + error.message);
                        }
                    }
                },
                { type: 'separator' },
                {
                    label: 'Learn More',
                    click: () => shell.openExternal('https://main.d14m0psm74yhwh.amplifyapp.com/')
                },
                {
                    label: 'Documentation',
                    click: () => shell.openExternal('https://docs.nueramq.com')
                },
                {
                    label: 'Community Discussions',
                    click: () => shell.openExternal('https://github.com/nueramq/discussions')
                },
                {
                    label: 'Search Issues',
                    click: () => shell.openExternal('https://github.com/nueramq/issues')
                }
            ]
        }
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
};

/**
 * Creates and returns a hidden sandboxed BrowserWindow for script execution.
 * This ensures user-provided scripts run in an isolated environment.
 * @returns {BrowserWindow} The created sandboxed window.
 */
const createScriptSandboxWindow = () => {
    const sandboxWindow = new BrowserWindow({
        show: false, // Always hidden
        webPreferences: {
            preload: path.join(__dirname, 'script-sandbox-preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true, // Enable sandbox mode
            webSecurity: true, // Enforce web security
            allowRunningInsecureContent: false,
            enableRemoteModule: false,
            devTools: isDev // Enable dev tools for sandbox in dev mode
        }
    });
    sandboxWindow.loadFile(path.join(__dirname, 'script-sandbox.html'));

    if (isDev) {
        sandboxWindow.webContents.openDevTools({ mode: 'detach' });
        sandboxWindow.webContents.on('did-finish-load', () => {
            console.log('Script Sandbox Window loaded and DevTools opened (detached).');
        });
    }

    sandboxWindow.on('closed', () => {
        scriptSandboxWindow = null;
        console.log('Script Sandbox Window closed.');
    });

    return sandboxWindow;
};

/**
 * Executes a given script content with a payload in the sandboxed environment.
 * @param {string} scriptContent - The JavaScript code to execute.
 * @param {any} payload - The data to pass to the script's `handlePayload` function.
 * @param {string} msgType - 'received' or 'publish'.
 * @param {number} index - Index of the message.
 * @returns {Promise<any>} A promise that resolves with the script's result or rejects with an error.
 */
const executeScriptInSandbox = async (scriptContent, payload, msgType, index) => {
    return new Promise((resolve, reject) => {
        const timeout = 5000; // 5-second timeout
        let timeoutId = null;

        if (!scriptSandboxWindow || scriptSandboxWindow.isDestroyed()) {
            return reject(new Error('Script sandbox window not available'));
        }

        console.log('Executing script in sandbox window', { msgType, index });

        const cleanup = () => {
            if (timeoutId) clearTimeout(timeoutId);
            ipcMain.removeListener('sandbox-script-result', resultHandler);
            ipcMain.removeListener('sandbox-script-error', errorHandler);
        };

        const resultHandler = (event, result) => {
            cleanup();
            resolve(result);
        };

        const errorHandler = (event, errorMsg) => {
            cleanup();
            reject(new Error(errorMsg));
        };

        timeoutId = setTimeout(() => {
            cleanup();
            reject(new Error(`Script execution timed out after ${timeout / 1000}s`));
        }, timeout);

        ipcMain.once('sandbox-script-result', resultHandler);
        ipcMain.once('sandbox-script-error', errorHandler);

        scriptSandboxWindow.webContents.send('execute-script', {
            scriptContent,
            payload,
            msgType,
            index,
        });
    });
};


const handleIncomingMqttMessage = async (messageData) => {
    console.log(`main.js: handleIncomingMqttMessage received message for topic: ${messageData.topic}, format: ${messageData.format}`);

    const profileTopicKey = `${messageData.profileName}_${messageData.topic}`;
    let messagesMap = store.get('mqttMessages', {});
    let analyticsDataMap = store.get('mqttAnalyticsData', {}); // Get analytics data map

    // --- Store Raw Message for Log Tab ---
    if (!messagesMap[profileTopicKey]) {
        messagesMap[profileTopicKey] = [];
    }
    messagesMap[profileTopicKey].push(messageData);
    // Prune messages older than retention window
    try {
        const now = Date.now();
        messagesMap[profileTopicKey] = messagesMap[profileTopicKey].filter(m => {
            try {
                const ts = new Date(m.timestamp).getTime();
                return (now - ts) <= MAX_MESSAGE_AGE_MS;
            } catch (e) {
                return true;
            }
        });
    } catch (e) {
        console.warn('Failed to prune old messages:', e);
    }
    // Enforce max messages per topic
    if (messagesMap[profileTopicKey].length > MAX_MESSAGES_PER_TOPIC) {
        messagesMap[profileTopicKey] = messagesMap[profileTopicKey].slice(-MAX_MESSAGES_PER_TOPIC);
    }
    store.set('mqttMessages', messagesMap);
    console.log(`main.js: Raw message for ${profileTopicKey} saved. Total for this key: ${messagesMap[profileTopicKey].length}`);
    
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('mqtt-new-message', {
            key: profileTopicKey,
            message: messageData
        });
    }

    // --- Process Message for Analytics Tab (if a script is configured) ---
    // For real-time updates, we apply the first matching script found.
    const analyticsScripts = store.get('mqttScripts', []);
    const scriptConfig = analyticsScripts.find(script =>
        script.profileName === messageData.profileName && script.topic === messageData.topic
    );

    if (scriptConfig && scriptConfig.scriptContent) {
        console.log(`main.js: Found analytics script "${scriptConfig.name}" for ${profileTopicKey}. Executing in sandbox.`);
        try {
            const processedResult = await executeScriptInSandbox(
                scriptConfig.scriptContent,
                messageData.payload, // Pass the raw payload to the script
                'received',
                0 // Index can be 0 for single message processing
            );

            const analyticsKey = `${messageData.profileName}_${messageData.topic}`;
            if (!analyticsDataMap[analyticsKey]) {
                analyticsDataMap[analyticsKey] = [];
            }
            
            const newAnalyticsDataPoint = {
                timestamp: Date.now(), // Use current timestamp for processed data
                data: processedResult // Store the processed data
            };

            analyticsDataMap[analyticsKey].push(newAnalyticsDataPoint);

            // Limit the number of data points for analytics
            if (analyticsDataMap[analyticsKey].length > MAX_ANALYTICS_DATA_POINTS) {
                analyticsDataMap[analyticsKey] = analyticsDataMap[analyticsKey].slice(-MAX_ANALYTICS_DATA_POINTS);
            }

            store.set('mqttAnalyticsData', analyticsDataMap);
            console.log(`main.js: Processed analytics data for ${analyticsKey} saved. Current count: ${analyticsDataMap[analyticsKey].length}`);

            // Notify Analytics tab of new data point
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('mqtt-new-analytics-data-point', {
                    key: analyticsKey,
                    dataPoint: newAnalyticsDataPoint // Send only the new point
                });
            }

        } catch (error) {
            console.error(`main.js: Error processing analytics script for ${profileTopicKey}:`, error);
            // Use the new system log
            addSystemLog(mainWindow.webContents, messageData.profileName, 'script-error', 
                `Analytics script failed for ${messageData.topic}`, error.message);
        }
    } else {
        console.log(`main.js: No analytics script found for ${profileTopicKey}. Skipping processing.`);
    }
};


app.whenReady().then(async () => {
    // Initialize License Manager
    licenseManager = new LicenseManager();
    const licenseStatus = licenseManager.checkLicense();
    
    if (!licenseStatus.licensed) {
        console.warn('[License] No valid license found:', licenseStatus.message);
    } else {
        console.log('[License] Valid license found for:', licenseStatus.data.email);
    }
    
    // ⭐ FIXED: Auto-updater is already loaded at module level
    console.log('[AutoUpdater] Setup Status - isDev:', isDev, ', DEBUG:', DEBUG_AUTO_UPDATER, ', Ready:', autoUpdaterReady);
    // Using public GitHub releases — no token loading from keytar or env required.
    
    // Initialize auto-updater events in production (or in debug mode)
    const shouldSetupUpdater = (!isDev || DEBUG_AUTO_UPDATER) && autoUpdater && autoUpdaterReady;

    if (shouldSetupUpdater) {
        try {
            console.log('[AutoUpdater] Setting up event listeners and checking for updates (public releases)');

            // Configure electron-updater to use the public releases repo
            try {
                autoUpdater.setFeedURL({
                    provider: 'github',
                    owner: 'KomaravalliPrem',
                    repo: 'NueraClient-Tool-Releases'
                });
                console.log('[AutoUpdater] Feed URL configured for NueraClient-Tool-Releases');
            } catch (err) {
                console.warn('[AutoUpdater] Failed to set feed URL:', err?.message || err);
            }

            // Check for updates on startup (respecting user setting)
            const userSettings = store.get('userSettings') || {};
            const autoCheckForUpdates = userSettings.autoCheckForUpdates !== false; // Default to true

            if (autoCheckForUpdates) {
                console.log('[AutoUpdater] Auto-check for updates is ENABLED');
                try {
                    console.log('[AutoUpdater] Calling checkForUpdates()...');
                    const result = await autoUpdater.checkForUpdates();
                    console.log('[AutoUpdater] Check result:', result);
                } catch (err) {
                    console.warn('[AutoUpdater] checkForUpdates failed:', err?.message || err);
                }
            } else {
                console.log('[AutoUpdater] Auto-check for updates is DISABLED by user');
            }

            autoUpdater.on('update-available', (info) => {
                console.log('[AutoUpdater] Update available:', info.version);
                console.log('[AutoUpdater] Update info:', JSON.stringify(info, null, 2));
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('update-available', info);
                }
            });

            autoUpdater.on('download-progress', (progressObj) => {
                console.log('[AutoUpdater] Download progress:', progressObj.percent.toFixed(2) + '%');
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('update-download-progress', progressObj);
                }
            });

            autoUpdater.on('update-downloaded', (info) => {
                console.log('[AutoUpdater] Update downloaded:', info.version);
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('update-downloaded', info);
                }
            });

            autoUpdater.on('error', (error) => {
                console.error('[AutoUpdater] Error:', error);
                console.error('[AutoUpdater] Error message:', error?.message);
                console.error('[AutoUpdater] Error stack:', error?.stack);
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('update-error', { message: error?.message || error });
                }
            });

            autoUpdater.on('checking-for-update', () => {
                console.log('[AutoUpdater] Checking for updates...');
            });

            autoUpdater.on('update-not-available', (info) => {
                console.log('[AutoUpdater] Update not available. Current version:', info?.version || 'unknown');
            });
        } catch (error) {
            console.error('[AutoUpdater] Failed to setup updater events:', error?.message || error);
        }
    } else {
        console.log('[AutoUpdater] Updater not configured (isDev:', isDev, ', DEBUG:', DEBUG_AUTO_UPDATER, ', Ready:', autoUpdaterReady, ')');
    }
    
    createWindow();
    createMenu(); // ⭐ NEW: Initialize application menu with File, Edit, View, and Help menus

    // Create the hidden script sandbox window
    scriptSandboxWindow = createScriptSandboxWindow();

    // IPC listener for results from the script sandbox window (for Script tab's Test button)
    ipcMain.on('script-sandbox-result', (event, result) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('script-execution-result', result);
            console.log('main.js: Forwarded script execution result from sandbox to main renderer.');
        }
    });

    // IPC listener for errors from the script sandbox window (for Script tab's Test button)
    ipcMain.on('script-sandbox-error', (event, errorMsg) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('script-execution-error', errorMsg);
            console.error('main.js: Forwarded script execution error from sandbox to main renderer:', errorMsg);
        }
    });

    // ⭐ NEW: IPC listeners for analytics script results/errors (from script-sandbox-preload.js)
    // These are handled by the Promise in executeScriptInSandbox, so no direct send to renderer here
    ipcMain.on('sandbox-script-result', () => {
        console.log('main.js: Received sandbox-script-result from sandbox.');
        // This listener is primarily for the Promise in executeScriptInSandbox to resolve
    });

    ipcMain.on('sandbox-script-error', (event, errorMsg) => {
        console.error('main.js: Received sandbox-script-error from sandbox:', errorMsg);
        // This listener is primarily for the Promise in executeScriptInSandbox to reject
    });

    // ⭐ NEW: Run data migrations on app startup
    try {
        console.log('[App Startup] Running store migrations...');
        runMigrations(store, (msg) => console.log('[Migrations]', msg));
        
        const migrationStatus = getMigrationStatus(store);
        console.log('[App Startup] Migration status:', migrationStatus);
        
        const integrity = validateStoreIntegrity(store);
        if (!integrity.isValid) {
            console.warn('[App Startup] Store integrity issues:', integrity.errors);
        } else {
            console.log('[App Startup] Store integrity check passed');
        }
    } catch (err) {
        console.error('[App Startup] Migration failed:', err);
        // Continue anyway, but log the error
    }

    // Initialize services and pass mainWindow.webContents for IPC communication
    // and pass mqttService to serialService for bridging.
    // ⭐ MODIFIED: Pass addSystemLog function to services
    systemLogger = (profileName, level, message, details) => {
        addSystemLog(mainWindow.webContents, profileName, level, message, details);
    };
    
    // Initialize production logger
    productionLogger = {
        debug: (message, data) => console.log('[DEBUG]', message, data || ''),
        info: (message, data) => console.log('[INFO]', message, data || ''),
        warn: (message, data) => console.warn('[WARN]', message, data || ''),
        error: (message, data) => console.error('[ERROR]', message, data || '')
    };
    
    // Note: executeScriptInSandbox now uses the existing scriptSandboxWindow

    mqttService = new MQTTService(mainWindow.webContents, handleIncomingMqttMessage, store, systemLogger);
    serialService = new SerialService(mainWindow.webContents, mqttService, store, systemLogger);

    // Instantiate AIService and wire IPC handlers for AI suggestions/chat
    try {
        aiService = new AIService(store, systemLogger, mainWindow.webContents);
    } catch (e) {
        console.error('Failed to initialize AIService:', e);
    }

    // Initialize PluginManager
    pluginManager = new PluginManager(store);
    await pluginManager.initialize();
    console.log('main.js: PluginManager initialized');

    // Create appContext for plugins with access to key app services
    const appContext = {
        store,
        mqtt: {
            // Wrapper to allow plugins to publish/subscribe via IPC
            publish: (profileName, topic, message) => {
                if (mqttService) {
                    return mqttService.publish(profileName, topic, message);
                }
                throw new Error('MQTT service not available');
            },
            subscribe: (profileName, topic, cb) => {
                if (mqttService) {
                    return mqttService.subscribe(profileName, topic, cb);
                }
                throw new Error('MQTT service not available');
            },
            getConnections: () => store.get('mqttConnections', []),
        },
        logger: systemLogger,
        ui: {
            // Allow plugins to send toast notifications to the renderer
            toast: (message, level = 'info') => {
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('plugin-toast', { message, level });
                }
            },
        },
        ipc: ipcMain, // Allow plugins to register IPC handlers if needed
    };

    // Load enabled plugins at startup
    try {
        await pluginManager.loadEnabledPlugins(appContext);
        console.log('main.js: Enabled plugins loaded');
    } catch (err) {
        console.error('main.js: Failed to load enabled plugins:', err);
    }

    // IPC: AI - Suggest Topic
    ipcMain.handle('ai:suggest-topic', async (event, profileName) => {
        if (!aiService) throw new Error('AI service not available');
        aiService.refreshConfig();
        return aiService.suggestTopic(profileName);
    });

    // IPC: AI - Suggest Payload
    ipcMain.handle('ai:suggest-payload', async (event, { topic, profileName, historicalDataSample }) => {
        if (!aiService) throw new Error('AI service not available');
        aiService.refreshConfig();
        return aiService.suggestPayload(topic, profileName, historicalDataSample || []);
    });

    // IPC: AI - Chat
    ipcMain.handle('ai:chat', async (event, conversationHistory) => {
        if (!aiService) throw new Error('AI service not available');
        aiService.refreshConfig();
        // Get user's language preference from settings and normalize to known keys
        const userSettings = store.get('userSettings', {});
        let userLanguage = userSettings.language || 'English';
        try {
            const lower = String(userLanguage).toLowerCase();
            const mapping = {
                'en': 'English', 'english': 'English',
                'hi': 'Hindi', 'hindi': 'Hindi', 'हिन्दी': 'Hindi',
                'zh': 'Chinese', 'chinese': 'Chinese', '中文': 'Chinese', '简体中文': 'Chinese'
            };
            if (mapping[lower]) userLanguage = mapping[lower];
            else {
                // try to match case-insensitive against store keys (if locales were saved as names)
                const candidate = Object.keys(store.store || {}).find(k => k.toLowerCase() === lower);
                if (candidate) userLanguage = candidate;
            }
        } catch (e) {
            userLanguage = 'English';
        }

        return aiService.getChatResponse(conversationHistory || [], userLanguage);
    });

    // ⭐ IMPORTANT: Ensure mqttService has the latest connections BEFORE any bridging attempts
    const initialConnections = store.get('mqttConnections');
    mqttService.setConnections(initialConnections);


    // IPC Handlers - Aligned with preload.js channel names

    // File Dialog API
    ipcMain.handle('open-file', async (event, options) => {
        const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, options);
        if (canceled) {
            return null;
        } else {
            return filePaths;
        }
    });

    ipcMain.handle('read-file', async (event, filePath) => {
        try {
            const content = await fs.readFile(filePath, { encoding: 'utf8' });
            return content;
        } catch (error) {
            console.error(`Failed to read file ${filePath}:`, error);
            throw new Error(`Failed to read file: ${error.message}`);
        }
    });

    ipcMain.handle('show-save-dialog', async (event, options) => {
        const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, options);
        if (canceled) {
            return { filePath: null };
        } else {
            return { filePath: filePath };
        }
    });

    ipcMain.handle('write-file', async (event, filePath, content) => {
        try {
            await fs.writeFile(filePath, content, { encoding: 'utf8' });
            return { success: true };
        } catch (error) {
            console.error(`Failed to write file ${filePath}:`, error);
            throw new Error(`Failed to write file: ${error.message}`);
        }
    });

    // Get app version
    ipcMain.handle('get-app-version', () => {
        return app.getVersion();
    });

    ipcMain.handle('get-platform-info', () => {
        return {
            platform: process.platform,
            arch: process.arch,
            osVersion: os.release(),
            osType: os.type()
        };
    });

    // Electron Store APIs for managing connection profiles
    ipcMain.handle('get-connections', () => {
        return store.get('mqttConnections');
    });

    ipcMain.on('save-connection', async (event, newConnection) => {
        const connections = store.get('mqttConnections');
        // Check for duplicate name (case-insensitive)
        if (connections.some(conn => conn.name && conn.name.toLowerCase() === newConnection.name.toLowerCase())) {
            console.warn(`Attempted to save duplicate connection name: ${newConnection.name}`);
            return; // Exit if duplicate name
        }
        // Ensure newConnection has an ID and createdAt timestamp if not already present (should be from frontend)
        if (!newConnection.id) {
            newConnection.id = crypto.randomUUID(); // Fallback if frontend didn't provide
        }
        if (!newConnection.createdAt) {
            newConnection.createdAt = Date.now(); // Fallback if frontend didn't provide
        }

        // If the user provided credentials and app settings allow saving, try to store password in keytar
        try {
            const saveCreds = store.get('settings', {})?.mqtt?.saveCredentials;
            if (saveCreds && newConnection.password) {
                try {
                    const kt = await import('keytar').then(m => m.default || m).catch(() => null);
                    if (kt && typeof kt.setPassword === 'function') {
                        await kt.setPassword('MQTT_View', `mqtt:${newConnection.name}:password`, String(newConnection.password));
                        // Don't store plaintext password in store
                        delete newConnection.password;
                        newConnection._passwordStored = true;
                    }
                } catch (e) {
                    console.warn('Failed to save credentials to keytar:', e);
                }
            }
        } catch (e) {
            console.warn('Credential storage check failed:', e);
        }

        connections.push(newConnection);
        store.set('mqttConnections', connections);
        mqttService.setConnections(connections);
        console.log(`Connection profile saved: ${newConnection.name} (ID: ${newConnection.id})`);
    });

    ipcMain.on('update-connection', async (event, originalId, updatedConnection) => {
        let connections = store.get('mqttConnections');
        const index = connections.findIndex(conn => conn.id === originalId); // Find by ID

        if (index !== -1) {
            // Check for duplicate name if name was changed, excluding the current profile being updated
            const nameConflict = connections.some((conn, idx) =>
                idx !== index && conn.name && conn.name.toLowerCase() === updatedConnection.name.toLowerCase()
            );
            if (nameConflict) {
                console.warn(`Attempted to update to a duplicate connection name: ${updatedConnection.name}`);
                return; // Exit if duplicate name
            }
            // Preserve original ID and createdAt if not explicitly passed in updatedConnection
            updatedConnection.id = originalId;
            updatedConnection.createdAt = connections[index].createdAt;

            // If password present, try to store in keytar and remove plaintext
            try {
                const saveCreds = store.get('settings', {})?.mqtt?.saveCredentials;
                if (saveCreds && updatedConnection.password) {
                    try {
                        const kt = await import('keytar').then(m => m.default || m).catch(() => null);
                        if (kt && typeof kt.setPassword === 'function') {
                            await kt.setPassword('MQTT_View', `mqtt:${updatedConnection.name}:password`, String(updatedConnection.password));
                            delete updatedConnection.password;
                            updatedConnection._passwordStored = true;
                        }
                    } catch (e) {
                        console.warn('Failed to save credentials to keytar on update:', e);
                    }
                }
            } catch (e) {
                console.warn('Credential storage check failed on update:', e);
            }

            connections[index] = updatedConnection;
            store.set('mqttConnections', connections);
            mqttService.setConnections(connections);
            console.log(`Connection profile updated: ${connections[index].name} (ID: ${originalId}) -> ${updatedConnection.name}`);
        } else {
            console.warn(`Connection profile with ID ${originalId} not found for update.`);
        }
    });

    ipcMain.on('delete-connection', async (event, idToDelete) => {
        let connections = store.get('mqttConnections');
        const connectionToDelete = connections.find(conn => conn.id === idToDelete); // Find by ID

        if (connectionToDelete) {
            const initialLength = connections.length;
            // Disconnect clients associated with this profile's name before deleting
            mqttService.disconnectClientsByProfile(connectionToDelete.name);

            const updatedConnections = connections.filter(conn => conn.id !== idToDelete);

            if (updatedConnections.length < initialLength) {
                // Remove credential from keytar if present
                try {
                    const kt = await import('keytar').then(m => m.default || m).catch(() => null);
                    if (kt && typeof kt.deletePassword === 'function') {
                        await kt.deletePassword('MQTT_View', `mqtt:${connectionToDelete.name}:password`);
                    }
                } catch (e) {
                    console.warn('Failed to delete keytar credential for connection:', e);
                }

                store.set('mqttConnections', updatedConnections);
                mqttService.setConnections(updatedConnections);
                console.log(`Connection profile deleted: ${connectionToDelete.name} (ID: ${idToDelete})`);
            } else {
                console.warn(`Connection profile with ID ${idToDelete} found but not removed. This should not happen.`);
            }
        } else {
            console.warn(`Connection profile with ID ${idToDelete} not found for deletion.`);
        }
    });

    // MQTT Connection related IPCs (Delegated to MQTTService)
    ipcMain.on('mqtt-connect', (event, connectionOptions) => {
        console.log('Received connection options in main process (delegating to mqttService):', connectionOptions.name);
        mqttService.connect(connectionOptions);
    });

    ipcMain.on('mqtt-disconnect-client', (event, clientId) => {
        console.log(`Received disconnect request for client ID: ${clientId} (delegating to mqttService).`);
        mqttService.disconnectClient(clientId);
    });

    ipcMain.on('mqtt-disconnect-profile', (event, profileName) => {
        console.log(`Received disconnect request for profile: ${profileName} (delegating to mqttService).`);
        mqttService.disconnectClientsByProfile(profileName);
    });

    ipcMain.handle('get-connected-client-info', () => {
        return mqttService.getConnectedClientInfo();
    });

    ipcMain.on('mqtt-publish', (event, publishData) => {
        console.log('main.js: Received mqtt-publish request:', publishData.topic, 'for profile:', publishData.profileName);
        mqttService.publish(
            publishData.profileName,
            publishData.topic,
            publishData.payload,
            publishData.qos,
            publishData.retain,
            publishData.format,
            publishData.numMessages,
            publishData.delay
        );
    });

    ipcMain.on('mqtt-subscribe', (event, { profileName, topic, qos, options }) => {
        console.log(`main.js: Received mqtt-subscribe request for topic "${topic}" on profile "${profileName}"`);
        if (mqttService) {
            mqttService.subscribe(profileName, topic, qos, options);
        }
    });

    ipcMain.on('mqtt-unsubscribe', (event, { profileName, topic }) => {
        console.log(`main.js: Received mqtt-unsubscribe request for topic "${topic}" on profile "${profileName}"`);
        if (mqttService) {
            mqttService.unsubscribe(profileName, topic);
        }
    });

    ipcMain.handle('get-live-subscriptions', () => {
        if (mqttService) {
            return mqttService.getLiveSubscriptions();
        }
        return [];
    });

    // IPC Handlers for MQTT Subscriptions (Persistence)
ipcMain.handle('get-persisted-subscriptions', () => {
    const subscriptions = store.get('mqttSubscriptions', []);
    console.log('[main.js] get-persisted-subscriptions - returning:', subscriptions.map(s => ({ 
        profileName: s.profileName, 
        topic: s.topic, 
        color: s.color 
    })));
    
    // ✅ No migration here - just return data as-is
    // Migration happens once at startup via StoreMigrations.js
    return subscriptions;
});
    ipcMain.handle('save-subscription', (event, subToSave) => {
    console.log('[main.js] save-subscription handler received:', subToSave);
    let subscriptions = store.get('mqttSubscriptions', []);
    console.log('[main.js] Current subscriptions in store:', subscriptions.map(s => ({ profileName: s.profileName, topic: s.topic, color: s.color })));
    
    const index = subscriptions.findIndex(
        s => s.profileName === subToSave.profileName && s.topic === subToSave.topic
    );
    
    if (index !== -1) {
        // ✅ Update existing - completely replace the object
        subscriptions[index] = { ...subToSave };
        console.log(`[main.js] Updated subscription at index ${index}:`, subscriptions[index]);
    } else {
        // ✅ Add new subscription
        subscriptions.push({ ...subToSave });
        console.log(`[main.js] Added new subscription:`, subToSave);
    }
    
    // ✅ Save to disk immediately
    store.set('mqttSubscriptions', subscriptions);
    
    console.log('[main.js] Subscriptions after save:', subscriptions.map(s => ({ profileName: s.profileName, topic: s.topic, color: s.color })));
    return { success: true };
});

    ipcMain.handle('delete-persisted-subscription', (event, subToDelete) => {
        let subscriptions = store.get('mqttSubscriptions', []);
        const updatedSubscriptions = subscriptions.filter(
            s => !(s.profileName === subToDelete.profileName && s.topic === subToDelete.topic)
        );
        store.set('mqttSubscriptions', updatedSubscriptions);
        console.log(`Deleted persisted subscription for ${subToDelete.profileName} - ${subToDelete.topic}`);
        return { success: true };
    });

    ipcMain.handle('get-persisted-messages', (event, filters = {}) => { // Changed to handle as it returns data
        const messagesMap = store.get('mqttMessages', {});
        if (filters.profileName && filters.topic) {
            const key = `${filters.profileName}_${filters.topic}`;
            return messagesMap[key] || [];
        } else {
            return JSON.parse(JSON.stringify(messagesMap));
        }
    });

    ipcMain.on('clear-persisted-messages-for-topic', (event, { profileName, topic }) => {
        let messagesMap = store.get('mqttMessages', {});
        const key = `${profileName}_${topic}`;
        if (messagesMap[key]) {
            delete messagesMap[key];
            store.set('mqttMessages', messagesMap);
            console.log(`Cleared persisted messages for topic: ${key}`);
        }
    });

    ipcMain.on('clear-all-persisted-messages', () => {
        store.set('mqttMessages', {});
        console.log('Cleared all persisted messages.');
    });
    
    // --- ⭐ NEW: System Log IPC Handlers ---
    ipcMain.handle('get-system-logs', () => {
        console.log('main.js: Received get-system-logs request.');
        return getSystemLogs();
    });

    ipcMain.on('clear-all-system-logs', () => {
        clearAllSystemLogs();
        if (mainWindow && !mainWindow.isDestroyed()) {
            // Tell the renderer to update the log view
            mainWindow.webContents.send('system-logs-cleared');
        }
    });
    // --- End System Log IPC Handlers ---
    

    // IPC Handlers for publishing templates
    ipcMain.handle('get-publish-templates', () => {
        return store.get('publishTemplates', []);
    });

    ipcMain.on('save-publish-template', (event, newTemplate) => {
        const templates = store.get('publishTemplates', []);
        if (templates.some(t => t.name.toLowerCase() === newTemplate.name.toLowerCase())) {
            console.warn(`Attempted to save duplicate template name: ${newTemplate.name}`);
            event.sender.send('save-publish-template-response', { success: false, message: 'Template with this name already exists.' });
            return;
        }
        templates.push(newTemplate);
        store.set('publishTemplates', templates);
        console.log(`Publish template saved: ${newTemplate.name}`);
        event.sender.send('save-publish-template-response', { success: true, message: `Template '${newTemplate.name}' saved successfully.` });
    });

    ipcMain.on('delete-publish-template', (event, templateNameToDelete) => {
        let templates = store.get('publishTemplates', []);
        const initialLength = templates.length;
        templates = templates.filter(t => t.name !== templateNameToDelete);
        if (templates.length < initialLength) {
            store.set('publishTemplates', templates);
            console.log(`Publish template deleted: ${templateNameToDelete}`);
            event.sender.send('delete-publish-template-response', { success: true, message: `Template '${templateNameToDelete}' deleted successfully.` });
        } else {
            console.warn(`Publish template with name ${templateNameToDelete} not found for deletion.`);
            event.sender.send('delete-publish-template-response', { success: false, message: `Template '${templateNameToDelete}' not found.` });
        }
    });

    // IPC Handlers for Last Published Message
    ipcMain.on('save-last-published-message', (event, messageData) => {
        store.set('lastPublishedMessage', messageData);
        console.log('Last published message saved.');
    });

    ipcMain.handle('get-last-published-message', () => {
        return store.get('lastPublishedMessage', {
            profileName: '', topic: '', payload: '',
            qos: 0, retain: false, format: 'Plain Text',
            numMessages: 1, delay: 0
        });
    });

    // IPC Handlers for Script Management
    ipcMain.handle('get-mqtt-scripts', () => {
        return store.get('mqttScripts', []);
    });

    ipcMain.handle('save-mqtt-script', (event, scriptToSave) => {
        let scripts = store.get('mqttScripts', []);
        const index = scripts.findIndex(s => s.name.toLowerCase() === scriptToSave.name.toLowerCase());

        if (index !== -1) {
            scripts[index] = scriptToSave;
            console.log(`Updated script: ${scriptToSave.name}`);
        } else {
            scripts.push(scriptToSave);
            console.log(`Saved new script: ${scriptToSave.name}`);
        }
        store.set('mqttScripts', scripts);
        return { success: true, message: `Script '${scriptToSave.name}' saved successfully.` };
    });

    ipcMain.handle('delete-mqtt-script', (event, scriptName) => {
        let scripts = store.get('mqttScripts', []);
        const initialLength = scripts.length;
        scripts = scripts.filter(s => s.name !== scriptName);
        if (scripts.length < initialLength) {
            store.set('mqttScripts', scripts);
            console.log(`Deleted script: ${scriptName}`);
            return { success: true, message: `Script '${scriptName}' deleted successfully.` };
        } else {
            console.warn(`Script with name ${scriptName} not found for deletion.`);
            return { success: false, message: `Script '${scriptName}' not found.` };
        }
    });

    // MODIFIED: IPC Handler for running script in sandbox using Electron's renderer process
    ipcMain.handle('run-script-in-sandbox', async (event, { scriptContent, payload, msgType, index }) => {
        console.log('main.js: Received run-script-in-sandbox request for Electron renderer sandbox.');
        try {
            const result = await executeScriptInSandbox(scriptContent, payload, msgType, index);
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('script-execution-result', result);
            }
            return { success: true };
        } catch (error) {
            const errorMessage = `Script execution failed: ${error.message}`;
            console.error('main.js: Error executing script in sandbox:', error);
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('script-execution-error', errorMessage);
            }
            return { success: false, error: errorMessage };
        }
    });

    // ⭐ NEW: IPC Handler to get MQTT analytics data (after applying a specific script)
    ipcMain.handle('get-mqtt-analytics-data', async (event, { profileName, topic, scriptName }) => {
        try {
            console.log(`main.js: [Analytics Data Fetch] Request for profile: ${profileName}, topic: ${topic}, script: ${scriptName}`);

            const rawMqttDataKey = `${profileName}_${topic}`;
            const rawData = store.get(`mqttMessages.${rawMqttDataKey}`, []); // Get RAW messages
            console.log(`main.js: [Analytics Data Fetch] Raw data found for ${rawMqttDataKey}: ${rawData.length} messages.`);

            if (!rawData || rawData.length === 0) {
                console.log(`main.js: [Analytics Data Fetch] No raw MQTT data found for ${rawMqttDataKey}. Returning empty.`);
                return [];
            }

            const scriptsFromStore = store.get('mqttScripts', []);
            const scriptConfig = scriptsFromStore.find(s =>
                s.profileName === profileName && s.topic === topic && s.name === scriptName
            );

            if (!scriptConfig || !scriptConfig.scriptContent) {
                console.warn(`main.js: [Analytics Data Fetch] No analytics script found or code missing for profile: ${profileName}, topic: ${topic}, script: ${scriptName}. Returning raw data as is (wrapped).`);
                // If no specific script, return raw data formatted for charting if possible
                return rawData.map(item => {
                    let dataValue = item.payload;
                    try {
                        // Try to parse JSON payloads for better default charting
                        const parsed = JSON.parse(item.payload);
                        dataValue = parsed;
                    } catch (e) {
                        // Not JSON, keep as is
                    }
                    return {
                        timestamp: item.timestamp,
                        data: typeof dataValue === 'object' && dataValue !== null ? dataValue : { value: dataValue }
                    };
                });
            }

            console.log(`main.js: [Analytics Data Fetch] Applying script "${scriptName}" to ${rawData.length} historical messages.`);

            const processedData = [];
            for (let i = 0; i < rawData.length; i++) {
                const item = rawData[i];
                try {
                    const processedValue = await executeScriptInSandbox(
                        scriptConfig.scriptContent,
                        item.payload, // Pass the raw payload to the script
                        'received',
                        i
                    );
                    console.log(`main.js: [Analytics Data Fetch] Script result for item ${i}:`, processedValue);
                    // Ensure the processedValue is an object if the script is meant to return multiple keys
                    // Or, if it's a single value, wrap it in an object for Recharts.
                    if (typeof processedValue !== 'object' || processedValue === null) {
                        processedData.push({
                            timestamp: item.timestamp,
                            data: { value: processedValue } // Wrap single values in 'value' key
                        });
                    } else {
                        processedData.push({
                            timestamp: item.timestamp,
                            data: processedValue
                        });
                    }
                } catch (scriptError) {
                    console.error(`main.js: [Analytics Data Fetch] Error executing analytics script for item at index ${i} (${item.timestamp}):`, scriptError);
                    processedData.push({ timestamp: item.timestamp, data: { error: true, message: scriptError.message } }); // Indicate processing failure
                }
            }
            console.log(`main.js: [Analytics Data Fetch] Final processed data length: ${processedData.length}`);
            return processedData;

        } catch (error) {
            console.error("main.js: Error getting MQTT analytics data:", error);
            throw new Error(`Failed to retrieve and process MQTT analytics data: ${error.message}`);
        }
    });

    // ⭐ NEW: Handler to get saved analytics plots
    ipcMain.handle('get-analytics-plots', async () => {
        try {
            const plots = store.get('mqttAnalyticsPlots', []); // Use the correct store key
            console.log(`main.js: Fetched ${plots.length} analytics plots from store.`);
            return plots;
        } catch (error) {
            console.error("main.js: Error getting analytics plots:", error);
            throw new Error("Failed to retrieve analytics plots.");
        }
    });

    // ⭐ NEW: Handler to save analytics plots
    ipcMain.handle('save-analytics-plots', async (event, plots) => {
        try {
            store.set('mqttAnalyticsPlots', plots); // Use the correct store key
            console.log(`main.js: Saved ${plots.length} analytics plots to store.`);
            return { success: true };
        } catch (error) {
            console.error("main.js: Error saving analytics plots:", error);
            throw new Error("Failed to save analytics plots.");
        }
    });


    // IPC Handlers for Dashboard Sorting Preference
    ipcMain.handle('get-dashboard-sort-order', () => {
        return store.get('dashboardSortOrder', 'created-desc'); // Default to 'created-desc'
    });

    ipcMain.on('set-dashboard-sort-order', (event, order) => {
        store.set('dashboardSortOrder', order);
        console.log(`Dashboard sort order set to: ${order}`);
    });

    // IPC Handlers for script data persistence
    ipcMain.on('save-script-data', (event, data) => {
        console.log('main.js: Saving script data');
        store.set('lastScriptData', data);
    });

    ipcMain.handle('get-last-script-data', () => {
        console.log('main.js: Getting last script data');
        return store.get('lastScriptData');
    });

    // Error reporting IPC handler
    ipcMain.handle('report-error', (event, errorData) => {
        if (productionLogger) {
            productionLogger.error('Renderer process error', errorData);
        } else {
            console.error('Renderer process error', errorData);
        }
        return { success: true };
    });

    // IPC Handler for getting current serial port status (Delegated to SerialService)
    ipcMain.handle('serial-get-status', () => {
        if (productionLogger) {
            productionLogger.debug('Serial status requested');
        } else {
            console.log('Serial status requested');
        }
        return serialService.getCurrentPortStatus();
    });

    // IPC Handler for setting MQTT Bridge config in SerialService (Delegated to SerialService)
    ipcMain.on('serial-set-mqtt-bridge-config', (event, config) => {
        // ⭐ ADDED DEBUG LOG: Log the config object received from the renderer
        console.log('main.js: Received serial-set-mqtt-bridge-config request with config:', JSON.stringify(config, null, 2));

        serialService.setMqttBridgeConfig(config);

        // ⭐ NEW: Logic to connect MQTT client if bridging is enabled
        if (config.enabled && config.profileName) {
            const connections = store.get('mqttConnections', []); // Get latest connections from store
            console.log('main.js: Available MQTT Connections in store:', connections.map(c => c.name)); // ⭐ ADDED DEBUG LOG
            const profileToConnect = connections.find(conn => conn.name.toLowerCase().trim() === config.profileName.toLowerCase().trim()); // ⭐ MODIFIED: Case-insensitive and trim
            if (profileToConnect) {
                console.log(`main.js: MQTT bridging enabled for profile "${config.profileName}". Attempting to connect MQTT client.`);
                mqttService.connect(profileToConnect);
            } else {
                console.warn(`main.js: MQTT bridging enabled but profile "${config.profileName}" not found in stored connections. Cannot connect MQTT client.`);
            }
        } else if (!config.enabled && config.profileName) { // Only disconnect if a profile name was actually set for bridging
            // If bridging is disabled, and there are connected clients, disconnect any clients that were
            // implicitly connected *solely* for bridging. This is complex and might require tracking
            // which clients were opened by bridging vs. user. For simplicity, we'll disconnect clients
            // associated with the bridging profile if bridging is turned OFF.
            console.log(`main.js: MQTT bridging disabled. Disconnecting MQTT client for profile "${config.profileName}".`);
            mqttService.disconnectClientsByProfile(config.profileName);
        } else if (config.enabled && !config.profileName) {
            console.warn('main.js: MQTT Bridging enabled but no profile name provided. Cannot connect MQTT client.');
        }
    });

    // IPC Handlers for Serial Port Communication (Delegated to SerialService)
    ipcMain.handle('serial-list-ports', async () => {
        console.log('main.js: Received serial-list-ports request.');
        return serialService.listPorts();
    });

    ipcMain.on('serial-open-port', (event, options) => {
        console.log('main.js: Received serial-open-port request with options:', options);
        serialService.openPort(options);
    });

    ipcMain.on('serial-close-port', () => {
        console.log('main.js: Received serial-close-port request.');
        serialService.closePort();
    });

    ipcMain.on('serial-write-data', async (event, data) => {
        console.log('main.js: Received serial-write-data request:', data);
        try {
            await serialService.writeToPort(data);
        } catch (error) {
            console.error('main.js: Error writing serial data:', error);
        }
    });

    // IPC Handlers for persisting last used serial port config (Delegated to SerialService for management)
    ipcMain.handle('get-last-serial-config', () => {
        // SerialService should manage its own config persistence via its constructor or methods
        return serialService.getLastConfig();
    });

    ipcMain.on('save-last-serial-config', (event, config) => {
        serialService.saveLastConfig(config); // Delegate to SerialService
        console.log('main.js: Last serial port config saved (via SerialService).');
    });

    // Implement MQTT-Serial bridging (example) - These are already handled by SerialService's internal logic
    // when setMqttBridgeConfig is called and data is received on serial.
    // The following IPCs are for explicit MQTT-to-Serial and Serial-to-MQTT commands if needed
    // outside of the automatic bridging set up by setMqttBridgeConfig.
    ipcMain.on('serial-publish-mqtt', (event, { profileName, topic, payload, qos, retain }) => {
        console.log(`main.js: Received request to publish serial data to MQTT: ${topic}`);
        if (mqttService) {
            mqttService.publish(profileName, topic, payload, qos, retain);
        } else {
            console.warn('main.js: MQTTService not available to publish serial data.');
        }
    });

    ipcMain.on('mqtt-send-to-serial', (event, { profileName, topic, qos }) => {
        console.log(`main.js: Received request to subscribe to MQTT topic ${topic} and send messages to serial.`);
        if (mqttService) {
            mqttService.subscribe(profileName, topic, qos, {
                onMessage: (receivedTopic, receivedPayload) => {
                    if (serialService && serialService.activePort && serialService.activePort.isOpen) {
                        console.log(`main.js: MQTT message received on ${receivedTopic}, forwarding to serial.`);
                        serialService.writeToPort(receivedPayload.toString());
                    } else {
                        console.warn(`main.js: Cannot send MQTT message to serial, port not open.`);
                    }
                },
                isBridge: true
            });
        }
    });

}); // End of app.whenReady().then(() => { ... });
ipcMain.handle('get-user-settings', () => {
    console.log('main.js: Received get-user-settings request.');
    // Returns the persisted settings, or the default if none are saved
    return store.get('userSettings', {
        nickname: 'MQTT Developer',
        theme: 'System',
        language: 'English',
        enableNotifications: true,
        autoResubscribe: true,
        autoCheckForUpdates: true,
    });
});

/**
 * Shared handler to save user settings (normalizes, persists, and notifies services).
 * Extracted so multiple IPC channels can reuse consistent behavior.
 * @param {object} settings - The complete user settings object to save.
 */
// Create a handler using the saveHandler factory. We pass a getter for mqttService
// because mqttService will be initialized later in app.whenReady().
const saveUserSettingsHandler = createSaveUserSettingsHandler(
    store,
    () => mqttService,
    (settings) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('settings-updated', settings);
        }
    }
);

// Register IPCs to use the same underlying handler
ipcMain.handle('save-user-settings', (event, settings) => saveUserSettingsHandler(settings));
ipcMain.handle('save-settings-user', (event, settings) => saveUserSettingsHandler(settings));

ipcMain.handle('settings:get', () => {
        return store.get('settings');
    });

    // Handler to save all application settings
    ipcMain.handle('settings:save', async (event, newSettings) => {
        try {
            // Validate and save the entire settings block
            if (newSettings && newSettings.mqtt && newSettings.app && newSettings.ai) {
                // If AI API key provided, store securely in keytar and remove from plaintext settings
                try {
                    if (newSettings.ai && newSettings.ai.apiKey) {
                        try {
                            const kt = await import('keytar').then(m => m.default || m).catch(() => null);
                            if (kt && typeof kt.setPassword === 'function') {
                                await kt.setPassword('MQTT_View', 'ai:gemini:apiKey', String(newSettings.ai.apiKey));
                                // Remove plaintext apiKey from settings before persisting
                                newSettings.ai.apiKey = '';
                            }
                        } catch (e) {
                            console.warn('Failed to save AI apiKey to keytar:', e);
                        }
                    }
                } catch (e) {
                    console.warn('AI keytar storage check failed:', e);
                }

                store.set('settings', newSettings);

                // If mqttService exposes an API to accept global settings, call it so runtime behavior
                // can adjust immediately (best-effort). MQTT_Service may ignore this if not applicable.
                try {
                    if (typeof mqttService !== 'undefined' && mqttService) {
                        if (typeof mqttService.applyGlobalSettings === 'function') {
                            mqttService.applyGlobalSettings(newSettings.mqtt);
                        } else {
                            // Attach for future use; services can inspect this property if needed
                            mqttService.globalSettings = newSettings.mqtt;
                        }
                    }
                } catch (e) {
                    console.warn('main.js: Could not apply global MQTT settings at runtime', e);
                }

                // Notify renderer windows that settings have changed so they can update UI/behavior immediately
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('settings-updated', newSettings);
                }

                // If AI service exists, refresh its config so API key/model take effect immediately
                try {
                    if (typeof aiService !== 'undefined' && aiService && typeof aiService.refreshConfig === 'function') {
                        aiService.refreshConfig();
                    }
                } catch (e) {
                    console.warn('Could not refresh AI service config after settings save', e);
                }

                return { success: true };
            }
            return { success: false, message: 'Invalid settings object provided.' };
        } catch (error) {
            console.error('Failed to save settings:', error);
            return { success: false, message: error.message };
        }
    });

    // Handler to clear the message history
    ipcMain.handle('history:clear-messages', () => {
        try {
            // Clears all stored MQTT messages
            store.set('mqttMessages', {});
            // Optionally clear other history like published messages list, if you track it separately
            // store.set('mqttPublishedHistory', []); 
            return { success: true };
        } catch (error) {
            console.error('Failed to clear history:', error);
            return { success: false, message: error.message };
        }
    });

    // ⭐ NEW: IPC Handlers for AI Conversation History Persistence
    ipcMain.handle('ai:get-conversation-history', () => {
        console.log('main.js: Received ai:get-conversation-history request.');
        return store.get('aiConversationHistory', []);
    });

    ipcMain.on('ai:save-conversation-history', (event, history) => {
        try {
            if (Array.isArray(history)) {
                store.set('aiConversationHistory', history);
                console.log('main.js: AI conversation history saved. Messages:', history.length);
            } else {
                console.warn('main.js: Received invalid AI conversation history format.');
            }
        } catch (error) {
            console.error('main.js: Failed to save AI conversation history:', error);
        }
    });

    ipcMain.on('ai:clear-conversation-history', (_event) => {
        try {
            store.set('aiConversationHistory', []);
            console.log('main.js: AI conversation history cleared.');
            // Notify renderer to update UI if needed
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('ai-conversation-history-cleared');
            }
        } catch (error) {
            console.error('main.js: Failed to clear AI conversation history:', error);
        }
    });
    // ⭐ END: AI Conversation History Handlers

    // ⭐ BEGIN: Plugin Handlers
    ipcMain.handle('plugin:list', async () => {
        try {
            const plugins = store.get('plugins', []);
            console.log('main.js: Listed plugins. Count:', plugins.length);
            return plugins;
        } catch (error) {
            console.error('main.js: Failed to list plugins:', error);
            throw error;
        }
    });

    ipcMain.handle('plugin:install', async (event, sourcePath) => {
        try {
            if (!pluginManager) {
                throw new Error('Plugin manager not initialized');
            }
            const plugin = await pluginManager.installPlugin(sourcePath);
            console.log('main.js: Plugin installed:', plugin.id);
            // If plugin requests permissions, notify renderer to prompt the user
            try {
                if (plugin.permissions && plugin.permissions.length > 0 && mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('plugin:request-permissions', {
                        id: plugin.id,
                        name: plugin.name,
                        permissions: plugin.permissions,
                    });
                    console.log(`main.js: Requested permissions for plugin ${plugin.id}`);
                }
            } catch (e) {
                console.warn('main.js: Failed to send plugin permission request to renderer:', e);
            }
                // Notify renderer to refresh plugin list
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('plugins-updated');
                }
            return plugin;
        } catch (error) {
            console.error('main.js: Failed to install plugin:', error);
            throw error;
        }
    });

    ipcMain.handle('plugin:toggle', async (event, pluginId, enabled) => {
        try {
            if (!pluginManager) {
                throw new Error('Plugin manager not initialized');
            }
            if (enabled) {
                // Attempt to start the plugin sandbox first. Only mark enabled in store if loading succeeds.
                try {
                    const pluginsMeta = store.get('plugins', []);
                    const pluginMeta = pluginsMeta.find(p => p.id === pluginId);
                    if (!pluginMeta) throw new Error('Plugin metadata not found');

                    // Build a fresh appContext for this operation (avoid potential closure/undefined issues)
                    const localAppContext = {
                        store,
                        mqtt: {
                            publish: (topic, message) => {
                                if (mqttService) return mqttService.publish(topic, message);
                                throw new Error('MQTT service not available');
                            },
                            subscribe: (topic, cb) => {
                                if (mqttService) return mqttService.subscribe(topic, cb);
                                throw new Error('MQTT service not available');
                            },
                            getConnections: () => store.get('mqttConnections', []),
                        },
                        logger: systemLogger,
                        ui: {
                            toast: (message, level = 'info') => {
                                if (mainWindow && !mainWindow.isDestroyed()) {
                                    mainWindow.webContents.send('plugin-toast', { message, level });
                                }
                            }
                        },
                        ipc: ipcMain,
                    };

                    // Try to load plugin code in sandbox (this will spawn child)
                    await pluginManager.loadPluginCode(pluginMeta, localAppContext);
                    console.log(`main.js: Plugin sandbox loaded for ${pluginMeta.id}`);

                    // Persist enabled state only after successful load
                    await pluginManager.enablePlugin(pluginId);
                    console.log(`main.js: Plugin toggled (${pluginId}): enabled`);
                } catch (err) {
                    console.error(`main.js: Failed to enable plugin ${pluginId}:`, err);
                    // ensure plugin is disabled in store
                    try { await pluginManager.disablePlugin(pluginId); } catch (e) {}
                    // Notify renderer of failure via toast
                    if (mainWindow && !mainWindow.isDestroyed()) {
                        mainWindow.webContents.send('plugin-toast', { message: `Failed to enable plugin: ${err.message}`, level: 'error' });
                    }
                }
            } else {
                // Disabling: persist disabled state and stop process
                await pluginManager.disablePlugin(pluginId);
                console.log(`main.js: Plugin toggled (${pluginId}): disabled`);
            }

            // Notify renderer to refresh plugin list and reflect enabled state
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('plugins-updated');
            }

            // Return the authoritative, current plugin metadata from store
            const finalPlugins = store.get('plugins', []);
            const finalPlugin = finalPlugins.find(p => p.id === pluginId);
            return finalPlugin || null;
        } catch (error) {
            console.error('main.js: Failed to toggle plugin:', error);
            throw error;
        }
    });

    ipcMain.handle('plugin:uninstall', async (event, pluginId) => {
        try {
            if (!pluginManager) {
                throw new Error('Plugin manager not initialized');
            }
            await pluginManager.uninstallPlugin(pluginId);
            console.log('main.js: Plugin uninstalled:', pluginId);
            // Notify renderer to refresh plugin list
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('plugins-updated');
            }
            return true;
        } catch (error) {
            console.error('main.js: Failed to uninstall plugin:', error);
            throw error;
        }
    });
    // Debug: return plugin metadata and running plugin process ids
    ipcMain.handle('plugin:debug-status', async () => {
        try {
            const plugins = store.get('plugins', []);
            const running = pluginManager ? Array.from(pluginManager.pluginProcesses ? pluginManager.pluginProcesses.keys() : []) : [];
            return { plugins, running };
        } catch (err) {
            console.error('main.js: Failed to get plugin debug status:', err);
            return { plugins: [], running: [] };
        }
    });

    ipcMain.handle('plugin:save-config', async (event, pluginId, config) => {
        try {
            if (!pluginManager) {
                throw new Error('Plugin manager not initialized');
            }
            const plugin = await pluginManager.savePluginConfig(pluginId, config);
            console.log('main.js: Plugin config saved:', pluginId);
            return plugin;
        } catch (error) {
            console.error('main.js: Failed to save plugin config:', error);
            throw error;
        }
    });
    // ⭐ END: Plugin Handlers

    // ⭐ NEW: External Link Handler - Opens links in system browser
    ipcMain.on('open-external-link', (event, url) => {
        try {
            shell.openExternal(url);
        } catch (error) {
            console.error('main.js: Failed to open external link:', error);
        }
    });

    // ⭐ NEW: Auto-Update IPC Handlers
    ipcMain.on('update:check-for-updates', async () => {
        console.log('[IPC] update:check-for-updates requested');
        console.log('[IPC] isDev =', isDev);
        console.log('[IPC] DEBUG_AUTO_UPDATER =', DEBUG_AUTO_UPDATER);
        console.log('[IPC] autoUpdater =', autoUpdater ? 'initialized' : 'null');
        console.log('[IPC] autoUpdaterReady =', autoUpdaterReady);
        
        // Wait for auto-updater to be ready if not already
        let attempts = 0;
        while (!autoUpdaterReady && attempts < 20) {
            await new Promise(r => setTimeout(r, 100)); // Wait 100ms
            attempts++;
        }
        
        console.log('[IPC] After waiting - autoUpdaterReady =', autoUpdaterReady, 'attempts:', attempts);
        
        // Allow check in production OR in debug mode
        const shouldCheck = (!isDev || DEBUG_AUTO_UPDATER) && autoUpdater && autoUpdaterReady;
        
        if (shouldCheck) {
            try {
                console.log('[IPC] Calling autoUpdater.checkForUpdates()');
                const result = await autoUpdater.checkForUpdates();
                console.log('[IPC] Check result:', result);
                if (!result.updateAvailable && mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('update-not-available', { message: 'You are already using the latest version.' });
                }
            } catch (error) {
                console.error('[IPC] Error checking for updates:', error);
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('update-error', { message: error.message });
                }
            }
        } else if (isDev && !DEBUG_AUTO_UPDATER) {
            console.log('[IPC] Auto-update disabled in dev mode (set DEBUG_AUTO_UPDATER=true to enable)');
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('update-dev-mode', { message: 'Auto-update is disabled in development mode. Set DEBUG_AUTO_UPDATER=true to enable.' });
            }
        } else if (!autoUpdater || !autoUpdaterReady) {
            console.error('[IPC] autoUpdater is not initialized or ready after waiting');
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('update-error', { message: 'Auto-updater not initialized. Please check the application logs for details.' });
            }
        }
    });

    ipcMain.on('update:install-and-restart', () => {
        console.log('[IPC] update:install-and-restart requested');
        console.log('[IPC] isDev =', isDev);
        console.log('[IPC] autoUpdater ready =', autoUpdaterReady);
        
        if (!isDev && autoUpdater && autoUpdaterReady) {
            try {
                console.log('[IPC] Calling autoUpdater.quitAndInstall()');
                autoUpdater.quitAndInstall();
            } catch (error) {
                console.error('[IPC] Error installing update:', error);
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('update-error', { message: `Error installing update: ${error.message}` });
                }
            }
        } else {
            console.warn('[IPC] Cannot install update - isDev:', isDev, 'autoUpdater:', !!autoUpdater, 'ready:', autoUpdaterReady);
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('update-error', { message: 'Update installation not available in development mode or updater not ready.' });
            }
        }
    });

    // ⭐ NEW: DevTools IPC Handlers
    ipcMain.handle('devtools:toggle', () => {
        console.log('[IPC] devtools:toggle requested');
        if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.webContents.isDevToolsOpened()) {
                mainWindow.webContents.closeDevTools();
                devToolsEnabled = false;
            } else {
                mainWindow.webContents.openDevTools();
                devToolsEnabled = true;
            }
            // Save preference to store
            const userSettings = store.get('userSettings');
            userSettings.devToolsEnabled = devToolsEnabled;
            store.set('userSettings', userSettings);
            console.log('[IPC] DevTools toggled. Enabled:', devToolsEnabled);
            return { enabled: devToolsEnabled };
        }
        return { enabled: false };
    });

    ipcMain.handle('devtools:get-status', () => {
        console.log('[IPC] devtools:get-status requested');
        const isOpen = mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents.isDevToolsOpened();
        return { enabled: isOpen || devToolsEnabled };
    });

    ipcMain.on('devtools:open', () => {
        console.log('[IPC] devtools:open requested');
        if (mainWindow && !mainWindow.isDestroyed()) {
            if (!mainWindow.webContents.isDevToolsOpened()) {
                mainWindow.webContents.openDevTools();
                devToolsEnabled = true;
            }
        }
    });

    ipcMain.on('devtools:close', () => {
        console.log('[IPC] devtools:close requested');
        if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.webContents.isDevToolsOpened()) {
                mainWindow.webContents.closeDevTools();
                devToolsEnabled = false;
            }
        }
    });

    // ⭐ NEW: System Logs IPC Handler - Send recent logs to renderer for DevTools visibility
    ipcMain.handle('system-logs:get-recent', async (_event, limit = 50) => {
        console.log('[IPC] system-logs:get-recent requested, limit:', limit);
        try {
            const logs = await getSystemLogs(limit);
            return logs;
        } catch (error) {
            console.error('[IPC] Failed to get system logs:', error);
            return [];
        }
    });

    // ⭐ NEW: License IPC Handlers
    ipcMain.handle('license:check', () => {
        return licenseManager.checkLicense();
    });

    ipcMain.handle('license:activate', (_event, licenseKey) => {
        return licenseManager.activateLicense(licenseKey);
    });

    ipcMain.handle('license:deactivate', () => {
        return licenseManager.deactivateLicense();
    });

    ipcMain.handle('license:get-info', () => {
        return licenseManager.getLicenseInfo();
    });

    ipcMain.handle('license:get-machine-id', () => {
        return licenseManager.getMachineId();
    });

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        // Ensure services are gracefully shut down before quitting
        if (serialService) {
            console.log('Main: Closing serial port before app quit (window-all-closed).');
            serialService.closePort();
        }
        if (mqttService) {
            console.log('Main: Disconnecting all MQTT clients before app quit (window-all-closed).');
            mqttService.disconnectAllClients();
        }
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});


// Ensure the application exits cleanly, closing serial ports and MQTT clients
app.on('before-quit', async (event) => {
    console.log('Application shutting down');
    
    try {
        if (serialService) {
            console.log('Closing serial port');
            await serialService.closePort();
        }
        if (mqttService) {
            console.log('Disconnecting MQTT clients');
            mqttService.disconnectAllClients();
        }
        
        console.log('Application shutdown complete');
    } catch (error) {
        console.error('Error during shutdown', error.message);
    }
});
