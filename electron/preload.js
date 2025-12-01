// preload.js - MODIFIED (with Analytics API and Optimized Log API)
const { contextBridge, ipcRenderer } = require('electron');

console.log('--- preload.js is loading and executing ---');

try {
    contextBridge.exposeInMainWorld('api', {
        // MQTT Connection related APIs
        mqttConnect: (options) => ipcRenderer.send('mqtt-connect', options),
        mqttDisconnectClient: (clientId) => ipcRenderer.send('mqtt-disconnect-client', clientId),
        mqttDisconnectProfile: (profileName) => ipcRenderer.send('mqtt-disconnect-profile', profileName),
        mqttPublish: (publishData) => ipcRenderer.send('mqtt-publish', publishData),

        onMqttConnectStatus: (callback) => {
            const subscription = (event, status, message, clientId, profileName) => {
                console.log('[preload.js] Received mqtt-connect-status event:');
                console.log('    status:', status);
                console.log('    message:', message);
                console.log('    clientId (received in preload):', clientId);
                console.log('    profileName (received in preload):', profileName);
                callback(status, message, clientId, profileName);
            };
            ipcRenderer.on('mqtt-connect-status', subscription);
            return () => ipcRenderer.removeListener('mqtt-connect-status', subscription);
        },

        getConnectedClientInfo: async () => {
            return ipcRenderer.invoke('get-connected-client-info');
        },

        // MQTT Subscription related APIs (for live connections)
        mqttSubscribe: (profileName, topic, qos, options) => ipcRenderer.send('mqtt-subscribe', { profileName, topic, qos, options }),
        mqttUnsubscribe: (profileName, topic) => ipcRenderer.send('mqtt-unsubscribe', { profileName, topic }),

        onMqttSubscriptionStatus: (callback) => {
            const subscription = (event, status, message, profileName, topic) => {
                console.log('[preload.js] Received mqtt-subscription-status event:', message);
                callback(status, message, profileName, topic);
            };
            ipcRenderer.on('mqtt-subscription-status', subscription);
            return () => ipcRenderer.removeListener('mqtt-subscription-status', subscription);
        },

        // ❌ REMOVED: onMqttMessagesUpdatedForTopic (Replaced by onNewMqttMessage)
        /*
        onMqttMessagesUpdatedForTopic: (callback) => {
            const subscription = (event, data) => {
                console.log('[preload.js] Received mqtt-messages-updated-for-topic event for key:', data.key);
                callback(data);
            };
            ipcRenderer.on('mqtt-messages-updated-for-topic', subscription);
            return () => ipcRenderer.removeListener('mqtt-messages-updated-for-topic', subscription);
        },
        */

        onMqttSubscriptionAdded: (callback) => {
            const subscription = (event, subDetails) => {
                console.log('[preload.js] Received mqtt-subscription-added event:', subDetails.topic);
                callback(subDetails);
            };
            ipcRenderer.on('mqtt-subscription-added', subscription);
            return () => ipcRenderer.removeListener('mqtt-subscription-added', subscription);
        },

        onMqttSubscriptionRemoved: (callback) => {
            const subscription = (event, subDetails) => {
                console.log('[preload.js] Received mqtt-subscription-removed event:', subDetails.topic);
                callback(subDetails);
            };
            ipcRenderer.on('mqtt-subscription-removed', subscription);
            return () => ipcRenderer.removeListener('mqtt-subscription-removed', subscription);
        },

        getLiveSubscriptions: async () => {
            return ipcRenderer.invoke('get-live-subscriptions');
        },

        // IPC for Persisted Subscriptions (Electron Store)
        getPersistedSubscriptions: async () => {
            return ipcRenderer.invoke('get-persisted-subscriptions');
        },
        saveSubscription: async (subToSave) => {
            return ipcRenderer.invoke('save-subscription', subToSave);
        },
        deletePersistedSubscription: async (subToDelete) => {
            return ipcRenderer.invoke('delete-persisted-subscription', subToDelete);
        },        // IPC for Persisted Messages (Electron Store)
        addMessage: (messageData) => {
            ipcRenderer.send('add-message', messageData);
        },
        getPersistedMessages: async (filters = {}) => {
            return ipcRenderer.invoke('get-persisted-messages', filters);
        },
        clearPersistedMessagesForTopic: (profileName, topic) => {
            ipcRenderer.send('clear-persisted-messages-for-topic', { profileName, topic });
        },

        // ⭐ NEW: Optimized listener for a single incoming MQTT message
        onNewMqttMessage: (callback) => { 
            const subscription = (event, data) => {
                console.log('[preload.js] Received mqtt-new-message event.');
                callback(data);
            };
            ipcRenderer.on('mqtt-new-message', subscription);
            return () => ipcRenderer.removeListener('mqtt-new-message', subscription);
        },        // 🟢 NEW: System Log APIs
        getSystemLogs: async () => { // API to fetch historical system logs
            return ipcRenderer.invoke('get-system-logs');
        },
        clearAllSystemLogs: () => { // API to clear system logs
            ipcRenderer.send('clear-all-system-logs');
        },
        onNewSystemLog: (callback) => { // Listener for real-time system logs
            const subscription = (event, data) => {
                console.log('[preload.js] Received system-new-log event.');
                callback(data);
            };
            ipcRenderer.on('system-new-log', subscription);
            return () => ipcRenderer.removeListener('system-new-log', subscription);
        },


        // File Dialog API
        openFile: async (options) => {
            return ipcRenderer.invoke('open-file', options);
        },
        readFile: async (filePath) => {
            return ipcRenderer.invoke('read-file', filePath);
        },
        showSaveDialog: async (options) => {
            return ipcRenderer.invoke('show-save-dialog', options);
        },
        writeFile: async (filePath, content) => {
            return ipcRenderer.invoke('write-file', filePath, content);
        },

        // Electron Store APIs for managing connection profiles
        getConnections: async () => {
            return ipcRenderer.invoke('get-connections');
        },
        saveConnection: (connection) => {
            ipcRenderer.send('save-connection', connection);
        },
        updateConnection: (originalId, updatedConnection) => {
            ipcRenderer.send('update-connection', originalId, updatedConnection);
        },
        deleteConnection: (idToDelete) => {
            ipcRenderer.send('delete-connection', idToDelete);
        },

        // APIs for managing publishing templates (Electron Store)
        getPublishTemplates: async () => {
            return ipcRenderer.invoke('get-publish-templates');
        },
        savePublishTemplate: (template) => {
            ipcRenderer.send('save-publish-template', template);
        },
        deletePublishTemplate: (templateName) => {
            ipcRenderer.send('delete-publish-template', templateName);
        },

        // APIs for Last Published Message
        saveLastPublishedMessage: (messageData) => {
            ipcRenderer.send('save-last-published-message', messageData)
        },
        getLastPublishedMessage: async () => {
            return ipcRenderer.invoke('get-last-published-message');
        },

        // APIs for Script Data Persistence
        saveScriptData: (data) => {
            ipcRenderer.send('save-script-data', data);
        },
        getLastScriptData: async () => {
            return ipcRenderer.invoke('get-last-script-data');
        },

        // APIs for Script Management
        getMqttScripts: async () => ipcRenderer.invoke('get-mqtt-scripts'),
        saveMqttScript: async (scriptData) => ipcRenderer.invoke('save-mqtt-script', scriptData),
        deleteMqttScript: async (scriptName) => ipcRenderer.invoke('delete-mqtt-script', scriptName),

        // IPC for running script in sandbox (invoke as it returns result)
        runScriptInSandbox: async (scriptContent, payload, msgType, index) => {
            return ipcRenderer.invoke('run-script-in-sandbox', { scriptContent, payload, msgType, index });
        },
        // Listeners for script execution results/errors from main process (for Script tab's Test button)
        onScriptExecutionResult: (callback) => {
            const subscription = (event, result) => {
                console.log('[preload.js] Received script-execution-result event.');
                callback(result);
            };
            ipcRenderer.on('script-execution-result', subscription);
            return () => ipcRenderer.removeListener('script-execution-result', subscription);
        },
        onScriptExecutionError: (callback) => {
            const subscription = (event, errorMsg) => {
                console.log('[preload.js] Received script-execution-error event.');
                callback(errorMsg);
            };
            ipcRenderer.on('script-execution-error', subscription);
            return () => ipcRenderer.removeListener('script-execution-error', subscription);
        },

        // Listener for settings changes broadcast from main process
        onSettingsUpdated: (callback) => {
            const subscription = (event, newSettings) => {
                console.log('[preload.js] Received settings-updated event from main.');
                callback(newSettings);
            };
            ipcRenderer.on('settings-updated', subscription);
            return () => ipcRenderer.removeListener('settings-updated', subscription);
        },

        // ⭐ MODIFIED: APIs for Analytics Data (now accepts scriptName)
        getMqttAnalyticsData: async (profileName, topic, scriptName) => {
            return ipcRenderer.invoke('get-mqtt-analytics-data', { profileName, topic, scriptName });
        },
        onMqttAnalyticsDataUpdated: (callback) => {
            // Support both legacy "mqtt-analytics-data-updated" and new "mqtt-new-analytics-data-point" channels.
            const fullSubscription = (event, data) => {
                console.log('[preload.js] Received mqtt-analytics-data-updated (full dataset) event.');
                callback(data);
            };
            const pointSubscription = (event, payload) => {
                console.log('[preload.js] Received mqtt-new-analytics-data-point (single point) event.');
                // Normalize payload to a common shape: { key, dataPoint }
                callback(payload);
            };

            ipcRenderer.on('mqtt-analytics-data-updated', fullSubscription);
            ipcRenderer.on('mqtt-new-analytics-data-point', pointSubscription);

            return () => {
                ipcRenderer.removeListener('mqtt-analytics-data-updated', fullSubscription);
                ipcRenderer.removeListener('mqtt-new-analytics-data-point', pointSubscription);
            };
        },
        // ⭐ NEW: APIs for Analytics Plot Persistence (retained from previous version)
        getAnalyticsPlots: () => ipcRenderer.invoke('get-analytics-plots'),
        saveAnalyticsPlots: (plots) => ipcRenderer.invoke('save-analytics-plots', plots),


        // Serial Port (COM Port) APIs - ⭐ ALIGNED NAMING
        listSerialPorts: async () => ipcRenderer.invoke('serial-list-ports'),
        openSerialPort: (options) => ipcRenderer.send('serial-open-port', options),
        closeSerialPort: () => ipcRenderer.send('serial-close-port'),
        writeToSerialPort: (data) => ipcRenderer.send('serial-write-data', data),

        getSerialPortStatus: async () => ipcRenderer.invoke('serial-get-status'),
        serialSetMqttBridgeConfig: (config) => ipcRenderer.send('serial-set-mqtt-bridge-config', config),

        // APIs for persisting last used serial port config
        getLastSerialConfig: async () => ipcRenderer.invoke('get-last-serial-config'),
        saveLastSerialConfig: (config) => ipcRenderer.send('save-last-serial-config', config),

        serialPublishMqtt: (publishData) => ipcRenderer.send('serial-publish-mqtt', publishData),
        mqttSendToSerial: (subscribeOptions) => ipcRenderer.send('mqtt-send-to-serial', subscribeOptions),

        // Listeners for serial port events
        onSerialData: (callback) => {
            const subscription = (event, data) => callback(data);
            ipcRenderer.on('serial-data', subscription);
            return () => ipcRenderer.removeListener('serial-data', subscription);
        },
        onSerialError: (callback) => {
            const subscription = (event, error) => callback(error);
            ipcRenderer.on('serial-error', subscription);
            return () => ipcRenderer.removeListener('serial-error', subscription);
        },
        onSerialStatusChange: (callback) => {
            const subscription = (event, status, message, path) => callback(status, message, path);
            ipcRenderer.on('serial-status-change', subscription);
            return () => ipcRenderer.removeListener('serial-status-change', subscription);
        },
        getUserSettings: () => ipcRenderer.invoke('get-user-settings'),
        saveUserSettings: (settings) => ipcRenderer.invoke('save-user-settings', settings),
        // Unified user-settings save (adapter to the shared handler)
        saveSettingsUser: (settings) => ipcRenderer.invoke('save-settings-user', settings),
        getAppVersion: () => ipcRenderer.invoke('get-app-version'),
        getPlatformInfo: () => ipcRenderer.invoke('get-platform-info'),
        getSettings: () => ipcRenderer.invoke('settings:get'),
        saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
        clearAllPersistedMessages: () => ipcRenderer.invoke('history:clear-messages'),

        // ⭐ NEW: AI Service IPC wrappers
        suggestTopic: async (profileName) => {
            return ipcRenderer.invoke('ai:suggest-topic', profileName);
        },
        suggestPayload: async (topic, profileName, historicalDataSample = []) => {
            return ipcRenderer.invoke('ai:suggest-payload', { topic, profileName, historicalDataSample });
        },
        chat: async (conversationHistory = []) => {
            return ipcRenderer.invoke('ai:chat', conversationHistory);
        },
        // ⭐ NEW: AI Conversation History Persistence
        getAiConversationHistory: async () => {
            return ipcRenderer.invoke('ai:get-conversation-history');
        },
        saveAiConversationHistory: (history) => {
            ipcRenderer.send('ai:save-conversation-history', history);
        },
        clearAiConversationHistory: () => {
            ipcRenderer.send('ai:clear-conversation-history');
        },
        onAiConversationHistoryCleared: (callback) => {
            const subscription = (event) => {
                console.log('[preload.js] Received ai-conversation-history-cleared event.');
                callback();
            };
            ipcRenderer.on('ai-conversation-history-cleared', subscription);
            return () => ipcRenderer.removeListener('ai-conversation-history-cleared', subscription);
        },
        
        // Generic 'on' method for ipcRenderer (unrestricted listener)
        on: (channel, callback) => {
            const subscription = (event, ...args) => callback(...args);
            ipcRenderer.on(channel, subscription);
            return () => ipcRenderer.removeListener(channel, subscription);
        },

        // ⭐ NEW: Plugin Management APIs (renderer -> main)
        plugin: {
            list: async () => ipcRenderer.invoke('plugin:list'),
            install: async (sourcePath) => ipcRenderer.invoke('plugin:install', sourcePath),
            toggle: async (pluginId, enabled) => ipcRenderer.invoke('plugin:toggle', pluginId, enabled),
            uninstall: async (pluginId) => ipcRenderer.invoke('plugin:uninstall', pluginId),
            saveConfig: async (pluginId, config) => ipcRenderer.invoke('plugin:save-config', pluginId, config),
            debugStatus: async () => ipcRenderer.invoke('plugin:debug-status'),
        },

        // ⭐ NEW: Open External Links in Browser
        openExternal: (url) => {
            ipcRenderer.send('open-external-link', url);
        },

        // ⭐ NEW: Auto-Update APIs
        update: {
            checkForUpdates: () => {
                ipcRenderer.send('update:check-for-updates');
            },
            installAndRestart: () => {
                ipcRenderer.send('update:install-and-restart');
            },
            onUpdateAvailable: (callback) => {
                const subscription = (event, info) => {
                    console.log('[preload.js] Received update-available event. Version:', info.version);
                    callback(info);
                };
                ipcRenderer.on('update-available', subscription);
                return () => ipcRenderer.removeListener('update-available', subscription);
            },
            onUpdateDownloaded: (callback) => {
                const subscription = (event, info) => {
                    console.log('[preload.js] Received update-downloaded event. Version:', info.version);
                    callback(info);
                };
                ipcRenderer.on('update-downloaded', subscription);
                return () => ipcRenderer.removeListener('update-downloaded', subscription);
            },
            onUpdateError: (callback) => {
                const subscription = (event, error) => {
                    console.log('[preload.js] Received update-error event:', error.message);
                    callback(error);
                };
                ipcRenderer.on('update-error', subscription);
                return () => ipcRenderer.removeListener('update-error', subscription);
            },
            onUpdateNotAvailable: (callback) => {
                const subscription = (event, info) => {
                    console.log('[preload.js] Received update-not-available event');
                    callback(info);
                };
                ipcRenderer.on('update-not-available', subscription);
                return () => ipcRenderer.removeListener('update-not-available', subscription);
            },
        },

        // ⭐ NEW: System Logs API - Forward main process logs to DevTools
        systemLogs: {
            onMainProcessLog: (callback) => {
                const subscription = (_event, logEntry) => {
                    // Log to DevTools console for visibility
                    if (logEntry.level === 'error') {
                        console.error('[Main]', ...logEntry.args);
                    } else if (logEntry.level === 'warn') {
                        console.warn('[Main]', ...logEntry.args);
                    } else {
                        console.log('[Main]', ...logEntry.args);
                    }
                    callback(logEntry);
                };
                ipcRenderer.on('main-process-log', subscription);
                return () => ipcRenderer.removeListener('main-process-log', subscription);
            },
            getRecentLogs: async (limit = 50) => {
                return ipcRenderer.invoke('system-logs:get-recent', limit);
            }
        },

        // ⭐ NEW: License Management API
        license: {
            check: () => ipcRenderer.invoke('license:check'),
            activate: (licenseKey) => ipcRenderer.invoke('license:activate', licenseKey),
            deactivate: () => ipcRenderer.invoke('license:deactivate'),
            getInfo: () => ipcRenderer.invoke('license:get-info'),
            getMachineId: () => ipcRenderer.invoke('license:get-machine-id'),
        },
    });
    console.log('--- preload.js: window.api successfully exposed ---');
} catch (error) {
    console.error('--- preload.js ERROR: Failed to expose API ---', error);
}
