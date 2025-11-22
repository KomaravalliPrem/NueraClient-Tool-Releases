import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import logger from '../utils/logger';

const translations = {
  English: {
     "dashboard": "Dashboard",
  "connections": "Connections",
  "subscribe": "Subscribe",
  "publish": "Publish",
  "analytics": "Analytics",
  "script": "Script",
  "log": "Log",
  "settings": "Settings",
  "profile": "Profile",
  "license": "License",
  "about": "About",
  "serialPort": "Serial Port",
  "aiSuggestions": "AI Suggestions",
  "plugins": "Plugins",
  "save": "Save",
  "cancel": "Cancel",
  "delete": "Delete",
  "edit": "Edit",
  "connect": "Connect",
  "disconnect": "Disconnect",
  "back": "Back",
  "loading": "Loading",
  "search": "Search",
  "name": "Name",
  "host": "Host",
  "port": "Port",
  "actions": "Actions",
  "yes": "Yes",
  "no": "No",
  "ok": "OK",
  "welcomeToMqtt": "Welcome to MQTT View",
  "createFirstProfile": "Get started by creating your first MQTT connection profile",
  "createNewProfile": "Create New Profile",
  "savedProfiles": "Saved Connection Profiles",
  "manageProfiles": "Manage your saved MQTT broker connection profiles",
  "addNewProfile": "Add New Profile",
  "searchProfiles": "Search profiles...",
  "sortByCreationNewest": "Sort by Creation (Newest First)",
  "sortByCreationOldest": "Sort by Creation (Oldest First)",
  "sortByNameAZ": "Sort by Name (A-Z)",
  "sortByNameZA": "Sort by Name (Z-A)",
  "noMatchingConnections": "No matching connections found",
  "licenseManagement": "License Management",
  "licensed": "Licensed",
  "unlicensed": "Unlicensed",
  "email": "Email",
  "expires": "Expires",
  "daysRemaining": "Days Remaining",
  "never": "Never",
  "machineId": "Machine ID",
  "yourMachineId": "Your Machine ID (required for license generation)",
  "copyMachineId": "Copy Machine ID",
  "activateLicense": "Activate License",
  "licenseKey": "License Key",
  "pasteLicenseKey": "Paste your license key here...",
  "activating": "Activating...",
  "deactivateLicense": "Deactivate License",
  "deactivateWarning": "Deactivating will free up this license slot for use on another machine",
  "deactivating": "Deactivating...",
  "licenseActivationRequired": "License Activation Required",
  "enterLicenseKey": "Please enter your license key to continue",
  "provideMachineId": "Provide this ID to support when requesting a license",
  "needLicense": "Need a license? Contact",
  "exit": "Exit",
  "userProfile": "User Profile",
  "managePreferences": "Manage your application and user preferences",
  "userInformation": "User Information",
  "nickname": "Nickname (Editable)",
  "platform": "Platform (Read-Only)",
  "generalPreferences": "General Preferences",
  "applicationTheme": "Application Theme",
  "interfaceLanguage": "Interface Language",
  "autoResubscribe": "Auto-resubscribe on Connection",
  "autoCheckUpdates": "Auto-check for Updates",
  "applicationDetails": "Application Details",
  "version": "Version",
  "buildType": "Build Type",
  "production": "Production",
  "manageLicense": "Manage License",
  "resetToDefaults": "Reset to Defaults",
  "saveChanges": "Save Changes",
  "saving": "Saving...",
  "applicationSettings": "Application Settings",
  "mqttConnectionDefaults": "MQTT Connection Defaults",
  "autoReconnect": "Auto-reconnect",
  "saveCredentials": "Save Connection Credentials",
  "confirmDisconnect": "Confirm Before Disconnecting",
  "defaultTimeout": "Default Timeout (s)",
  "keepAlive": "Keep-Alive (s)",
  "maxReconnectAttempts": "Max Reconnect Attempts",
  "reconnectInterval": "Reconnect Interval (s)",
  "applicationPreferences": "Application Preferences",
  "showNotifications": "Show Desktop Notifications",
  "jsonHighlighting": "Enable JSON Highlighting in Viewer",
  "logLevel": "Log Level",
  "clearAllHistory": "Clear All History Data",
  "aiCopilotSettings": "AI Copilot Settings",
  "enableAiCopilot": "Enable AI Copilot (uses external API)",
  "apiKey": "API Key",
  "model": "Model",
  "backToDashboard": "Back to Dashboard",
  "mqttConfiguration": "MQTT Connection Configuration",
  "general": "General",
  "connectionName": "Connection Name",
  "connectionNameRequired": "Connection Name *",
  "connectionNamePlaceholder": "e.g., My Local Broker",
  "hostRequired": "Host *",
  "hostPlaceholder": "broker.NueraMQ.io",
  "portRequired": "Port *",
  "clientId": "Client ID (Base)",
  "clientIdDescription": "A unique ID will be generated for each connection based on this base and the profile name.",
  "username": "Username",
  "password": "Password",
  "enableTLS": "Enable SSL/TLS",
  "sslSecure": "SSL Secure (Verify Certificates)",
  "alpn": "ALPN",
  "alpnPlaceholder": "e.g., mqtt",
  "certificateType": "Certificate Type",
  "selfSigned": "Self-Signed",
  "caCertificateFile": "CA Certificate File",
  "clientCertificateFile": "Client Certificate File",
  "clientKeyFile": "Client Key File",
  "noFileSelected": "No file selected",
  "advanced": "Advanced",
  "mqttVersion": "MQTT Version",
  "mqtt50": "MQTT 5.0",
  "mqtt311": "MQTT 3.1.1",
  "connectTimeout": "Connect Timeout (s)",
  "reconnectPeriod": "Reconnect Period (ms)",
  "cleanStart": "Clean Start (Clean Session)",
  "receiveMaximum": "Receive Maximum",
  "maxPacketSize": "Max Packet Size",
  "topicAliasMaximum": "Topic Alias Maximum",
  "requestResponseInfo": "Request Response Info",
  "requestProblemInfo": "Request Problem Info",
  "userProperties": "User Properties",
  "key": "Key",
  "value": "Value",
  "addProperty": "+ Add Property",
  "lastWillMessage": "Last Will Message",
  "willTopic": "Will Topic",
  "willPayload": "Will Payload",
  "willQos": "Will QoS",
  "qos0": "QoS 0",
  "qos1": "QoS 1",
  "qos2": "QoS 2",
  "willRetain": "Will Retain",
  "willDelayInterval": "Will Delay Interval (s)",
  "messageExpiryInterval": "Message Expiry Interval (s)",
  "contentType": "Content Type",
  "responseTopic": "Response Topic",
  "correlationData": "Correlation Data",
  "payloadFormatIndicator": "Payload Format Indicator",
  "updateProfile": "Update Profile",
  "saveProfile": "Save Profile",
  "settingsSaved": "Settings saved successfully",
  "profileSaved": "Profile saved successfully",
  "profileUpdated": "Profile updated successfully",
  "profileDeleted": "Connection profile deleted",
  "licenseActivated": "License activated successfully",
  "licenseDeactivated": "License deactivated successfully",
  "copiedToClipboard": "Copied to clipboard",
  "mqttConnected": "✅ MQTT Connected: {profile}!",
  "connectionClosed": "Connection closed/disconnected for {profile}.",
  "attemptingReconnect": "Attempting to reconnect to {profile}...",
  "initiatingDisconnection": "Initiating disconnection for {clientId}...",
  "attemptingConnect": "Attempting to connect to {profile}...",
  "activeConnectionsDisconnected": "Active connections for profile \"{profile}\" disconnected before removal.",
  "failedToDeleteProfile": "Failed to delete connection profile.",
  "profileNotFound": "Connection profile not found.",
  "allCertificatesRequired": "All certificate files (CA, Client Certificate, Client Key) are required for self-signed TLS.",
  "profileWithNameExists": "A profile with this name already exists. Please choose a different name.",
  "profileWithNewNameExists": "A profile with this new name already exists. Please choose a different name.",
  "failedToSaveProfile": "Failed to save/update profile: {error}",
  "failedToLoadProfiles": "Failed to load connection profiles.",
  "electronApiNotAvailable": "Electron API not available. Please restart the application.",
  "failedToLoadSettings": "Failed to load settings",
  "apiNotAvailable": "API service not available.",
  "profileNameRequired": "Profile name is required.",
  "topicRequired": "Topic is required.",
  "allLogsExported": "All logs exported successfully!",
  "allLogsCleared": "All logs cleared successfully!",
  "fileSystemApiNotAvailable": "File System API not available for export.",
  "errorLoadingSettings": "Error loading settings",
  "errorSavingSettings": "Error saving settings",
  "errorActivatingLicense": "Failed to activate license",
  "errorDeactivatingLicense": "Failed to deactivate",
  "pleaseEnterLicenseKey": "Please enter a license key",
  "activityLog": "Activity Log",
  "exportAll": "Export All",
  "clearAll": "Clear All",
  "searchLogs": "Search logs...",
  "all": "All",
  "allLevels": "All Levels",
  "allBrokers": "All Brokers",
  "mqtt": "MQTT",
  "system": "System",
  "info": "Info",
  "success": "Success",
  "warning": "Warning",
  "error": "Error",
  "loadingLogs": "Loading logs...",
  "noLogsFound": "No logs found matching your criteria.",
  "confirmClearLogs": "Confirm Clear Logs",
  "clearLogsWarning": "Are you sure you want to clear all log messages? This action cannot be undone.",
  "clearLogs": "Clear Logs",
  "mqttMessageReceived": "MQTT Message Received",
  "systemEvent": "System Event",
  "topic": "Topic",
  "source": "Source",
  "payload": "Payload",
  "details": "Details",
  "noMessage": "(No message)",
  "event": "Event",
  "clientConnectedTo": "Client connected successfully",
  "clientDisconnected": "Client disconnected successfully",
  "connectionClosedFor": "Connection closed for profile",
  "mayAutoReconnect": "May auto-reconnect",
  "aiServiceInitialized": "AI service initialized for",
  "sdkNotAvailable": "SDK not available; falling back to HTTP",
  "subscriptions": "Subscriptions",
  "addSubscription": "Add Subscription",
  "messages": "Messages",
  "allFormats": "All Formats",
  "autoScroll": "Auto Scroll",
  "searchMessages": "Search messages...",
  "noConfiguredSubscriptions": "No configured subscriptions. Add one to get started!",
  "editSubscription": "Edit Subscription",
  "addNewSubscription": "Add New Subscription",
  "connectionProfileLabel": "Connection Profile:",
  "selectProfile": "Select a profile",
  "topicLabel": "Topic *",
  "topicPlaceholder": "e.g., sensor/data",
  "qosLabel": "QoS:",
  "processing": "Processing...",
  "updateSubscription": "Update Subscription",
  "unsubscribeFromBroker": "Unsubscribe from Broker",
  "subscribeToBroker": "Subscribe to Broker",
  "unsubscribe": "Unsubscribe",
  "noMessagesYet": "No messages yet to display. Subscribe to a topic and watch them appear!",
  "downloadMessages": "Download Messages",
  "clearMessages": "Clear Messages",
  "confirmClearMessages": "Confirm Clear Messages",
  "confirmClearMessagesBodyCurrent": "Are you sure you want to clear messages for topic \"{topic}\" on profile \"{profile}\"? This action cannot be undone.",
  "confirmClearMessagesBodyAll": "Are you sure you want to clear all messages? This action cannot be undone.",
  "confirmDeleteSubscription": "Confirm Delete Subscription",
  "confirmDeleteSubscriptionBody": "Are you sure you want to delete the subscription for topic \"{topic}\" on profile \"{profile}\"? This will also unsubscribe from the broker if currently active and clear all associated messages. This action cannot be undone.",
  "connected": "Connected",
  "disconnected": "Disconnected",
  "publishMessage": "Publish Message",
  "connectionSelection": "Connection Selection",
  "selectConnectionProfile": "Select Connection Profile",
  "messagePublishing": "Message Publishing",
  "loadTemplate": "Load Template",
  "saveTemplate": "Save Template",
  "importFiles": "Import Files",
  "preview": "Preview",
  "format": "Format",
  "json": "JSON",
  "plainText": "Plain Text",
  "base64": "Base64",
  "hex": "Hex",
  "qos": "QoS",
  "retain": "Retain",
  "numberOfMessages": "Number of Messages",
  "delayMs": "Delay (ms)",
  "payloadPreview": "Payload Preview",
  "comPortSettings": "COM Port Settings",
  "noPortsFound": "No ports found",
  "baudRate": "Baud Rate",
  "dataBits": "Data Bits",
  "stopBits": "Stop Bits",
  "parity": "Parity",
  "parity_none": "None",
  "parity_even": "Even",
  "parity_odd": "Odd",
  "parity_mark": "Mark",
  "parity_space": "Space",
  "parser": "Parser",
  "readlineCRLF": "Readline (CRLF)",
  "delimiter": "Delimiter",
  "rawBytes": "Raw Bytes",
  "mqttBridgeSettings": "MQTT Bridge Settings",
  "enableMqttBridging": "Enable MQTT Bridging",
  "dataConsole": "Data Console",
  "enterDataToSend": "Enter data to send",
  "clearLog": "Clear Log",
  "javascript": "JavaScript",
  "scriptTestingAnalytics": "Script Testing & Analytics",
  "importJsFile": "Import .js File",
  "saveToFile": "Save to File",
  "testInput": "Test Input",
  "testCurrentScript": "Test Current Script",
  "testOutput": "Test Output",
  "analyticsScriptConfig": "Analytics Script Configuration",
  "scriptName": "Script Name",
  "scriptNamePlaceholder": "Enter a name for this script",
  "associateWithProfile": "Associate with Profile",
  "associateWithTopic": "Associate with Topic",
  "selectTopic": "Select a topic",
  "saveAsAnalyticsScript": "Save as Analytics Script",
  "updateAnalyticsScript": "Update Analytics Script",
  "savedAnalyticsScripts": "Saved Analytics Scripts",
  "noAnalyticsScripts": "No analytics scripts saved yet.",
  "loadScript": "Load Script",
  "deleteScript": "Delete Script",
  "confirmDeleteScript": "Are you sure you want to delete the script \"{name}\"?",
  "scriptLoaded": "Script loaded: {name}",
  "scriptNameCannotBeEmpty": "Script name cannot be empty",
  "selectProfileAndTopic": "Please select a profile and topic",
  "executingScriptAwaiting": "Executing script... awaiting sandbox result.",
  "scriptExecutionFailedGeneric": "Script execution failed. See output for details.",
  "scriptExecutionFailed": "Script execution failed: {error}",
  "scriptExecutionFailedCheckOutput": "Script execution failed — check output.",
  "fileImported": "Successfully imported: {file}",
  "scriptSavedToFile": "Script saved to file: {file}",
  "scriptSaveCancelled": "Script save cancelled",
  "failedToSaveFile": "Failed to save file: {error}",
  "dynamicAnalyticsDashboard": "Dynamic Analytics Dashboard",
  "aiSuggestionsTitle": "AI Suggestions",
  "aiSuggestionsSubtitle": "Get AI-powered help with MQTT configuration, troubleshooting, and best practices.",
  "suggestedPrompts": "Suggested Prompts",
  "prompt1": "How do I troubleshoot MQTT connection issues?",
  "prompt2": "What's the best way to structure MQTT topics?",
  "prompt3": "How do I implement MQTT authentication?",
  "prompt4": "What are MQTT wildcards and how do I use them?",
  "prompt5": "How do I optimize MQTT performance?",
  "prompt6": "What's the difference between MQTT and WebSockets?",
  "aiWelcomeMessage": "Hi! 👋 Ask me anything about MQTT configuration, SSL/TLS, best practices, or click a suggested prompt below.",
  "clickOrTypeToStart": "Click on any suggestion above or type your own question to get started!",
  "askMeAnything": "Ask me anything... (Shift+Enter for new line)",
  "configureAiFirst": "Configure AI in Settings first",
  "aiNotConfigured": "AI is not configured.",
  "aiDisabledOrMissing": "AI disabled or API key missing",
  "aiResponding": "AI responding...",
  "aiThinking": "AI thinking...",
  "sendMessage": "Send Message",
  "send": "Send",
  "clearChatHistory": "Clear entire chat history",
  "clear": "Clear",
  "confirmClearChat": "Are you sure you want to clear the chat history? This cannot be undone.",
  "chatCleared": "Chat cleared",
  "copyMessage": "Copy message",
  "deleteMessage": "Delete message",
  "aiNotConfiguredLong": "⚠️ AI is not configured. Please enable AI in Settings and provide an API key.",
  "aiErrorInline": "⚠️ Error: {error}",
  "aiTryAgain": "Please try again.",
  "goToSettings": "Go to Settings",
  "predefined": "Predefined",
  "myTemplates": "My Templates",
  "enterTemplateName": "Enter a name for this template:",
  "templateNamePlaceholder": "Template name",
  "confirmDeletion": "Confirm Deletion",
  "confirmDeleteTemplate": "Are you sure you want to delete the template \"{name}\"?",
  "refreshPorts": "Refresh Ports",
  "selectPluginFileOrFolder": "Select plugin folder or .zip file",
  "confirmUninstallPlugin": "Do you want to uninstall \"{name}\"? This cannot be undone.",
  "pluginsTitle": "Plugins",
  "pluginsSubtitle": "Manage local and installed plugins",
  "developerMode": "Developer Mode",
  "loadLocalPlugins": "Load local plugins from folder",
  "off": "Off",
  "installPlugin": "Install Plugin",
  "clickInstallPlugin": "No plugins installed. Click to install one.",
  "installedPlugins": "Installed Plugins",
  "enabled": "Enabled",
  "installFromZipTitle": "Install plugin from .zip file",
  "loadFromFolderTitle": "Load plugin from local folder",
  "getDedicatedMqttServer": "Get a dedicated MQTT server",
  "unlockPowerOfIot": "Unlock the power of IoT with a hosted MQTT server for reliable device connectivity and analytics.",
  "learnMore": "Learn more →",
  "mqttView": "MQTT-View",
  "yourModernMqttCompanion": "Your modern MQTT companion for desktop — connect, debug, and analyze your MQTT data.",
  "aboutVersion": "Version 1.0.1",
  "aboutThisApplication": "About this application",
  "aboutDescription1": "MQTT-View is a powerful desktop application for developers and operators who work with MQTT-based IoT systems. It provides an integrated environment to create connections, publish and subscribe to topics, inspect payloads, bridge serial data to MQTT, and iterate quickly during development.",
  "aboutDescription2": "Designed for productivity, MQTT-View includes a plugin system, a script sandbox for payload processing and analytics, AI-powered suggestions to speed troubleshooting, and tools to export logs and messages for deeper analysis.",
  "keyFeatures": "Key Features",
  "feature1": "Intuitive connection manager (MQTT 3.1.1 & 5.0)",
  "feature2": "Publish / Subscribe testing, templates and replay",
  "feature3": "Serial port bridge — forward serial data to MQTT topics",
  "feature4": "Script sandbox for transforming payloads and running analytics",
  "feature5": "Extensible plugin system and AI-assisted troubleshooting",
  "builtWith": "Built With",
  "tech1": "Electron",
  "tech1Desc": "Provides the cross-platform desktop shell and native integrations.",
  "tech2": "React + Vite",
  "tech2Desc": "Fast, component-driven UI and developer experience.",
  "tech3": "MQTT.js",
  "tech3Desc": "Reliable MQTT client implementation for broker communication.",
  "tech4": "Tailwind CSS",
  "tech4Desc": "Utility-first styling for responsive UI.",
  "github": "View on GitHub",
  "website": "MQTT View Website",
  "allRightsReserved": "All rights reserved."
},
};

