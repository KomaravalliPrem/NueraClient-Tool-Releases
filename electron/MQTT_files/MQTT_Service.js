// MQTT_Service.js - MODIFIED for Analytics Integration and comprehensive features

import mqtt from 'mqtt';
import fs from 'fs';
import path from 'path';
let keytar = null;
try {
    // Optional dependency, may fail to load in some environments
    // eslint-disable-next-line import/no-extraneous-dependencies
    keytar = await import('keytar').then(m => m.default || m).catch(() => null);
} catch (e) {
    keytar = null;
}
import { mqttDefaults } from './mqttDefaults.js';

// Define the MQTTService class
class MQTTService {
    /**
     * @param {Electron.WebContents} webContents - The webContents object from the main window for IPC communication.
     * @param {function} handleIncomingMqttMessageCallback - Callback function from main.js to handle incoming messages (including analytics processing).
     * @param {ElectronStore} store - The Electron Store instance for persisting data.
     * @param {function} systemLogger - The logging function for the system log. ⭐ NEW PARAMETER
     */
    constructor(webContents, handleIncomingMqttMessageCallback, store,systemLogger) {
        this.webContents = webContents;
        // ⭐ MODIFIED: Use the passed callback for message processing (from main.js)
        this.handleIncomingMqttMessageCallback = handleIncomingMqttMessageCallback; 
        this.store = store; // ⭐ NEW: Store instance injected
        this.systemLogger = systemLogger; // ⭐ STORED LOGGER
        this.userSettings = this.store.get('userSettings', {}); // ⭐ NEW: Get user settings including autoResubscribe
    // Initialize globalSettings merged with hard-coded mqttDefaults so we always have a full baseline
    const storedSettings = this.store.get('settings', {})?.mqtt || {};
    this.globalSettings = { ...mqttDefaults, ...(storedSettings || {}) };
        // Add a log to confirm the callback is received
        console.log(`[MQTTService] Constructor: handleIncomingMqttMessageCallback is ${typeof handleIncomingMqttMessageCallback === 'function' ? 'a function' : 'NOT a function'}`);

        // Map to store active MQTT client instances.
        // Key: profileName (string) -> this is now the primary key as a profile represents a single connection instance, Value: mqttClient instance
        this.clients = new Map();

        // Map to store metadata for active connections, including the actual unique clientId used.
        // Key: profileName (string), Value: { clientId: string, connectionOptions: Object }
        this.connectedClientInfoMap = new Map();

        // This will store the full list of connection profiles from Electron Store.
        // It's used to retrieve full connection options by profile name if needed within service.
        this.allConnections = []; // This will be set by setConnections method

        // Map to store active subscriptions by profile name
        // Key: profileName (string), Value: Map<topic (string), { qos: number, options: Object }>
        this.subscriptionsByProfile = new Map();

        // Ensure store is initialized with default structures (redundant if main.js does it, but safe)
        this.store.set('mqttConnections', this.store.get('mqttConnections', []));
        this.store.set('mqttSubscriptions', this.store.get('mqttSubscriptions', []));
        this.store.set('mqttMessages', this.store.get('mqttMessages', {}));
        this.store.set('mqttAnalyticsData', this.store.get('mqttAnalyticsData', {})); // ⭐ Ensure analytics data is initialized
        this.store.set('mqttScripts', this.store.get('mqttScripts', [])); // Ensure scripts are initialized

        console.log("MQTTService instance created.");
    }

    // Helper to get password from keytar or fallback to store
    async _getCredential(service, account, fallback) {
        try {
            if (keytar && typeof keytar.getPassword === 'function') {
                const pw = await keytar.getPassword(service, account);
                if (pw) return pw;
            }
        } catch (e) {
            console.warn('[MQTTService] keytar getPassword failed:', e);
        }
        return fallback;
    }

    /**
     * Apply global mqtt settings at runtime (called by main when settings are saved).
     * @param {Object} mqttSettings
     */
    applyGlobalSettings(mqttSettings) {
        try {
            // Merge provided runtime settings over the mqttDefaults to ensure full baseline
            const persisted = this.store.get('settings', {})?.mqtt || {};
            this.globalSettings = { ...mqttDefaults, ...(persisted || {}), ...(mqttSettings || {}) };
            console.log('[MQTTService] Applied global MQTT settings at runtime:', this.globalSettings);
        } catch (e) {
            console.warn('[MQTTService] Failed to apply global settings:', e);
        }
    }

    /**
     * Update user settings (called by main when user settings are saved).
     * ⭐ NEW METHOD: Allows runtime update of autoResubscribe setting
     * @param {Object} userSettings
     */
    setUserSettings(userSettings) {
        try {
            this.userSettings = userSettings || {};
            console.log('[MQTTService] Updated user settings. autoResubscribe:', this.userSettings.autoResubscribe);
        } catch (e) {
            console.warn('[MQTTService] Failed to update user settings:', e);
        }
    }
    setConnections(connections) {
        this.allConnections = connections;
        console.log("MQTTService: All connections list updated locally.");
    }

    /**
     * Sends MQTT connection status updates to the renderer process.
     * @param {string} status - 'success', 'error', 'closed', 'disconnected', 'reconnecting'
     * @param {string} message - A descriptive message for the status.
     * @param {string|null} clientId - The unique client ID associated with the status.
     * @param {string} profileName - The name of the connection profile.
     */
    sendStatusToRenderer(status, message, clientId, profileName) {
        if (this.webContents && !this.webContents.isDestroyed()) {
            console.log(`[MQTT_Service.js] Sending status: ${status} - ${message} | Client ID: ${clientId} | Profile: ${profileName}`);
            this.webContents.send('mqtt-connect-status', status, message, clientId, profileName);
        } else {
            console.warn("webContents not initialized or destroyed in MQTT Service. Cannot send connection status to renderer.");
        }
    }

