# Desktop Notification Translation Status

## ✅ Completed
- **Settings.jsx** - Updated to use `doToast.t.success('settingsSaved')` and `doToast.t.error('errorSavingSettings')`
- **AiSuggestions.jsx** - Uses `doToast.success(t('copiedToClipboard'))` and `doToast.success(t('chatCleared'))`
- **License.jsx** - Uses `doToast.success(t('copiedToClipboard'))`
- **toastHelper.js** - Enhanced with `doToast.t` methods for translation-aware notifications
- **LanguageContext.jsx** - Exposes `window.__translate` function globally

## 🔄 Needs Translation

### Dashboard.jsx
Current notifications use hardcoded English strings:
- `doToast.error("Failed to load connection profiles.")`
- `doToast.success(message || \`✅ MQTT Connected: ${receivedProfileName}!\`)`
- `doToast.warning(message || \`Connection closed/disconnected for ${receivedProfileName}.\`)`
- `doToast.info(message || \`Attempting to reconnect ${receivedProfileName}...\`)`
- `doToast.error("Electron API for MQTT connection/disconnection not available. Please restart application.")`
- `doToast.error("Electron API for MQTT disconnection not available.")`
- `doToast.info(\`Initiating disconnection for ${clientId}...\`)`
- `doToast.error("Electron API for MQTT connection/disconnection not available.")`
- `doToast.info(\`Active connections for profile '${connectionToConnect.name}' disconnected before deletion.\`)`
- `doToast.info(\`Attempting to connect to ${connectionToConnect.name || connectionToConnect.host}...\`)`
- `doToast.error("Electron API for deletion not available.")`
- `doToast.info(\`Active connections for profile '${connectionToDelete.name}' disconnected before deletion.\`)`
- `doToast.success("✅ Connection profile deleted!")`
- `doToast.error("Failed to delete connection profile.")`

### Connections.jsx
- `doToast.error("Electron API not available. Please restart application.")`
- `doToast.error("Electron API for file dialog not available.")`
- `doToast.info(\`Selected file: ${filePath.split(/[\\\\/]/).pop()}\`)`
- `doToast.error("Selected file path is invalid.")`
- `doToast.info(\`File selection cancelled.\`)`
- `doToast.error(\`Failed to open file dialog: ${error.message}\`)`
- `doToast.error("Profile Name is required.")`
- `doToast.error("Host is required.")`
- `doToast.error("Valid Port is required.")`
- `doToast.error("All certificate files (CA, Client Cert, Client Key) are required for Self-signed TLS.")`
- `doToast.error("A profile with this new name already exists. Please choose a different name.")`
- `doToast.error("A profile with this name already exists. Please choose a different name.")`
- `doToast.success("✅ Profile updated successfully!")`
- `doToast.success("✅ Profile saved successfully!")`
- `doToast.error(\`Failed to save/update profile: ${error.message}\`)`
- `doToast.error("Electron API for MQTT connection not available.")`
- `doToast.info("Attempting to connect with saved/updated profile...")`

### Subscribe.jsx
- `doToast.error("Electron API not available. Please restart application.")`
- `doToast.warning("Please add connection profiles in the 'Connections' tab first.")`
- `doToast.error("Electron API for managing subscriptions not available.")`
- `doToast.error("Profile Name and Topic are required.")`
- `doToast.warning(\`Profile "${subProfileName}" is not connected. Subscription will be saved but not activated until connected.\`)`
- `doToast.success(\`Subscription '${newSubscription.topic}' configuration saved/updated.\`)`
- `doToast.error(\`Failed to manage subscription: ${error.message}\`)`
- `doToast.error("Electron API for MQTT unsubscribe not available.")`
- `doToast.error(\`Failed to unsubscribe from broker: ${error.message}\`)`
- `doToast.error("Electron API for MQTT subscribe/unsubscribe not available.")`
- `doToast.error(\`Profile "${profileName}" is not connected. Please connect it first.\`)`
- `doToast.error("Electron API for deleting subscriptions not available.")`
- `doToast.success(\`Subscription configuration for '${topic}' deleted.\`)`
- `doToast.error(\`Failed to delete subscription configuration: ${error.message}\`)`
- `doToast.info("No messages to download.")`
- `doToast.success("Messages downloaded!")`
- `doToast.error("Electron API for clearing messages not available.")`
- `doToast.success(\`Cleared messages for ${profileName}/${topic}.\`)`
- `doToast.success("Cleared all messages.")`
- `doToast.error(\`Failed to clear messages: ${error.message}\`)`

### Publish.jsx
- `doToast.error("Electron API not available. Please restart application.")`
- `doToast.error("Electron API for MQTT connection not available.")`
- `doToast.error("Please select a connection profile to connect.")`
- `doToast.error(\`Connection profile "${connectionName}" not found.\`)`
- `doToast.info(\`Already connected to "${connectionName}".\`)`
- `doToast.info(\`Attempting to connect to "${connectionName}"...\`)`
- `doToast.error("Electron API for MQTT publish/persistence not available.")`
- `doToast.error("Please select a connection profile to publish.")`
- `doToast.error("Topic is required to publish.")`
- `doToast.error("Number of messages must be a positive integer.")`
- `doToast.error("Delay must be a non-negative integer (milliseconds).")`
- `doToast.error(\`No active connection found for profile "${connectionName}". Please connect first.\`)`
- `doToast.success(\`📤 Published to "${topic}" on connection "${connectionName}"\`)`
- `doToast.info(\`📤 Publishing ${finalNumMessages} messages to "${topic}" with ${finalDelay}ms delay...\`)`
- `doToast.error("Invalid JSON payload.")`
- `doToast.error(\`Failed to publish: ${e.message}\`)`
- `doToast.info(\`🧩 Template "${selectedTemplate.name}" loaded.\`)`
- `doToast.error("Topic is required to save as a template.")`
- `doToast.info("Template name cannot be empty.")`
- `doToast.error(\`A template named "${templateName}" already exists. Please choose a different name.\`)`
- `doToast.error("Electron API for file import/read not available.")`
- `doToast.info(\`Reading content from: ${fileName}\`)`
- `doToast.success(\`📁 Content from "${fileName}" loaded into payload.\`)`
- `doToast.info("File import cancelled.")`
- `doToast.error(\`Failed to import file: ${error.message}\`)`

## Translation Keys Available in LanguageContext

All necessary translation keys are already defined in `LanguageContext.jsx`:
- `settingsSaved`, `errorSavingSettings`
- `copiedToClipboard`, `chatCleared`
- `failedToLoadProfiles`, `electronApiNotAvailable`
- `profileDeleted`, `failedToDeleteProfile`
- `profileSaved`, `profileUpdated`
- `profileNameRequired`, `hostRequired`, `portRequired`
- And many more...

## Next Steps

Update each file to replace hardcoded English strings with `doToast.t` method calls using appropriate translation keys with parameter substitution where needed.

Example transformation:
```javascript
// Before
doToast.success(`✅ Profile saved successfully!`);

// After
doToast.t.success('profileSaved');
```

With parameters:
```javascript
// Before
doToast.error(`Failed to save profile: ${error.message}`);

// After  
doToast.t.error('failedToSaveProfile', { error: error.message });
```