// Dynamically load any locale JSON files placed in `src/locales/`.
// Vite's `import.meta.glob` with `eager: true` will include them in the bundle.
try {
  const localeModules = import.meta.glob('../locales/*.json', { eager: true });
  Object.keys(localeModules).forEach((p) => {
    try {
      const mod = localeModules[p];
      const name = p.split('/').pop().replace('.json', '');
      // module may export default or be the JSON itself
      translations[name] = mod.default || mod;
    } catch (e) {
      // ignore malformed locale files
      logger.warn('Failed to load locale', p, e);
    }
  });
} catch (e) {
  // import.meta.glob may not be available in some test environments — ignore safely
  // eslint-disable-next-line no-console
  logger.warn('Locale auto-loader not available in this environment', e);
}

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState('English');

  // Normalize language keys so we accept codes or display names.
  const normalizeLanguageKey = (raw) => {
    if (!raw) return 'English';
    const r = String(raw).trim();
    if (translations[r]) return r;
    const lower = r.toLowerCase();
    const mapping = {
      'en': 'English',
      'english': 'English',
      'hi': 'Hindi',
      'hindi': 'Hindi',
      'हिन्दी': 'Hindi',
      'hi (हिन्दी)': 'Hindi',
      'zh': 'Chinese',
      'chinese': 'Chinese',
      '中文': 'Chinese',
      '简体中文': 'Chinese'
    };
    if (mapping[lower]) return mapping[lower];
    // try case-insensitive match against loaded translations
    const match = Object.keys(translations).find(k => k.toLowerCase() === lower);
    if (match) return match;
    return 'English';
  };

  useEffect(() => {
    // Load initial language
    if (window.api?.getUserSettings) {
      window.api.getUserSettings().then(settings => {
        const normalized = normalizeLanguageKey(settings?.language || 'English');
        setLanguage(normalized);
      }).catch(() => {
        // ignore and keep default
      });
    }

    // Listen for settings changes via DOM event (used by renderer code)
    const handleSettingsChange = (event) => {
      if (event?.detail?.language) {
        const normalized = normalizeLanguageKey(event.detail.language);
        setLanguage(normalized);
      }
    };

    window.addEventListener('user-settings-changed', handleSettingsChange);

    // Also listen for settings updates broadcast from main process via preload API
    let cleanupApiListener = null;
    if (window.api?.onSettingsUpdated) {
      try {
        cleanupApiListener = window.api.onSettingsUpdated((newSettings) => {
          if (newSettings?.language) {
            const normalized = normalizeLanguageKey(newSettings.language);
            setLanguage(normalized);
          }
        });
      } catch (e) {
        // ignore if onSettingsUpdated not available
      }
    }

    return () => {
      window.removeEventListener('user-settings-changed', handleSettingsChange);
      if (typeof cleanupApiListener === 'function') cleanupApiListener();
    };
  }, []);

  const changeLanguage = (newLanguage) => {
    const normalized = normalizeLanguageKey(newLanguage);
    setLanguage(normalized);
    // Dispatch event for other components using normalized value
    window.dispatchEvent(new CustomEvent('user-settings-changed', { detail: { language: normalized } }));
  };

  const t = useCallback((key) => {
    return translations[language]?.[key] || translations.English[key] || key;
  }, [language]);

  // Expose translation function globally for toast helper
  useEffect(() => {
    window.__translate = t;
    return () => {
      delete window.__translate;
    };
  }, [t]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);