    /**
     * Sends MQTT subscription status updates to the renderer process.
     * This is separate from connection status to avoid flooding connection logs with subscribe/unsubscribe events.
     * @param {string} status - 'success', 'error', 'info' for subscription.
     * @param {string} message - A descriptive message.
     * @param {string} profileName - The name of the connection profile.
     * @param {string} topic - The topic involved in the subscription event.
     */
    sendSubscriptionStatusToRenderer(status, message, profileName, topic) {
        if (this.webContents && !this.webContents.isDestroyed()) {
            console.log(`[MQTT_Service.js] Sending subscription status: ${status} - ${message} | Profile: ${profileName} | Topic: ${topic}`);
            this.webContents.send('mqtt-subscription-status', status, message, profileName, topic);
        } else {
            console.warn("webContents not initialized or destroyed in MQTT Service. Cannot send subscription status to renderer.");
        }
    }

    /**
     * Calls the callback function provided by main.js to handle message persistence and forwarding.
     * ⭐ MODIFIED: This method is now async because the callback (handleIncomingMqttMessage) is async.
     * @param {Object} messageData - The message object to send.
     */
    async sendMessageToMain(messageData) {
        console.log(`[MQTT_Service.js] Preparing to call main.js callback.`); // New debug log
        if (this.handleIncomingMqttMessageCallback && typeof this.handleIncomingMqttMessageCallback === 'function') {
            console.log(`[MQTT_Service.js] Calling main.js callback for message: Topic: ${messageData.topic}, Format: ${messageData.format}`);
            // ⭐ AWAIT the callback as it might perform async operations (like script execution)
            await this.handleIncomingMqttMessageCallback(messageData); 
        } else {
            console.warn("handleIncomingMqttMessageCallback not defined or not a function in MQTT Service. Cannot send message to main.");
        }
    }

