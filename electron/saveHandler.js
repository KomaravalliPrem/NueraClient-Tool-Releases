// saveHandler.js - provides a testable factory for saving user settings
export function createSaveUserSettingsHandler(store, getMqttService, broadcastSettingsUpdated) {
    return async function saveUserSettingsHandler(settings) {
        try {
            if (!settings || typeof settings !== 'object') {
                throw new Error('Invalid settings object provided.');
            }

            // Normalize language key
            try {
                const langRaw = settings.language;
                const lower = String(langRaw || '').toLowerCase();
                const mapping = {
                    'en': 'English', 'english': 'English', // This was correct, but let's ensure it's clear.
                    'hi': 'Hindi', 'hindi': 'Hindi', 'हिन्दी': 'Hindi',
                    'zh': 'Chinese', 'chinese': 'Chinese', '中文': 'Chinese', '简体中文': 'Chinese'
                };
                settings.language = mapping[lower] || settings.language || 'English';
            } catch (e) {
                settings.language = settings.language || 'English';
            }

            // Persist
            store.set('userSettings', settings);

            // Update mqtt service if available
            try {
                const mqttService = typeof getMqttService === 'function' ? getMqttService() : null;
                if (mqttService && typeof mqttService.setUserSettings === 'function') {
                    mqttService.setUserSettings(settings);
                }
            } catch (e) {
                // swallow but log if needed by caller
                console.warn('saveHandler: failed to update mqttService', e);
            }

            // Broadcast to renderer windows
            try {
                if (typeof broadcastSettingsUpdated === 'function') {
                    broadcastSettingsUpdated(settings);
                }
            } catch (e) {
                console.warn('saveHandler: failed to broadcast settings-updated', e);
            }

            return { success: true, message: 'User profile updated successfully.' };
        } catch (error) {
            return { success: false, message: `Failed to save profile: ${error.message}` };
        }
    };
}
