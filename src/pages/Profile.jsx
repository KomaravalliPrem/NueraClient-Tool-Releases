// src/pages/Profile.jsx (FIXED CODE)
import { useState, useEffect, useCallback } from "react";
import BackButton from "../components/BackButton";
import { Settings, RefreshCw, Globe, Server, Save, User } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext'; 

// Helper Component for a clean Toggle Switch UI (no changes needed here)
const SettingToggle = ({ label, checked, onChange, icon: Icon }) => (
    <div className="flex items-center justify-between py-3 border-b border-gray-100 dark:border-dark-border last:border-b-0">
        <div className="flex items-center">
            {Icon && <Icon className="w-5 h-5 text-indigo-500 dark:text-dark-accent-purple mr-3" />}
            <span className="text-gray-700 dark:text-dark-text-secondary text-base">{label}</span>
        </div>
        <button
            onClick={onChange}
            className={`relative inline-flex flex-shrink-0 h-6 w-11 border-2 border-transparent rounded-full cursor-pointer transition-colors ease-in-out duration-200 ${
                checked ? 'bg-indigo-600 dark:bg-dark-accent-purple' : 'bg-gray-200 dark:bg-slate-600'
            } focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 dark:focus:ring-dark-accent-purple`}
        >
            <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white dark:bg-slate-200 shadow transform ring-0 transition ease-in-out duration-200 ${
                    checked ? 'translate-x-5' : 'translate-x-0'
                }`}
            />
        </button>
    </div>
);

export default function Profile() {
    const { t, changeLanguage } = useLanguage();
    // ⭐ 1. INITIAL STATE: Use a single state object and a loading flag
    const [settings, setSettings] = useState(null); 
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [initialSettings, setInitialSettings] = useState(null); // To store original for Reset
    const [appVersion, setAppVersion] = useState('Loading...');
    const [updateStatus, setUpdateStatus] = useState(null); // 'checking' | 'available' | 'downloading' | 'ready' | 'uptodate'
    const [updateInfo, setUpdateInfo] = useState(null);
    const [downloadProgress, setDownloadProgress] = useState(0);

    // --- Data Fetching Logic (On Mount) ---
    const fetchSettings = useCallback(async () => {
        try {
            // ⭐ Call the new IPC API to get saved settings
            const savedSettings = await window.api.getUserSettings();
            setSettings(savedSettings);
            setInitialSettings(savedSettings); // Save for reset functionality
            
            // Get app version from Electron
            if (window.api.getAppVersion) {
                const version = await window.api.getAppVersion();
                setAppVersion(version);
            }
        } catch (error) {
            console.error("Failed to load user settings:", error);
            // Fallback to defaults or show error
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSettings();
        
        // Setup update listeners
        const unsubAvailable = window.api.update.onUpdateAvailable((info) => {
            setUpdateStatus('available');
            setUpdateInfo(info);
        });
        
        const unsubDownloaded = window.api.update.onUpdateDownloaded((info) => {
            setUpdateStatus('ready');
            setUpdateInfo(info);
        });
        
        const unsubProgress = window.api.on('update-download-progress', (progress) => {
            setUpdateStatus('downloading');
            setDownloadProgress(progress.percent);
        });
        
        const unsubNotAvailable = window.api.on('update-not-available', () => {
            setUpdateStatus('uptodate');
        });
        
        return () => {
            unsubAvailable();
            unsubDownloaded();
            unsubProgress();
            unsubNotAvailable();
        };
    }, [fetchSettings]);
    
    const handleCheckUpdates = () => {
        setUpdateStatus('checking');
        window.api.update.checkForUpdates();
    };
    
    const handleInstallUpdate = () => {
        window.api.update.installAndRestart();
    };

    // Handle input changes generically
    const handleChange = (key, value) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    };

    // --- Save Logic ---
    const handleSave = async () => {
        if (!settings) return;
        setIsSaving(true);
        try {
            // ⭐ 2. Implement IPC call to save settings
            console.log('[Profile.jsx] Saving settings:', settings); // ⭐ DEBUG LOG
            console.log('[Profile.jsx] Auto Resubscribe value:', settings.autoResubscribe); // ⭐ DEBUG LOG
            
            const response = await window.api.saveUserSettings(settings);
            
            console.log('[Profile.jsx] Save response:', response); // ⭐ DEBUG LOG
            
            // This is just a basic alert, you should use a proper notification system (e.g., Toast)
            if (response.success) {
                // Update the initial settings to the new saved state
                setInitialSettings(settings);
                // Update language context immediately
                changeLanguage(settings.language);
                // Dispatch event for all components
                window.dispatchEvent(new CustomEvent('user-settings-changed', { detail: settings }));
                window.alert(t('settingsSaved')); 
            } else {
                window.alert(t('errorSavingSettings'));
            }
        } catch (error) {
            window.alert(t('errorSavingSettings'));
            console.error("Save error:", error);
        } finally {
            setIsSaving(false);
        }
    };
    
    // --- Reset Logic ---
    const handleReset = () => {
        if (initialSettings) {
            setSettings(initialSettings);
        }
    };

    // Show a loading state until data is loaded
    if (isLoading) {
        return <div className="p-6 text-center text-gray-500">Loading settings...</div>;
    }

    // ⭐ Destructure settings for cleaner use
    const { 
        nickname, theme, language,
        autoResubscribe, autoCheckForUpdates 
    } = settings;
    
    // Determine initials for the avatar
    const initials = nickname.split(' ').map(n => n[0]).join('').toUpperCase() || 'MD';


    return (
        <div className="p-6 max-w-4xl mx-auto space-y-8 bg-gradient-to-br from-white to-[#fdf6f9] dark:from-dark-bg-primary dark:to-slate-900 min-h-screen transition-colors duration-300">
            <BackButton to="/" />

            {/* --- Header Section with Avatar --- */}
            <header className="flex items-center space-x-4">
                <div className="bg-indigo-600 dark:bg-dark-accent-purple text-white w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold">
                    {initials} {/* ⭐ Use dynamic initials */}
                </div>
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-dark-text-primary">{t('userProfile')}</h1>
                    <p className="text-sm text-gray-500 dark:text-dark-text-muted">{t('managePreferences')}</p>
                </div>
            </header>

            {/* --- User Info --- */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm shadow-xl dark:shadow-dark-xl rounded-xl p-6 border border-gray-200 dark:border-dark-border transition-colors duration-300">
                <h2 className="text-xl font-semibold mb-4 text-gray-800 dark:text-dark-text-primary flex items-center">
                    <User className="w-5 h-5 mr-2 text-indigo-500 dark:text-dark-accent-purple" /> {t('userInformation')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-gray-600 dark:text-dark-text-secondary text-sm mb-2 font-medium">{t('nickname')}</label>
                        <input
                            type="text"
                            value={nickname}
                            // ⭐ Use generic handleChange
                            onChange={(e) => handleChange('nickname', e.target.value)} 
                            className="w-full p-3 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-indigo-500 dark:focus:ring-dark-accent-purple focus:border-indigo-500 dark:focus:border-dark-accent-purple transition duration-150"
                        />
                    </div>
                    <div>
                        <label className="block text-gray-600 dark:text-dark-text-secondary text-sm mb-2 font-medium">{t('platform')}</label>
                        <input
                            type="text"
                            // You should ideally get this from a 'window.api.getPlatform()' call in a real app
                            value="Windows 10" 
                            readOnly
                            className="w-full p-3 border border-gray-300 dark:border-dark-border rounded-lg bg-gray-50 dark:bg-slate-700 text-gray-500 dark:text-dark-text-muted"
                        />
                    </div>
                </div>
            </div>

            {/* --- Preferences --- */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm shadow-xl dark:shadow-dark-xl rounded-xl p-6 border border-gray-200 dark:border-dark-border transition-colors duration-300">
                <h2 className="text-xl font-semibold mb-4 text-gray-800 dark:text-dark-text-primary flex items-center">
                    <Settings className="w-5 h-5 mr-2 text-indigo-500 dark:text-dark-accent-purple" /> {t('generalPreferences')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Theme Selector */}
                    <div>
                        <label className="block text-sm text-gray-600 dark:text-dark-text-secondary mb-2 font-medium">{t('applicationTheme')}</label>
                        <select
                            className="w-full p-3 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-indigo-500 dark:focus:ring-dark-accent-purple focus:border-indigo-500 dark:focus:border-dark-accent-purple transition duration-150"
                            value={theme}
                            onChange={(e) => {
                                handleChange('theme', e.target.value);
                                // Apply theme immediately
                                if (e.target.value === 'Dark') {
                                    document.documentElement.classList.add('dark');
                                } else {
                                    document.documentElement.classList.remove('dark');
                                }
                            }} 
                        >
                            <option value="Light">Light ☀️</option>
                            <option value="Dark">Dark 🌙</option>
                        </select>
                    </div>

                    {/* Language Selector */}
                    <div>
                        <label className="block text-sm text-gray-600 dark:text-dark-text-secondary mb-2 font-medium">{t('interfaceLanguage')}</label>
                        <select
                            className="w-full p-3 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-indigo-500 dark:focus:ring-dark-accent-purple focus:border-indigo-500 dark:focus:border-dark-accent-purple transition duration-150"
                            value={language}
                            onChange={(e) => {
                                const newLang = e.target.value;
                                handleChange('language', newLang);
                            }} 
                        >
                            <option value="English">English 🇺🇸</option>
                            <option value="Hindi">हिन्दी 🇮🇳</option>
                            <option value="Chinese">中文 🇨🇳</option>
                        </select>
                    </div>

                    {/* Toggles use the new SettingToggle component */}
                    <div className="col-span-1 sm:col-span-2 space-y-1">
                        <SettingToggle 
                            label={t('autoResubscribe')} 
                            checked={autoResubscribe} 
                            // ⭐ Use generic handleChange
                            onChange={() => handleChange('autoResubscribe', !autoResubscribe)} 
                            icon={Server}
                        />
                        <SettingToggle 
                            label={t('autoCheckUpdates')} 
                            checked={autoCheckForUpdates} 
                            // ⭐ Use generic handleChange
                            onChange={() => handleChange('autoCheckForUpdates', !autoCheckForUpdates)} 
                            icon={RefreshCw}
                        />
                    </div>
                </div>
            </div>

            {/* --- Update Status Banner --- */}
            {updateStatus && (
                <div className={`rounded-xl p-4 border-2 ${
                    updateStatus === 'uptodate' ? 'bg-green-50 border-green-200' :
                    updateStatus === 'available' ? 'bg-blue-50 border-blue-200' :
                    updateStatus === 'downloading' ? 'bg-yellow-50 border-yellow-200' :
                    updateStatus === 'ready' ? 'bg-indigo-50 border-indigo-200' :
                    'bg-gray-50 border-gray-200'
                }`}>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            {updateStatus === 'uptodate' && (
                                <>
                                    <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center text-white text-xl">✓</div>
                                    <div>
                                        <p className="font-semibold text-green-800">Up to Date</p>
                                        <p className="text-sm text-green-600">You're running the latest version</p>
                                    </div>
                                </>
                            )}
                            {updateStatus === 'checking' && (
                                <>
                                    <RefreshCw className="w-10 h-10 text-gray-500 animate-spin" />
                                    <div>
                                        <p className="font-semibold text-gray-800">Checking for Updates...</p>
                                        <p className="text-sm text-gray-600">Please wait</p>
                                    </div>
                                </>
                            )}
                            {updateStatus === 'available' && updateInfo && (
                                <>
                                    <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white text-xl">↓</div>
                                    <div>
                                        <p className="font-semibold text-blue-800">Update Available</p>
                                        <p className="text-sm text-blue-600">Version {updateInfo.version} is downloading...</p>
                                    </div>
                                </>
                            )}
                            {updateStatus === 'downloading' && (
                                <>
                                    <div className="w-10 h-10 bg-yellow-500 rounded-full flex items-center justify-center text-white text-sm font-bold">
                                        {Math.round(downloadProgress)}%
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-semibold text-yellow-800">Downloading Update...</p>
                                        <div className="w-64 bg-yellow-200 rounded-full h-2 mt-1">
                                            <div className="bg-yellow-500 h-2 rounded-full transition-all" style={{width: `${downloadProgress}%`}}></div>
                                        </div>
                                    </div>
                                </>
                            )}
                            {updateStatus === 'ready' && updateInfo && (
                                <>
                                    <div className="w-10 h-10 bg-indigo-500 rounded-full flex items-center justify-center text-white text-xl">🎉</div>
                                    <div>
                                        <p className="font-semibold text-indigo-800">Update Ready!</p>
                                        <p className="text-sm text-indigo-600">Version {updateInfo.version} is ready to install</p>
                                    </div>
                                </>
                            )}
                        </div>
                        <div className="flex space-x-2">
                            {updateStatus === 'uptodate' && (
                                <button onClick={handleCheckUpdates} className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm font-medium transition">
                                    Check Again
                                </button>
                            )}
                            {updateStatus === 'ready' && (
                                <button onClick={handleInstallUpdate} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition">
                                    Restart & Install
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* --- App Info --- */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm shadow-xl dark:shadow-dark-xl rounded-xl p-6 border border-gray-200 dark:border-dark-border transition-colors duration-300">
                <h2 className="text-xl font-semibold mb-4 text-gray-800 dark:text-dark-text-primary flex items-center">
                    <Globe className="w-5 h-5 mr-2 text-indigo-500 dark:text-dark-accent-purple" /> {t('applicationDetails')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-gray-600 dark:text-dark-text-secondary text-sm mb-2 font-medium">{t('version')}</label>
                        <input
                            type="text"
                            value={appVersion}
                            readOnly
                            className="w-full p-3 border border-gray-300 dark:border-dark-border rounded-lg bg-gray-50 dark:bg-slate-700 text-gray-500 dark:text-dark-text-muted"
                        />
                    </div>
                    <div>
                        <label className="block text-gray-600 dark:text-dark-text-secondary text-sm mb-2 font-medium">{t('buildType')}</label>
                        <input
                            type="text"
                            value={t('production')}
                            readOnly
                            className="w-full p-3 border border-gray-300 dark:border-dark-border rounded-lg bg-gray-50 dark:bg-slate-700 text-gray-500 dark:text-dark-text-muted"
                        />
                    </div>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-200">
                    <button
                        onClick={() => window.location.hash = '/license'}
                        className="w-full px-4 py-2 bg-indigo-600 dark:bg-dark-accent-purple hover:bg-indigo-700 dark:hover:bg-purple-600 text-white rounded-lg font-medium transition"
                    >
                        {t('manageLicense')}
                    </button>
                </div>
            </div>

            {/* --- Action Buttons --- */}
            <div className="flex justify-end space-x-4 pt-4">
                <button 
                    className="px-6 py-2 bg-gray-200 dark:bg-slate-600 hover:bg-gray-300 dark:hover:bg-slate-500 text-gray-800 dark:text-dark-text-primary text-sm rounded-lg font-medium transition duration-150"
                    onClick={handleReset} // ⭐ Implemented reset
                    disabled={isSaving || isLoading}
                >
                    {t('resetToDefaults')}
                </button>
                <button 
                    className={`px-6 py-2 text-sm rounded-lg font-semibold flex items-center transition duration-150 shadow-md ${
                        isSaving 
                        ? 'bg-indigo-400 dark:bg-purple-700 cursor-not-allowed' 
                        : 'bg-indigo-600 dark:bg-dark-accent-purple hover:bg-indigo-700 dark:hover:bg-purple-600'
                    } text-white`}
                    onClick={handleSave}
                    disabled={isSaving || isLoading} // ⭐ Disable while saving/loading
                >
                    <Save className="w-4 h-4 mr-2" /> 
                    {isSaving ? t('saving') : t('saveChanges')}
                </button>
            </div>
        </div>
    );
}