    async connect(profileOptions) {
        const profileName = profileOptions.name;

        // Guard: if a client for this profile is already connected with the same options, skip reconnect
        const existingMetadata = this.connectedClientInfoMap.get(profileName);
        const existingClient = this.clients.get(profileName);
        try {
            if (existingClient && existingClient.connected && existingMetadata && existingMetadata.connectionOptions) {
                // Simple deep-equality check for connection options to avoid unnecessary reconnects
                const prevOptions = JSON.stringify(existingMetadata.connectionOptions || {});
                const newOptions = JSON.stringify(profileOptions || {});
                if (prevOptions === newOptions) {
                    console.log(`MQTTService: Connect called for profile '${profileName}' but an identical connected client already exists. Skipping.`);
                    return; // Nothing to do
                }
            }
        } catch (e) {
            // If JSON.stringify fails for some reason, continue with the connect attempt
            console.warn('MQTTService: Failed to compare existing connection options, proceeding with connect.', e);
        }

        // If the user explicitly provided a clientId in the profile, use it verbatim.
        // Otherwise generate a base and append profileName + random suffix to ensure uniqueness.
        const hasUserClientId = profileOptions.clientId && String(profileOptions.clientId).trim() !== '';
        const baseClientId = hasUserClientId ? String(profileOptions.clientId).trim() : (profileOptions.clientId || 'mqttx');
        let uniqueClientId;
        if (hasUserClientId) {
            // If user provided a clientId, prefer to use it verbatim — but first check whether the same clientId
            // is already in use by another active client. If it is, we *must* avoid causing a broker collision
            // (which would disconnect the other client). In that case we append a short suffix to guarantee
            // uniqueness and log a clear warning.
            const duplicate = [...this.connectedClientInfoMap.values()].find(m => m.clientId === baseClientId && m.profileName !== profileName);
            if (duplicate) {
                console.warn(`[MQTT_Service.js] User-provided clientId "${baseClientId}" is already in use by profile "${duplicate.profileName}". Appending suffix to avoid broker disconnect.`);
                uniqueClientId = `${baseClientId}_${profileName}_${Math.random().toString(16).substr(2, 8)}`;
            } else {
                uniqueClientId = baseClientId; // Safe to use verbatim
            }
        } else {
            // Only append profileName and random suffix when we generate the ID ourselves
            uniqueClientId = `${baseClientId}_${profileName}_${Math.random().toString(16).substr(2, 8)}`;
        }

        // If a client for this profile name already exists, disconnect it first
        if (this.clients.has(profileName)) {
            console.log(`Warning: A client for profile '${profileName}' already exists. Disconnecting old instance.`);
            const existingClient = this.clients.get(profileName);
            await new Promise(resolve => {
                existingClient.end(true, () => { // Force close the old client
                    console.log(`Old client for profile '${profileName}' ended.`);
                    this.clients.delete(profileName);
                    this.connectedClientInfoMap.delete(profileName);
                    this.subscriptionsByProfile.delete(profileName); // Clear subscriptions for the old client
                    resolve();
                });
            });
        }

        const protocol = profileOptions.useTLS ? 'mqtts' : 'mqtt';
        const url = `${protocol}://${profileOptions.host}:${profileOptions.port}`;

        // Resolve global/default settings (from runtime-applied globalSettings or persisted store)
        const storedSettings = this.store.get('settings', {})?.mqtt || {};
        const global = this.globalSettings || storedSettings || {};

        // Helper: consider empty string as not provided. Accept numeric strings too.
        const isValidNumber = (v) => v !== '' && v !== null && v !== undefined && !Number.isNaN(Number(v));

        const resolvedKeepAlive = isValidNumber(profileOptions.keepAlive)
            ? Number(profileOptions.keepAlive)
            : (isValidNumber(global.keepAlive) ? Number(global.keepAlive) : 60);

        const resolvedConnectTimeoutSec = isValidNumber(profileOptions.connectTimeout)
            ? Number(profileOptions.connectTimeout)
            : (isValidNumber(global.defaultTimeout) ? Number(global.defaultTimeout) : 30);

        const resolvedAutoReconnect = (profileOptions.autoReconnect === true || profileOptions.autoReconnect === false)
            ? Boolean(profileOptions.autoReconnect)
            : (global.autoReconnect !== undefined ? Boolean(global.autoReconnect) : true);

        // reconnectPeriod in profile is milliseconds; global.reconnectInterval may be in seconds.
        let resolvedReconnectPeriod = 0;
        if (resolvedAutoReconnect) {
            if (isValidNumber(profileOptions.reconnectPeriod)) {
                resolvedReconnectPeriod = Number(profileOptions.reconnectPeriod);
            } else if (isValidNumber(global.reconnectInterval)) {
                resolvedReconnectPeriod = Number(global.reconnectInterval) * 1000;
            } else {
                resolvedReconnectPeriod = 4000;
            }
        } else {
            resolvedReconnectPeriod = 0;
        }

        const resolvedProtocolVersion = parseFloat(profileOptions.mqttVersion) === 5 ? 5 : 4;

        let resolvedPassword = undefined;
        try {
            resolvedPassword = await this._getCredential('MQTT_View', `mqtt:${profileName}:password`, profileOptions.password);
        } catch (e) {
            resolvedPassword = profileOptions.password;
        }

        const clientOpts = {
            clientId: uniqueClientId, // Use the dynamically generated unique client ID
            username: profileOptions.username || undefined,
            // Prefer keytar-stored password if available, fallback to stored plaintext
            password: resolvedPassword || (profileOptions.password || undefined),
            clean: profileOptions.cleanStart,
            keepalive: resolvedKeepAlive,
            connectTimeout: (resolvedConnectTimeoutSec || 30) * 1000, // convert seconds to ms
            reconnectPeriod: resolvedReconnectPeriod,
            protocolVersion: resolvedProtocolVersion,
            properties: {},
        };

        // Add MQTT 5.0 properties
        if (clientOpts.protocolVersion === 5) {
            if (!profileOptions.cleanStart) {
                clientOpts.properties.sessionExpiryInterval = profileOptions.sessionExpiryInterval;
            }
            // Check for empty string/null/undefined before parsing and assigning
            if (profileOptions.receiveMaximum !== "" && profileOptions.receiveMaximum !== undefined && profileOptions.receiveMaximum !== null) {
                clientOpts.properties.receiveMaximum = parseInt(profileOptions.receiveMaximum, 10);
            }
            if (profileOptions.maxPacketSize !== "" && profileOptions.maxPacketSize !== undefined && profileOptions.maxPacketSize !== null) {
                clientOpts.properties.maximumPacketSize = parseInt(profileOptions.maxPacketSize, 10);
            }
            if (profileOptions.topicAliasMax !== "" && profileOptions.topicAliasMax !== undefined && profileOptions.topicAliasMax !== null) {
                clientOpts.properties.topicAliasMaximum = parseInt(profileOptions.topicAliasMax, 10);
            }
            if (profileOptions.requestResponseInfo) {
                clientOpts.properties.requestResponseInformation = profileOptions.requestResponseInfo;
            }
            if (profileOptions.requestProblemInfo) {
                clientOpts.properties.requestProblemInformation = profileOptions.requestProblemInfo;
            }
            // User properties: convert array of {key, value} objects to array of [key, value] arrays
            if (profileOptions.userProperties && Array.isArray(profileOptions.userProperties) && profileOptions.userProperties.length > 0) {
                clientOpts.properties.userProperties = profileOptions.userProperties.filter(p => p.key).map(p => [p.key, p.value]);
            }

            // Will message properties for MQTT 5.0
            if (profileOptions.willTopic) {
                clientOpts.will = {
                    topic: profileOptions.willTopic,
                    payload: profileOptions.willPayload || '',
                    qos: parseInt(profileOptions.willQoS, 10),
                    retain: profileOptions.willRetain,
                    properties: {},
                };
                if (profileOptions.willDelayInterval !== "" && profileOptions.willDelayInterval !== undefined && profileOptions.willDelayInterval !== null) {
                    clientOpts.will.properties.willDelayInterval = parseInt(profileOptions.willDelayInterval, 10);
                }
                if (profileOptions.messageExpiryInterval !== "" && profileOptions.willDelayInterval !== undefined && profileOptions.messageExpiryInterval !== null) {
                    clientOpts.will.properties.messageExpiryInterval = parseInt(profileOptions.messageExpiryInterval, 10);
                }
                if (profileOptions.contentType) {
                    clientOpts.will.properties.contentType = profileOptions.contentType;
                }
                if (profileOptions.responseTopic) {
                    clientOpts.will.properties.responseTopic = profileOptions.responseTopic;
                }
                if (profileOptions.correlationData) {
                    clientOpts.will.properties.correlationData = Buffer.from(profileOptions.correlationData, 'utf8');
                }
                if (profileOptions.payloadFormat) {
                    clientOpts.will.properties.payloadFormatIndicator = profileOptions.payloadFormat ? 1 : 0;
                }
            }
        }

        // Handle TLS/SSL options
        if (profileOptions.useTLS) {
            clientOpts.rejectUnauthorized = profileOptions.sslSecure;
            try {
                // Read CA file if provided and certificateType is not 'None'
                if (profileOptions.caFile && profileOptions.certificateType !== 'None') {
                    clientOpts.ca = fs.readFileSync(path.resolve(profileOptions.caFile));
                }
                // Read client cert/key only if certificateType is 'Self'
                if (profileOptions.certificateType === 'Self') {
                    if (profileOptions.clientCertFile) {
                        clientOpts.cert = fs.readFileSync(path.resolve(profileOptions.clientCertFile));
                    }
                    if (profileOptions.clientKeyFile) {
                        clientOpts.key = fs.readFileSync(path.resolve(profileOptions.clientKeyFile));
                    }
                }
            } catch (certError) {
                console.error(`Error reading certificate files for profile ${profileName}:`, certError);
                this.sendStatusToRenderer('error', `Failed to read certificate files for ${profileName}: ${certError.message}`, uniqueClientId, profileName);
                this.systemLogger(profileName, 'error', 
                    `Failed to read certificate files: ${certError.message}`, 
                    `Path error or file content issue.`);
                return;
            }
            // ALPN handling
            if (profileOptions.alpn) {
                clientOpts.alpn = [profileOptions.alpn];
            }
        }

    const clientIdSource = hasUserClientId ? 'user-provided' : 'generated';
    console.log(`Attempting to connect to MQTT broker: ${url} using profile '${profileName}' with ${clientIdSource} client ID: ${uniqueClientId}`);
    console.log("MQTT Client Options for new connection:", clientOpts);

        try {
            console.log(`Creating MQTT client with URL: ${url}`);
            console.log(`TLS Configuration - UseTLS: ${profileOptions.useTLS}, SSLSecure: ${profileOptions.sslSecure}`);
            console.log(`Certificate Type: ${profileOptions.certificateType}`);
            console.log(`CA File: ${profileOptions.caFile ? 'Present' : 'Not provided'}`);
            console.log(`Client Cert: ${profileOptions.clientCertFile ? 'Present' : 'Not provided'}`);
            console.log(`Client Key: ${profileOptions.clientKeyFile ? 'Present' : 'Not provided'}`);
            console.log(`AWS IoT Troubleshooting - Check: 1) IoT Policy allows iot:Connect 2) Certificate is active 3) Client ID is unique`);
            
            const newClient = mqtt.connect(url, clientOpts);
            
            console.log(`MQTT client created successfully for ${profileName}`);
            console.log(`Client state - Connected: ${newClient.connected}, Connecting: ${newClient.connecting}`);
            console.log(`Monitoring for immediate disconnection (common AWS IoT auth issue)...`);
            
            // Immediate state check
            setTimeout(() => {
                console.log(`[DEBUG] Client state after 100ms - Connected: ${newClient.connected}, Connecting: ${newClient.connecting}`);
            }, 100);
            
            setTimeout(() => {
                console.log(`[DEBUG] Client state after 1000ms - Connected: ${newClient.connected}, Connecting: ${newClient.connecting}`);
            }, 1000);

            // Store the new client instance and its metadata keyed by profileName
            this.clients.set(profileName, newClient);
            this.connectedClientInfoMap.set(profileName, {
                clientId: uniqueClientId, // Store the actual unique client ID here
                profileName: profileName, // Redundant but explicit
                connectionOptions: profileOptions, // Store full options for future reference
            });
            this.subscriptionsByProfile.set(profileName, new Map()); // Initialize subscriptions for this profile

            // Set up event listeners for this specific MQTT client
            console.log(`[DEBUG] Setting up event listeners for ${uniqueClientId}...`);
            newClient.on('connect', (connack) => {
                console.log(`[EVENT] MQTT Client ${uniqueClientId} Connected to ${url}`);
                console.log(`[EVENT] Connection acknowledgment:`, connack);
                console.log(`[EVENT] Client state after connect - Connected: ${newClient.connected}, Options:`, {
                    clientId: newClient.options.clientId,
                    keepalive: newClient.options.keepalive,
                    protocolVersion: newClient.options.protocolVersion
                });
                console.log(`[EVENT] AWS IoT Connection Success - Session Present: ${connack?.sessionPresent}, Return Code: ${connack?.returnCode}`);
                
                this.sendStatusToRenderer('success', `Successfully connected to ${profileOptions.host}:${profileOptions.port}`, uniqueClientId, profileName);
                this.systemLogger(profileName, 'success', 
                `Client connected successfully to ${url}`, 
                `Client ID: ${uniqueClientId}, Session Present: ${connack?.sessionPresent}`);
                
                // ⭐ NEW: Re-subscribe to persisted subscriptions only if autoResubscribe is enabled
                console.log('[MQTTService] On Connect Handler - Current userSettings:', this.userSettings); // ⭐ DEBUG
                const shouldAutoResubscribe = this.userSettings?.autoResubscribe !== false; // Default to true if not explicitly false
                console.log('[MQTTService] shouldAutoResubscribe evaluated to:', shouldAutoResubscribe); // ⭐ DEBUG
                console.log('[MQTTService] autoResubscribe value from settings:', this.userSettings?.autoResubscribe); // ⭐ DEBUG
                
                if (shouldAutoResubscribe) {
                    const persistedSubscriptions = this.store.get('mqttSubscriptions', []);
                    const profileSubscriptions = persistedSubscriptions.filter(sub => sub.profileName === profileName);
                    console.log(`[MQTTService] Auto-resubscribe ENABLED - Resubscribing to ${profileSubscriptions.length} topic(s)...`); // ⭐ ENHANCED LOG
                    profileSubscriptions.forEach(sub => {
                        this.subscribe(profileName, sub.topic, sub.qos);
                    });
                    console.log(`[MQTTService] Auto-resubscribe enabled: Re-subscribed to ${profileSubscriptions.length} topic(s)`);
                } else {
                    console.log(`[MQTTService] Auto-resubscribe DISABLED - Skipping automatic re-subscription`); // ⭐ ENHANCED LOG
                }
            });

            newClient.on('reconnect', () => {
                console.log(`MQTT Client ${uniqueClientId} Reconnecting...`);
                // Check if autoReconnect is enabled for this profile
                if (this.connectedClientInfoMap.get(profileName)?.connectionOptions.autoReconnect) {
                    this.sendStatusToRenderer('reconnecting', `MQTT client reconnecting for profile '${profileName}' (${uniqueClientId})...`, uniqueClientId, profileName);
                }
                this.systemLogger(profileName, 'info', 
                    `Attempting to reconnect...`, 
                    `Broker: ${url}`);
            });

            newClient.on('close', (hadError) => {
                console.log(`[EVENT] MQTT Client ${uniqueClientId} Disconnected (close event). Had Error: ${hadError}`);
                console.log(`[EVENT] Connection state - Connected: ${newClient.connected}, Reconnecting: ${newClient.reconnecting}`);
                console.log(`[EVENT] Connection options - AutoReconnect: ${clientOpts.reconnectPeriod > 0}, ReconnectPeriod: ${clientOpts.reconnectPeriod}ms`);
                console.log(`[EVENT] Close reason analysis - Immediate close after connect suggests: Authentication failure, Policy restriction, or Certificate mismatch`);
                
                this.systemLogger(profileName, 'warning', 
                `Connection closed for profile ${profileName}. Had Error: ${hadError}`, 
                `Client ID: ${uniqueClientId}. Possible causes: AWS IoT policy restrictions, certificate issues, or client ID conflicts`);
                
                const metadata = this.connectedClientInfoMap.get(profileName);
                const autoReconnect = metadata?.connectionOptions?.autoReconnect;

                // Only clean up if autoReconnect is false or metadata is already gone (meaning explicit disconnect)
                if (!autoReconnect || !metadata) {
                    this.sendStatusToRenderer('closed', `MQTT connection for profile '${profileName}' closed. Check AWS IoT policies and certificates.`, uniqueClientId, profileName);
                    this.clients.delete(profileName); // Remove client
                    this.connectedClientInfoMap.delete(profileName); // Remove metadata
                    this.subscriptionsByProfile.delete(profileName); // Remove subscriptions
                    console.log(`Client ${uniqueClientId} for profile '${profileName}' fully cleaned up.`);
                    this.systemLogger(profileName, 'success', 
                `Connection completely closed for profile ${profileName}`, 
                `Client ID: ${uniqueClientId}.`);
                } else {
                    // If autoReconnect is true, this 'close' event is part of the reconnection cycle.
                    // Do NOT delete the client or metadata, just send status.
                    this.sendStatusToRenderer('closed', `MQTT connection for profile '${profileName}' temporarily closed (reconnecting).`, uniqueClientId, profileName);
                    console.log(`Client ${uniqueClientId} for profile '${profileName}' closed, but auto-reconnect is enabled. Client remains tracked.`);
                }
            });

            newClient.on('error', (error) => {
                console.error(`[EVENT] MQTT Client ${uniqueClientId} Error:`, error);
                console.error(`[EVENT] Error Code: ${error.code}, Error Name: ${error.name}`);
                console.error(`[EVENT] Full Error Object:`, JSON.stringify(error, Object.getOwnPropertyNames(error)));
                
                // AWS IoT Core specific error analysis
                let errorAnalysis = '';
                let suggestedFix = '';
                
                if (error.code === 'ENOTFOUND') {
                    errorAnalysis = 'DNS resolution failed - check AWS IoT endpoint URL';
                    suggestedFix = 'Verify the AWS IoT endpoint format: xxxxxx-ats.iot.region.amazonaws.com';
                } else if (error.code === 'ECONNREFUSED') {
                    errorAnalysis = 'Connection refused - check port and firewall';
                    suggestedFix = 'Ensure port 8883 is open and accessible';
                } else if (error.code === 'CERT_UNTRUSTED' || error.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
                    errorAnalysis = 'Certificate validation failed - check CA certificate';
                    suggestedFix = 'Verify CA certificate is the correct Amazon Root CA 1';
                } else if (error.code === 'EPROTO' || error.message.includes('ssl') || error.message.includes('tls')) {
                    errorAnalysis = 'SSL/TLS protocol error - check certificate files and TLS settings';
                    suggestedFix = 'Verify certificate and private key match, and are in PEM format';
                } else if (error.message.includes('not authorized') || error.message.includes('forbidden')) {
                    errorAnalysis = 'AWS IoT authorization failed - check thing policy and certificates';
                    suggestedFix = 'Verify IoT policy allows iot:Connect, iot:Publish, iot:Subscribe actions';
                } else if (error.message.includes('identifier rejected')) {
                    errorAnalysis = 'Client ID rejected - may already be in use or invalid format';
                    suggestedFix = 'Use a unique client ID or check if another client is using the same ID';
                } else if (error.code === 'ETIMEDOUT') {
                    errorAnalysis = 'Connection timeout - network or firewall issue';
                    suggestedFix = 'Check internet connectivity and firewall rules for port 8883';
                } else if (error.code === 'EPIPE' || error.code === 'ECONNRESET') {
                    errorAnalysis = 'Connection reset by server - possible authentication issue';
                    suggestedFix = 'Verify certificates are valid and not expired';
                }
                
                console.log(`Error Analysis: ${errorAnalysis}`);
                console.log(`Suggested Fix: ${suggestedFix}`);
                
                this.systemLogger(profileName, 'error', 
                `Connection Error: ${error.message}`, 
                `Broker: ${url}. Code: ${error.code}. Analysis: ${errorAnalysis}. Fix: ${suggestedFix}`);
                
                const metadata = this.connectedClientInfoMap.get(profileName);
                const autoReconnect = metadata?.connectionOptions?.autoReconnect;

                // Handle error based on autoReconnect setting
                if (!autoReconnect) {
                    // If not auto-reconnecting, this is a terminal error.
                    const errorMsg = `MQTT connection error for profile '${profileName}': ${error.message} (${error.code || 'Unknown'})${errorAnalysis ? '. ' + errorAnalysis : ''}${suggestedFix ? '. ' + suggestedFix : ''}`;
                    this.sendStatusToRenderer('error', errorMsg, uniqueClientId, profileName);
                    if (newClient) {
                        newClient.end(true); // Force end to prevent any further attempts
                    }
                    this.clients.delete(profileName);
                    this.connectedClientInfoMap.delete(profileName);
                    this.subscriptionsByProfile.delete(profileName);
                    console.log(`Client ${uniqueClientId} for profile '${profileName}' ended and cleaned up due to error.`);
                } else {
                    // If auto-reconnecting, just inform and let the reconnect logic handle it.
                    this.sendStatusToRenderer('reconnecting', `MQTT connection problem for profile '${profileName}': ${error.message}. Attempting reconnect.`, uniqueClientId, profileName);
                    console.warn(`MQTT auto-reconnect error for profile '${profileName}' (${uniqueClientId}): ${error.message}. Attempting reconnect.`);
                }
            });

            newClient.on('offline', () => {
                console.log(`MQTT Client ${uniqueClientId} Offline (network connection lost).`);
                // Check if autoReconnect is enabled for this profile
                if (this.connectedClientInfoMap.get(profileName)?.connectionOptions.autoReconnect) {
                    this.sendStatusToRenderer('reconnecting', `MQTT client offline for profile '${profileName}' (${uniqueClientId})...`, uniqueClientId, profileName);
                }
                this.systemLogger(profileName, 'warning', 
                    `Client went offline (Network connection lost).`, 
                    `Broker: ${url}. Attempting reconnect if enabled.`);
            });

            newClient.on('message', async (topic, payloadBuffer, packet) => {
                console.log(`Client ${uniqueClientId} received message for profile '${profileName}' - Topic: ${topic}`);
                console.log(`Raw payload buffer length: ${payloadBuffer.length}`); // New debug log
                console.log(`Raw payload buffer (first 20 bytes): ${payloadBuffer.slice(0, 20).toString('hex')}`); // New debug log
                let messagePayloadString;
                let detectedFormat = 'Plain Text'; // Default format

                // First attempt to parse as JSON
                try {
                    const parsedJson = JSON.parse(payloadBuffer.toString());
                    // Handle any valid JSON: objects, arrays, primitives (number, string, boolean, null)
                    messagePayloadString = JSON.stringify(parsedJson, null, 2); // Pretty print JSON
                    detectedFormat = 'JSON';
                    console.log('Detected and parsed valid JSON format.');
                } catch (jsonError) {
                    // Not JSON, try UTF-8 text
                    const utf8String = payloadBuffer.toString('utf8');
                    
                    // Check for Unicode replacement character
                    const containsReplacementChar = utf8String.includes('\uFFFD');

                    if (containsReplacementChar) {
                        // Binary data, encode as Base64
                        messagePayloadString = payloadBuffer.toString('base64');
                        detectedFormat = 'Base64';
                        console.log(`Binary data detected, encoded as Base64. Sample: ${messagePayloadString.slice(0, 50)}...`);
                    } else {
                        // Valid UTF-8 text
                        messagePayloadString = utf8String;
                        detectedFormat = 'Plain Text';
                        console.log(`Detected plain text UTF-8 payload. Sample: ${messagePayloadString.slice(0, 50)}...`);
                        
                        // Check if it looks like XML (basic heuristic)
                        if (messagePayloadString.trim().startsWith('<') && messagePayloadString.trim().endsWith('>')) {
                            detectedFormat = 'XML';
                            console.log('Content appears to be XML.');
                        }
                    }


                }

                const messageData = {
                    profileName: profileName,
                    topic: topic,
                    payload: messagePayloadString, // This is now a string (UTF8, JSON string, Base64 encoded binary, or XML string)
                    qos: packet.qos,
                    retain: packet.retain,
                    timestamp: new Date().toISOString(),
                    format: detectedFormat, // Pass the detected format
                };
                console.log(`[MQTT_Service.js] Message prepared:`, messageData); // New debug log: What message is being sent
                // Call the main process callback to handle message processing and storage
                // Wrap in try/catch to avoid unhandled promise rejections from caller code
                try {
                    await this.handleIncomingMqttMessageCallback(messageData);
                } catch (callbackErr) {
                    console.error(`[MQTT_Service.js] Error in handleIncomingMqttMessageCallback for profile '${profileName}':`, callbackErr);
                    try {
                        this.systemLogger(profileName, 'error', `Message processing failed: ${callbackErr && callbackErr.message ? callbackErr.message : String(callbackErr)}`, `Topic: ${topic}`);
                    } catch (loggerErr) {
                        console.error('[MQTT_Service.js] Failed to log system error:', loggerErr);
                    }
                }
            });

        } catch (err) {
            console.error(`Failed to create MQTT client instance for profile '${profileName}' (${uniqueClientId}):`, err);
            this.sendStatusToRenderer('error', `Failed to connect to profile '${profileName}': ${err.message}`, uniqueClientId, profileName);
            // Ensure cleanup even on initial connection error
            this.clients.delete(profileName);
            this.connectedClientInfoMap.delete(profileName);
            this.subscriptionsByProfile.delete(profileName);
        }
    }

