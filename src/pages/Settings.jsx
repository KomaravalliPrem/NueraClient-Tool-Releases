import React, { useState, useEffect } from "react";
// BackButton component definition moved inside this file to fix compilation error.
import { doToast } from "../utils/toastHelper";
import { Settings as SettingsIcon, Zap, Server, AlertTriangle, ArrowLeft } from 'lucide-react'; 

// --- Back Button Component (Moved Inline to Fix Import Error) ---
const BackButton = ({ to = '/', label = 'Back' }) => (
    <a 
        href={to} 
        className="flex items-center gap-3 text-indigo-600 hover:text-indigo-800 transition duration-150 font-medium p-2 rounded-lg hover:bg-gray-100"
    >
        <ArrowLeft className="w-5 h-5" />
        {label}
    </a>
);
// --- End Back Button Component ---

// --- Custom Confirmation Modal Component ---
const ConfirmModal = ({ show, title, message, onConfirm, onCancel }) => {
    if (!show) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-xl shadow-2xl max-w-sm w-full">
                <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2 text-gray-800 text-center">{title}</h3>
                <p className="text-gray-600 mb-6 text-center">{message}</p>
                <div className="flex justify-end space-x-3">
                    <button
                        onClick={onCancel}
                        className="px-4 py-2 text-sm font-medium border border-gray-300 rounded-lg hover:bg-gray-100 transition"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                    >
                        Yes, Clear Data
                    </button>
                </div>
            </div>
        </div>
    );
};
// --- End Custom Confirmation Modal Component ---


