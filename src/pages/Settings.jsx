import React, { useState, useEffect } from "react";
// BackButton component definition moved inside this file to fix compilation error.
import { doToast } from "../utils/toastHelper";
import { Settings as SettingsIcon, Zap, Server, AlertTriangle, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext'; 
import logger from '../utils/logger';

// --- Back Button Component (Moved Inline to Fix Import Error) ---
const BackButton = ({ to = '/', label = 'Back' }) => (
    <a 
        href={to} 
        className="flex items-center gap-3 text-indigo-600 dark:text-dark-accent-purple hover:text-indigo-800 dark:hover:text-purple-400 transition duration-150 font-medium p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bg-tertiary"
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
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 p-6 rounded-xl shadow-2xl dark:shadow-dark-xl border border-gray-200/50 dark:border-dark-border/50 max-w-sm w-full backdrop-blur-md">
                <AlertTriangle className="w-8 h-8 text-red-500 dark:text-dark-accent-red mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2 text-gray-800 dark:text-dark-text-primary text-center">{title}</h3>
                <p className="text-gray-600 dark:text-dark-text-secondary mb-6 text-center">{message}</p>
                <div className="flex justify-end space-x-3">
                    <button
                        onClick={onCancel}
                        className="px-4 py-2 text-sm font-medium border border-gray-300/50 dark:border-dark-border/50 text-gray-700 dark:text-dark-text-primary rounded-lg hover:bg-gray-100/80 dark:hover:bg-dark-bg-tertiary/80 backdrop-blur-sm transition-all duration-300 shadow-sm hover:shadow-md"
                    >
                        {window.__translate?.('cancel') || 'Cancel'}
                    </button>
                    <button
                        onClick={onConfirm}
                        className="px-4 py-2 text-sm font-medium bg-gradient-to-r from-red-600 to-red-700 dark:from-dark-accent-red dark:to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 dark:hover:from-red-600 dark:hover:to-red-700 backdrop-blur-sm transition-all duration-300 shadow-lg hover:shadow-xl"
                    >
                        {window.__translate?.('clearLogs') || 'Yes, Clear Data'}
                    </button>
                </div>
            </div>
        </div>
    );
};
// --- End Custom Confirmation Modal Component ---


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