    disconnectClient(uniqueClientId) {
        // Find the profile name associated with the uniqueClientId
        let profileName = null;
        for (const [key, metadata] of this.connectedClientInfoMap.entries()) {
            if (metadata.clientId === uniqueClientId) {
                profileName = key; // The key in connectedClientInfoMap is the profileName
                break;
            }
        }

        if (profileName && this.clients.has(profileName)) {
            const client = this.clients.get(profileName);
            console.log(`Attempting to explicitly disconnect MQTT client: ${uniqueClientId} for profile: ${profileName}`);
            
            // Force end the client immediately and clean up state here
            client.end(true, () => { // passing true means force end immediately, no reconnect
                console.log(`MQTT client ${uniqueClientId} explicitly ended via disconnectClient callback.`);
                // Cleanup is now handled here, not solely by the 'close' event
                this.clients.delete(profileName);
                this.connectedClientInfoMap.delete(profileName);
                this.subscriptionsByProfile.delete(profileName);
                this.sendStatusToRenderer('closed', `Disconnected from ${profileName}.`, uniqueClientId, profileName);
                this.systemLogger(profileName, 'success', 
                    `Client disconnected successfully.`, 
                    `Client ID: ${uniqueClientId}`);
            });

        } else {
            console.log(`No active MQTT client to disconnect for ID: ${uniqueClientId}.`);
            const existingMetadata = this.connectedClientInfoMap.get(profileName);
            this.sendStatusToRenderer('disconnected', `No active connection found for ${existingMetadata?.profileName || 'Unknown Profile'}.`, uniqueClientId, existingMetadata?.profileName || 'Unknown');
        }
    }