export default function Settings() {
    const defaultSettings = {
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
            logLevel: 'info'
        },
        ai: {
            enabled: false,
            apiKey: '',
            model: 'gemini-2.5-flash'
        }
    };

    const [settings, setSettings] = useState(defaultSettings);
    const [isDirty, setIsDirty] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [showConfirmModal, setShowConfirmModal] = useState(false); 

    // Load settings on component mount
    useEffect(() => {
        const loadSettings = async () => {
            try {
                setIsLoading(true);
                // Assuming window.api exists and has a getSettings function for IPC
                const savedSettings = await window.api.getSettings(); 
                if (savedSettings) {
                    // Merge saved settings with defaults to ensure all fields exist
                    setSettings(prev => ({
                        mqtt: { ...prev.mqtt, ...defaultSettings.mqtt, ...savedSettings.mqtt },
                        app: { ...prev.app, ...defaultSettings.app, ...savedSettings.app },
                        ai: { ...prev.ai, ...defaultSettings.ai, ...savedSettings.ai }
                    }));
                }
            } catch (error) {
                console.error('Failed to load settings:', error);
                doToast.error('Failed to load settings');
            } finally {
                setIsLoading(false);
            }
        };
        // Check for window.api before calling loadSettings to prevent runtime error in canvas
        if (typeof window.api !== 'undefined') {
            loadSettings();
        } else {
            console.warn('window.api not found. Using default settings.');
            setIsLoading(false);
        }
    }, []);

    // Save settings when they change (using direct IPC invoke response)
    const saveSettings = async () => {
        if (typeof window.api === 'undefined') {
            doToast.error('API service not available. Cannot save settings.');
            return;
        }

        try {
            const response = await window.api.saveSettings(settings);
            
            if (response && response.success) {
                setIsDirty(false);
                // Apply settings to window and notify other components immediately
                try {
                    window.appSettings = settings;
                    window.dispatchEvent(new CustomEvent('app-settings-changed', { detail: settings }));
                } catch (e) {
                    console.warn('Failed to broadcast settings to window', e);
                }

                doToast.success('Settings saved successfully');
            } else {
                doToast.error(`Failed to save settings: ${response?.message || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Failed to save settings:', error);
            doToast.error('Failed to save settings');
        }
    };

    // Handle input changes
    const handleChange = (section, key, value) => {
        setSettings(prev => ({
            ...prev,
            [section]: {
                ...prev[section],
                [key]: value
            }
        }));
        setIsDirty(true);
    };

    // Handler to show the confirmation modal
    const handleClearHistory = () => {
        setShowConfirmModal(true);
    };

    // Handler to execute the clear history action after confirmation
    const handleConfirmClearHistory = async () => {
        setShowConfirmModal(false); // Hide modal immediately

        if (typeof window.api === 'undefined') {
            doToast.error('API service not available. Cannot clear history.');
            return;
        }

        try {
            const response = await window.api.clearAllPersistedMessages();
            if (response && response.success) {
                 doToast.success('History data cleared successfully');
            } else {
                doToast.error(`Failed to clear history: ${response?.message || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Failed to clear history:', error);
            doToast.error('Failed to clear history data');
        }
    };

    if (isLoading) {
        return (
            <div className="p-8 w-full bg-gray-50 flex items-center justify-center">
                <div className="text-gray-600">Loading settings...</div>
            </div>
        );
    }

    return (
        <div className="p-8 w-full bg-gray-50 overflow-y-auto max-h-screen space-y-8">
            <ConfirmModal 
                show={showConfirmModal}
                title="Confirm Data Deletion"
                message="Are you sure you want to clear ALL persisted message history? This action cannot be undone."
                onConfirm={handleConfirmClearHistory}
                onCancel={() => setShowConfirmModal(false)}
            />

            {/* Back Button and Save Button */}
            <div className="flex justify-between items-center">
                <BackButton to="/" label="Back to Dashboard" />
                {isDirty && (
                    <button
                        onClick={saveSettings}
                        className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition shadow-md"
                    >
                        Save Changes
                    </button>
                )}
            </div>

            {/* Page Title */}
            <h1 className="text-3xl font-bold text-gray-900 flex items-center">
                <SettingsIcon className="w-6 h-6 mr-3 text-indigo-600" /> Application Settings
            </h1>

            {/* MQTT Connection Settings */}
            <section className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 space-y-4">
                <h2 className="font-bold text-xl text-gray-800 flex items-center">
                    <Server className="w-5 h-5 mr-2 text-indigo-500" /> MQTT Connection Defaults
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Checkboxes */}
                    <label className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                        <input
                            type="checkbox"
                            checked={settings.mqtt.autoReconnect}
                            onChange={(e) => handleChange('mqtt', 'autoReconnect', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 rounded"
                        />
                        <span className="text-gray-700">Auto Reconnect</span>
                    </label>
                    <label className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                        <input
                            type="checkbox"
                            checked={settings.mqtt.saveCredentials}
                            onChange={(e) => handleChange('mqtt', 'saveCredentials', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 rounded"
                        />
                        <span className="text-gray-700">Save Connection Credentials</span>
                    </label>
                    <label className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                        <input
                            type="checkbox"
                            checked={settings.mqtt.confirmDisconnect}
                            onChange={(e) => handleChange('mqtt', 'confirmDisconnect', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 rounded"
                        />
                        <span className="text-gray-700">Confirm Before Disconnecting</span>
                    </label>
                    
                    {/* Numeric Inputs */}
                    <div className="space-y-4 md:space-y-0 md:col-span-2 grid md:grid-cols-4 gap-4 pt-2">
                        {[
                            { label: "Default Timeout (s)", key: "defaultTimeout" },
                            { label: "Keep Alive (s)", key: "keepAlive" },
                            { label: "Max Reconnect Attempts", key: "maxReconnectAttempts" },
                            { label: "Reconnect Interval (s)", key: "reconnectInterval" }
                        ].map(({ label, key }) => (
                            <div key={key}>
                                <label className="block text-sm font-medium text-gray-600 mb-1">{label}</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={settings.mqtt[key]}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        // Allow empty string for clearing, otherwise parse as integer
                                        handleChange('mqtt', key, val === '' ? '' : parseInt(val, 10) || 0);
                                    }}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Application Settings */}
            <section className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 space-y-4">
                <h2 className="font-bold text-xl text-gray-800 flex items-center">
                    <SettingsIcon className="w-5 h-5 mr-2 text-indigo-500" /> Application Preferences
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <label className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                        <input
                            type="checkbox"
                            checked={settings.app.showNotifications}
                            onChange={(e) => handleChange('app', 'showNotifications', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 rounded"
                        />
                        <span className="text-gray-700">Show Desktop Notifications</span>
                    </label>
                    <label className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                        <input
                            type="checkbox"
                            checked={settings.app.jsonHighlighting}
                            onChange={(e) => handleChange('app', 'jsonHighlighting', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 rounded"
                        />
                        <span className="text-gray-700">Enable JSON Highlighting in Viewer</span>
                    </label>
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Log Level</label>
                        <select
                            title="Show logs at this severity and above (Debug = most, Error = least)"
                            aria-label="Log level - Show logs at this severity and above"
                            value={settings.app.logLevel}
                            onChange={(e) => handleChange('app', 'logLevel', e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                        >
                            <option value="info">Info (Default)</option>
                            <option value="warning">Warning</option>
                            <option value="error">Error</option>
                            <option value="debug">Debug (Verbose)</option>
                        </select>
                    </div>
                    <button
                        onClick={handleClearHistory}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition shadow-md flex items-center justify-center gap-2 mt-4"
                    >
                        <AlertTriangle className="w-5 h-5" /> Clear All History Data
                    </button>
                </div>
            </section>

            {/* AI Copilot Settings */}
            <section className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 space-y-4 mb-10">
                <h2 className="font-bold text-xl text-gray-800 flex items-center">
                    <Zap className="w-5 h-5 mr-2 text-indigo-500" /> AI Copilot Settings
                </h2>
                <label className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                    <input
                        type="checkbox"
                        checked={settings.ai.enabled}
                        onChange={(e) => handleChange('ai', 'enabled', e.target.checked)}
                        className="form-checkbox h-5 w-5 text-indigo-600 rounded"
                    />
                    <span className="text-gray-700">Enable AI Copilot (Uses external API)</span>
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">API Key</label>
                        <input
                            type="password"
                            value={settings.ai.apiKey}
                            onChange={(e) => handleChange('ai', 'apiKey', e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                            placeholder="Enter your Gemini/GPT API Key"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Model</label>
                        <input
                            list="ai-models"
                            value={settings.ai.model}
                            onChange={(e) => handleChange('ai', 'model', e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                            placeholder="Type model name or choose from suggestions (e.g. gemini-2.5-flash)"
                            aria-label="AI model - type or choose a model name"
                            title="Type a model name or choose one of the suggested models. This allows using a custom model not listed here."
                        />
                        <datalist id="ai-models">
                            <option value="gemini-2.5-flash">Gemini-2.5-Flash</option>
                            <option value="gpt-3.5-turbo">GPT-3.5-Turbo</option>
                            <option value="gpt-4">GPT-4</option>
                        </datalist>
                        <p className="text-xs text-gray-500 mt-1">You can type a custom model identifier or pick a preset.</p>
                    </div>
                </div>
            </section>
        </div>
    );
}