export default function Settings() {
    const { t } = useLanguage();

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
                doToast.t.error('errorLoadingSettings');
            } finally {
                setIsLoading(false);
            }
        };
        // Check for window.api before calling loadSettings to prevent runtime error in canvas
        if (typeof window.api !== 'undefined') {
            loadSettings();
        } else {
            logger.warn('window.api not found. Using default settings.');
            setIsLoading(false);
        }
    }, []);

    // Save settings when they change (using direct IPC invoke response)
    const saveSettings = async () => {
        if (typeof window.api === 'undefined') {
            doToast.t.error('apiNotAvailable');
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
                    logger.warn('Failed to broadcast settings to window', e);
                }

                doToast.t.success('settingsSaved');
            } else {
                doToast.t.error('errorSavingSettings');
            }
        } catch (error) {
            console.error('Failed to save settings:', error);
            doToast.t.error('errorSavingSettings');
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
            doToast.t.error('apiNotAvailable');
            return;
        }

        try {
            const response = await window.api.clearAllPersistedMessages();
            if (response && response.success) {
                 doToast.t.success('settingsSaved');
            } else {
                doToast.t.error('errorSavingSettings');
            }
        } catch (error) {
            console.error('Failed to clear history:', error);
            doToast.t.error('errorSavingSettings');
        }
    };

    if (isLoading) {
        return (
            <div className="p-8 w-full bg-gray-50 dark:bg-dark-bg-primary flex items-center justify-center">
                <div className="text-gray-600 dark:text-dark-text-secondary">{t('loading')}...</div>
            </div>
        );
    }

    return (
        <div className="p-8 w-full bg-gradient-to-br from-gray-50 to-gray-100 dark:from-dark-bg-primary dark:to-slate-900 overflow-y-auto max-h-screen space-y-8 transition-all duration-300">
            <ConfirmModal 
                show={showConfirmModal}
                title={t('confirmClearLogs')}
                message={t('clearLogsWarning')}
                onConfirm={handleConfirmClearHistory}
                onCancel={() => setShowConfirmModal(false)}
            />

            {/* Back Button and Save Button */}
            <div className="flex justify-between items-center">
                <BackButton to="/" label={t('backToDashboard')} />
                {isDirty && (
                    <button
                        onClick={saveSettings}
                        className="px-6 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-dark-accent-purple dark:to-purple-700 text-white rounded-lg font-semibold hover:from-indigo-700 hover:to-purple-700 dark:hover:from-purple-600 dark:hover:to-purple-800 transition-all duration-300 shadow-lg dark:shadow-dark-lg backdrop-blur-sm"
                    >
                        {t('saveChanges')}
                    </button>
                )}
            </div>

            {/* Page Title */}
            <h1 className="text-3xl font-bold text-gray-900 dark:text-dark-text-primary flex items-center">
                <SettingsIcon className="w-6 h-6 mr-3 text-indigo-600 dark:text-dark-accent-purple" /> {t('applicationSettings')}
            </h1>

            {/* MQTT Connection Settings */}
            <section className="bg-white/80 dark:bg-dark-bg-secondary/80 p-6 rounded-xl shadow-xl dark:shadow-dark-xl border border-gray-200/50 dark:border-dark-border/50 space-y-4 backdrop-blur-md transition-all duration-300 hover:shadow-2xl dark:hover:shadow-dark-2xl">
                <h2 className="font-bold text-xl text-gray-800 dark:text-dark-text-primary flex items-center">
                    <Server className="w-5 h-5 mr-2 text-indigo-500 dark:text-dark-accent-purple" /> {t('mqttConnectionDefaults')}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Checkboxes */}
                    <label className="flex items-center gap-3 p-3 bg-gray-50/80 dark:bg-dark-bg-tertiary/50 rounded-lg cursor-pointer hover:bg-gray-100/80 dark:hover:bg-slate-700/60 transition-all duration-300 backdrop-blur-sm border border-gray-200/30 dark:border-gray-600/30 hover:border-indigo-300/50 dark:hover:border-purple-500/50">
                        <input
                            type="checkbox"
                            checked={settings.mqtt.autoReconnect}
                            onChange={(e) => handleChange('mqtt', 'autoReconnect', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 dark:text-dark-accent-purple rounded"
                        />
                        <span className="text-gray-700 dark:text-dark-text-secondary">{t('autoReconnect')}</span>
                    </label>
                    <label className="flex items-center gap-3 p-3 bg-gray-50/80 dark:bg-dark-bg-tertiary/50 rounded-lg cursor-pointer hover:bg-gray-100/80 dark:hover:bg-slate-700/60 transition-all duration-300 backdrop-blur-sm border border-gray-200/30 dark:border-gray-600/30 hover:border-indigo-300/50 dark:hover:border-purple-500/50">
                        <input
                            type="checkbox"
                            checked={settings.mqtt.saveCredentials}
                            onChange={(e) => handleChange('mqtt', 'saveCredentials', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 dark:text-dark-accent-purple rounded"
                        />
                        <span className="text-gray-700 dark:text-dark-text-secondary">{t('saveCredentials')}</span>
                    </label>
                    <label className="flex items-center gap-3 p-3 bg-gray-50/80 dark:bg-dark-bg-tertiary/50 rounded-lg cursor-pointer hover:bg-gray-100/80 dark:hover:bg-slate-700/60 transition-all duration-300 backdrop-blur-sm border border-gray-200/30 dark:border-gray-600/30 hover:border-indigo-300/50 dark:hover:border-purple-500/50">
                        <input
                            type="checkbox"
                            checked={settings.mqtt.confirmDisconnect}
                            onChange={(e) => handleChange('mqtt', 'confirmDisconnect', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 dark:text-dark-accent-purple rounded"
                        />
                        <span className="text-gray-700 dark:text-dark-text-secondary">{t('confirmDisconnect')}</span>
                    </label>
                    
                    {/* Numeric Inputs */}
                    <div className="space-y-4 md:space-y-0 md:col-span-2 grid md:grid-cols-4 gap-4 pt-2">
                        {[
                            { label: t('defaultTimeout'), key: "defaultTimeout" },
                            { label: t('keepAlive'), key: "keepAlive" },
                            { label: t('maxReconnectAttempts'), key: "maxReconnectAttempts" },
                            { label: t('reconnectInterval'), key: "reconnectInterval" }
                        ].map(({ label, key }) => (
                            <div key={key}>
                                <label className="block text-sm font-medium text-gray-600 dark:text-dark-text-secondary mb-1">{label}</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={settings.mqtt[key]}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        // Allow empty string for clearing, otherwise parse as integer
                                        handleChange('mqtt', key, val === '' ? '' : parseInt(val, 10) || 0);
                                    }}
                                    className="w-full border border-gray-300/50 dark:border-dark-border/50 rounded-lg px-3 py-2 bg-white/80 dark:bg-dark-bg-tertiary/80 text-gray-900 dark:text-dark-text-primary focus:ring-2 focus:ring-indigo-500/50 dark:focus:ring-dark-accent-purple/50 focus:border-indigo-500 dark:focus:border-dark-accent-purple transition-all duration-300 backdrop-blur-sm shadow-sm hover:shadow-md"
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Application Settings */}
            <section className="bg-white/80 dark:bg-dark-bg-secondary/80 p-6 rounded-xl shadow-xl dark:shadow-dark-xl border border-gray-200/50 dark:border-dark-border/50 space-y-4 backdrop-blur-md transition-all duration-300 hover:shadow-2xl dark:hover:shadow-dark-2xl">
                <h2 className="font-bold text-xl text-gray-800 dark:text-dark-text-primary flex items-center">
                    <SettingsIcon className="w-5 h-5 mr-2 text-indigo-500 dark:text-dark-accent-purple" /> {t('applicationPreferences')}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <label className="flex items-center gap-3 p-3 bg-gray-50/80 dark:bg-dark-bg-tertiary/50 rounded-lg cursor-pointer hover:bg-gray-100/80 dark:hover:bg-slate-700/60 transition-all duration-300 backdrop-blur-sm border border-gray-200/30 dark:border-gray-600/30 hover:border-indigo-300/50 dark:hover:border-purple-500/50">
                        <input
                            type="checkbox"
                            checked={settings.app.showNotifications}
                            onChange={(e) => handleChange('app', 'showNotifications', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 dark:text-dark-accent-purple rounded"
                        />
                        <span className="text-gray-700 dark:text-dark-text-secondary">{t('showNotifications')}</span>
                    </label>
                    <label className="flex items-center gap-3 p-3 bg-gray-50/80 dark:bg-dark-bg-tertiary/50 rounded-lg cursor-pointer hover:bg-gray-100/80 dark:hover:bg-slate-700/60 transition-all duration-300 backdrop-blur-sm border border-gray-200/30 dark:border-gray-600/30 hover:border-indigo-300/50 dark:hover:border-purple-500/50">
                        <input
                            type="checkbox"
                            checked={settings.app.jsonHighlighting}
                            onChange={(e) => handleChange('app', 'jsonHighlighting', e.target.checked)}
                            className="form-checkbox h-5 w-5 text-indigo-600 dark:text-dark-accent-purple rounded"
                        />
                        <span className="text-gray-700 dark:text-dark-text-secondary">{t('jsonHighlighting')}</span>
                    </label>
                    <div>
                        <label className="block text-sm font-medium text-gray-600 dark:text-dark-text-secondary mb-1">{t('logLevel')}</label>
                        <select
                            title="Show logs at this severity and above (Debug = most, Error = least)"
                            aria-label="Log level - Show logs at this severity and above"
                            value={settings.app.logLevel}
                            onChange={(e) => handleChange('app', 'logLevel', e.target.value)}
                            className="w-full border border-gray-300 dark:border-dark-border rounded-lg px-3 py-2 bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-indigo-500 dark:focus:ring-dark-accent-purple focus:border-indigo-500 dark:focus:border-dark-accent-purple transition duration-150"
                        >
                            <option value="info">Info (Default)</option>
                            <option value="warning">Warning</option>
                            <option value="error">Error</option>
                            <option value="debug">Debug (Verbose)</option>
                        </select>
                    </div>
                    <button
                        onClick={handleClearHistory}
                        className="px-4 py-2 bg-red-600 dark:bg-dark-accent-red text-white rounded-lg font-semibold hover:bg-red-700 dark:hover:bg-red-600 transition shadow-md flex items-center justify-center gap-2 mt-4"
                    >
                        <AlertTriangle className="w-5 h-5" /> {t('clearAllHistory')}
                    </button>
                </div>
            </section>

            {/* AI Copilot Settings */}
            <section className="bg-white/80 dark:bg-dark-bg-secondary/80 p-6 rounded-xl shadow-xl dark:shadow-dark-xl border border-gray-200/50 dark:border-dark-border/50 space-y-4 mb-10 backdrop-blur-md transition-all duration-300 hover:shadow-2xl dark:hover:shadow-dark-2xl">
                <h2 className="font-bold text-xl text-gray-800 dark:text-dark-text-primary flex items-center">
                    <Zap className="w-5 h-5 mr-2 text-indigo-500 dark:text-dark-accent-purple" /> {t('aiCopilotSettings')}
                </h2>
                <label className="flex items-center gap-3 p-2 bg-gray-50 dark:bg-dark-bg-tertiary/50 rounded-lg cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-700 transition">
                    <input
                        type="checkbox"
                        checked={settings.ai.enabled}
                        onChange={(e) => handleChange('ai', 'enabled', e.target.checked)}
                        className="form-checkbox h-5 w-5 text-indigo-600 dark:text-dark-accent-purple rounded"
                    />
                    <span className="text-gray-700 dark:text-dark-text-secondary">{t('enableAiCopilot')}</span>
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-600 dark:text-dark-text-secondary mb-1">{t('apiKey')}</label>
                        <input
                            type="password"
                            value={settings.ai.apiKey}
                            onChange={(e) => handleChange('ai', 'apiKey', e.target.value)}
                            className="w-full border border-gray-300 dark:border-dark-border rounded-lg px-3 py-2 bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-indigo-500 dark:focus:ring-dark-accent-purple focus:border-indigo-500 dark:focus:border-dark-accent-purple transition duration-150"
                            placeholder="Enter your Gemini/GPT API Key"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-600 dark:text-dark-text-secondary mb-1">{t('model')}</label>
                        <input
                            list="ai-models"
                            value={settings.ai.model}
                            onChange={(e) => handleChange('ai', 'model', e.target.value)}
                            className="w-full border border-gray-300 dark:border-dark-border rounded-lg px-3 py-2 bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-indigo-500 dark:focus:ring-dark-accent-purple focus:border-indigo-500 dark:focus:border-dark-accent-purple transition duration-150"
                            placeholder="Type model name or choose from suggestions (e.g. gemini-2.5-flash)"
                            aria-label="AI model - type or choose a model name"
                            title="Type a model name or choose one of the suggested models. This allows using a custom model not listed here."
                        />
                        <datalist id="ai-models">
                            <option value="gemini-2.5-flash">Gemini-2.5-Flash</option>
                            <option value="gpt-3.5-turbo">GPT-3.5-Turbo</option>
                            <option value="gpt-4">GPT-4</option>
                        </datalist>
                        <p className="text-xs text-gray-500 dark:text-dark-text-muted mt-1">You can type a custom model identifier or pick a preset.</p>
                    </div>
                </div>
            </section>
        </div>
    );
}