    disconnectClientsByProfile(profileName) { // Renamed from disconnectClientsByProfileName
        console.log(`Disconnecting client for profile: ${profileName}`);
        const clientMetadata = this.connectedClientInfoMap.get(profileName);
        if (clientMetadata) {
            const uniqueClientId = clientMetadata.clientId;
            this.disconnectClient(uniqueClientId); // Use the individual client disconnect method
        } else {
            console.log(`No active client found for profile '${profileName}' to disconnect.`);
        }
    }

    /**
     * Retrieves information about currently connected MQTT clients.
     * @returns {Array<Object>} An array of objects, each containing info about a connected client.
     */
    getConnectedClientInfo() {
        const connectedInfo = [];
        this.connectedClientInfoMap.forEach((metadata, profileNameKey) => {
            const clientInstance = this.clients.get(profileNameKey);
            // Ensure clientInstance exists and is actually connected
            if (clientInstance && clientInstance.connected) {
                connectedInfo.push({
                    clientId: metadata.clientId,
                    profileName: metadata.profileName,
                    name: metadata.connectionOptions.name,
                    host: metadata.connectionOptions.host,
                    port: metadata.connectionOptions.port,
                    status: 'connected' // Explicitly add status
                });
            } else if (clientInstance && !clientInstance.connected && metadata.connectionOptions.autoReconnect) {
                // If client exists, is not connected, but autoReconnect is true, consider it "reconnecting"
                // and include it in the list to indicate its state to the UI.
                connectedInfo.push({
                    clientId: metadata.clientId,
                    profileName: metadata.profileName,
                    name: metadata.connectionOptions.name,
                    host: metadata.connectionOptions.host,
                    port: metadata.connectionOptions.port,
                    status: 'reconnecting' // Add a status field for the UI
                });
            }
        });
        return connectedInfo;
    }

    /**
     * Checks if an MQTT client for a given profile is currently connected.
     * @param {string} profileName - The name of the MQTT profile.
     * @returns {boolean} True if the client is connected, false otherwise.
     */
    isConnected(profileName) {
        const client = this.clients.get(profileName);
        return client && client.connected;
    }

    publish(profileName, topic, payload, qos, retain, format, numMessages = 1, delay = 0) {
        const client = this.clients.get(profileName);
        if (!client || !client.connected) {
            this.sendStatusToRenderer('error', `Cannot publish: Not connected to profile "${profileName}".`, null, profileName);
            console.error(`[MQTT_Service.js] Cannot publish: No active client for profile ${profileName}.`);
            this.systemLogger(profileName, 'warning', 
                `Publish failed: Client not connected.`, 
                `Topic: ${topic}`);
            return;
        }

        let messageBuffer;
        try {
            switch (format) {
                case 'JSON':
                    // Validate JSON. If invalid, it will throw an error caught below.
                    // mqtt.js expects a Buffer or string. We'll convert to Buffer.
                    messageBuffer = Buffer.from(JSON.stringify(JSON.parse(payload)), 'utf8');
                    break;
                case 'Base64':
                    messageBuffer = Buffer.from(payload, 'base64');
                    break;
                case 'Hex':
                    messageBuffer = Buffer.from(payload.replace(/\s/g, ''), 'hex'); // Remove spaces for hex
                    break;
                case 'Plain Text':
                default:
                    messageBuffer = Buffer.from(payload, 'utf8');
                    break;
            }
        } catch (e) {
            this.sendStatusToRenderer('error', `Error converting payload for "${profileName}": ${e.message}`, null, profileName);
            console.error(`[MQTT_Service.js] Error converting payload for profile ${profileName}:`, e);
            this.systemLogger(profileName, 'error', 
                `Payload conversion failed for format "${format}": ${e.message}`, 
                `Check payload content or format selection.`);
            return;
        }

        let messageCount = 0;
        const publishInterval = setInterval(() => {
            if (messageCount < numMessages) {
                client.publish(topic, messageBuffer, { qos, retain }, (err) => {
                    if (err) {
                        console.error(`MQTTService: Error publishing to ${topic} for ${profileName} (message ${messageCount + 1}/${numMessages}):`, err);
                        if (messageCount === 0 || err.message !== this.lastPublishError) {
                            this.sendStatusToRenderer('error', `Failed to publish to "${profileName}" on topic "${topic}": ${err.message}`, client.options.clientId, profileName);
                            this.systemLogger(profileName, 'error',
                                `Publish failed on topic "${topic}": ${err.message}`,
                                `Message: ${messageCount + 1}/${numMessages}. QOS: ${qos}.`);
                            this.lastPublishError = err.message;
                        }
                    } else {
                        console.log(`[MQTT_Service.js] Successfully published to "${topic}" for profile ${profileName} (message ${messageCount + 1}/${numMessages}).`);
                        this.lastPublishError = null; // Clear last error if successful
                        if (numMessages === 1) {
                            this.sendStatusToRenderer('success', JSON.stringify({ key: 'publishedToTopic', params: { topic, profile: profileName } }), client.options.clientId, profileName);
                            this.systemLogger(profileName, 'success', 
                                `Successfully published to topic "${topic}"`, 
                                `QOS: ${qos}. Retain: ${retain}.`);
                        } else if (messageCount + 1 < numMessages) {
                            this.sendStatusToRenderer('info', JSON.stringify({ key: 'publishingMultipleMessages', params: { count: messageCount + 1, total: numMessages, topic } }), client.options.clientId, profileName);
                            this.systemLogger(profileName, 'info', 
                                `Published message ${messageCount + 1}/${numMessages} to topic "${topic}"`,
                                `Delay: ${delay}ms. QOS: ${qos}.`);
                        }
                    }
                });
                messageCount++;
            } else {
                clearInterval(publishInterval);
                if (numMessages > 1) {
                    this.sendStatusToRenderer('success', JSON.stringify({ key: 'finishedPublishingMessages', params: { count: numMessages, topic } }), client.options.clientId, profileName);
                    this.systemLogger(profileName, 'success', 
                        `Finished sending ${numMessages} messages to topic "${topic}"`, 
                        `Last QOS: ${qos}. Total delay: ${numMessages * delay}ms.`);
                }
            }
        }, delay);
    }

    subscribe(profileName, topic, qos, options = {}) {
        const client = this.clients.get(profileName);
        if (!client || !client.connected) {
            this.sendSubscriptionStatusToRenderer('error', `Cannot subscribe: Not connected to profile "${profileName}".`, profileName, topic);
            console.error(`[MQTT_Service.js] Cannot subscribe: No active client for profile ${profileName}.`);
            this.systemLogger(profileName, 'warning', 
                `Subscription failed for topic "${topic}": Client is not connected.`, 
                `Attempted QoS: ${validQoS}.`);
            return;
        }

        // Ensure QoS has a valid value (0, 1, or 2), default to 0 if undefined or invalid
        const validQoS = (qos !== undefined && [0, 1, 2].includes(parseInt(qos, 10))) ? parseInt(qos, 10) : 0;
        const subscribeOptions = { qos: validQoS, ...options };

        client.subscribe(topic, subscribeOptions, (err, granted) => {
            if (err) {
                this.sendSubscriptionStatusToRenderer('error', `Failed to subscribe to "${topic}" for "${profileName}": ${err.message}`, profileName, topic);
                console.error(`[MQTT_Service.js] Failed to subscribe for profile ${profileName} to topic ${topic}:`, err);
                this.systemLogger(profileName, 'error', 
                    `Failed to subscribe to topic "${topic}": ${err.message}`, 
                    `Check topic permissions or broker availability.`);
            } else {
                // Store the subscription details
                let profileSubscriptions = this.subscriptionsByProfile.get(profileName);
                if (!profileSubscriptions) {
                    profileSubscriptions = new Map();
                    this.subscriptionsByProfile.set(profileName, profileSubscriptions);
                }
                // Determine resolved QoS: prefer the broker-granted QoS if provided, otherwise use the requested validQoS
                const resolvedQoS = (granted && granted[0] && typeof granted[0].qos === 'number') ? granted[0].qos : validQoS;
                profileSubscriptions.set(topic, { qos: resolvedQoS, options });
                this.sendSubscriptionStatusToRenderer('success', `Subscribed to "${topic}" (QoS ${resolvedQoS}) for "${profileName}".`, profileName, topic);
                console.log(`[MQTT_Service.js] Successfully subscribed to "${topic}" for profile ${profileName}. Granted:`, granted);
                this.systemLogger(profileName, 'success', 
                    `Subscribed to topic "${topic}" (QoS ${resolvedQoS})`, 
                    `Granted: ${granted.map(g => `QoS ${g.qos}`).join(', ')}`);

                // If this is not a bridge subscription (i.e., from the UI), save it to persistence
                if (!options.isBridge) {
                    const persistQoS = (granted && granted[0] && typeof granted[0].qos === 'number') ? granted[0].qos : resolvedQoS;
                    this.store.set('mqttSubscriptions', [
                        ...this.store.get('mqttSubscriptions', []).filter(s => !(s.profileName === profileName && s.topic === topic)),
                        { profileName, topic, qos: persistQoS }
                    ]);
                    if (this.webContents && !this.webContents.isDestroyed()) {
                        this.webContents.send('mqtt-subscription-added', { profileName, topic, qos: persistQoS });
                    } else {
                        console.warn(`[MQTT_Service.js] Skipping ipc send 'mqtt-subscription-added' because webContents is not available or destroyed. Payload: ${profileName}/${topic} QoS:${persistQoS}`);
                    }
                }
            }
        });
    }

    unsubscribe(profileName, topic) {
        const client = this.clients.get(profileName);
        if (!client || !client.connected) {
            this.sendSubscriptionStatusToRenderer('error', `Cannot unsubscribe: Not connected to profile "${profileName}".`, profileName, topic);
            console.error(`[MQTT_Service.js] Cannot unsubscribe: No active client for profile ${profileName}.`);
            this.systemLogger(profileName, 'warning', 
                `Unsubscribe failed for topic "${topic}": Client is not connected.`, 
                `Topic: ${topic}.`);
            return;
        }
        client.unsubscribe(topic, (err) => {
            if (err) {
                this.sendSubscriptionStatusToRenderer('error', `Failed to unsubscribe from "${topic}" for "${profileName}": ${err.message}`, profileName, topic);
                console.error(`[MQTT_Service.js] Failed to unsubscribe for profile ${profileName} from topic ${topic}:`, err);
                this.systemLogger(profileName, 'error', 
                    `Failed to unsubscribe from topic "${topic}": ${err.message}`, 
                    `Profile: ${profileName}.`);
            } else {
                // Remove the subscription from our internal map
                const profileSubscriptions = this.subscriptionsByProfile.get(profileName);
                if (profileSubscriptions) {
                    profileSubscriptions.delete(topic);
                    if (profileSubscriptions.size === 0) {
                        this.subscriptionsByProfile.delete(profileName); // Remove profile entry if no subscriptions left
                    }
                }
                this.sendSubscriptionStatusToRenderer('success', `Unsubscribed from "${topic}" for "${profileName}".`, profileName, topic);
                console.log(`[MQTT_Service.js] Successfully unsubscribed from "${topic}" for profile ${profileName}.`);
                this.systemLogger(profileName, 'success', 
                    `Unsubscribed successfully from topic "${topic}"`, 
                    `Profile: ${profileName}.`);

                if (this.webContents && !this.webContents.isDestroyed()) {
                    this.webContents.send('mqtt-subscription-removed', { profileName, topic });
                } else {
                    console.warn(`[MQTT_Service.js] Skipping ipc send 'mqtt-subscription-removed' because webContents is not available or destroyed. Payload: ${profileName}/${topic}`);
                }
            }
        });
    }

    getLiveSubscriptions() {
        const liveSubscriptions = [];
        this.subscriptionsByProfile.forEach((topicsMap, profileName) => {
            topicsMap.forEach((subDetails, topic) => {
                liveSubscriptions.push({
                    profileName,
                    topic,
                    qos: subDetails.qos,
                    ...subDetails.options // Include other subscription options
                });
            });
        });
        return liveSubscriptions;
    }

    disconnectAllClients() {
        this.clients.forEach((client, profileName) => {
            console.log(`[MQTT_Service.js] Disconnecting all clients: Ending client for profile '${profileName}'.`);
            client.end(true, () => {
                console.log(`[MQTT_Service.js] Client for profile '${profileName}' ended.`);
            });
        });
        this.clients.clear();
        this.connectedClientInfoMap.clear();
        this.subscriptionsByProfile.clear();
        console.log("[MQTT_Service.js] All MQTT clients disconnected and cleared.");
    }
}

// Export the class as the default export
export default MQTTService;
