// src/pages/Profile.jsx (FIXED CODE)
import { useState, useEffect, useCallback } from "react"; // ⭐ ADDED useEffect, useCallback
import BackButton from "../components/BackButton"; // Assuming this is defined
import { Settings, RefreshCw, Globe, Server, Save, User } from 'lucide-react'; 

// Helper Component for a clean Toggle Switch UI (no changes needed here)
const SettingToggle = ({ label, checked, onChange, icon: Icon }) => (
    <div className="flex items-center justify-between py-3 border-b border-gray-100 last:border-b-0">
        <div className="flex items-center">
            {Icon && <Icon className="w-5 h-5 text-indigo-500 mr-3" />}
            <span className="text-gray-700 text-base">{label}</span>
        </div>
        <button
            onClick={onChange}
            className={`relative inline-flex flex-shrink-0 h-6 w-11 border-2 border-transparent rounded-full cursor-pointer transition-colors ease-in-out duration-200 ${
                checked ? 'bg-indigo-600' : 'bg-gray-200'
            } focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500`}
        >
            <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform ring-0 transition ease-in-out duration-200 ${
                    checked ? 'translate-x-5' : 'translate-x-0'
                }`}
            />
        </button>
    </div>
);

export default function Profile() {
    // ⭐ 1. INITIAL STATE: Use a single state object and a loading flag
    const [settings, setSettings] = useState(null); 
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [initialSettings, setInitialSettings] = useState(null); // To store original for Reset

    // --- Data Fetching Logic (On Mount) ---
    const fetchSettings = useCallback(async () => {
        try {
            // ⭐ Call the new IPC API to get saved settings
            const savedSettings = await window.api.getUserSettings();
            setSettings(savedSettings);
            setInitialSettings(savedSettings); // Save for reset functionality
        } catch (error) {
            console.error("Failed to load user settings:", error);
            // Fallback to defaults or show error
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSettings();
    }, [fetchSettings]);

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
                window.alert("mqtt-view\nSettings Saved!"); 
            } else {
                window.alert(`Error: ${response.message}`);
            }
        } catch (error) {
            window.alert(`Save failed: ${error.message}`);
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
        <div className="p-6 max-w-4xl mx-auto space-y-8">
            <BackButton to="/" />

            {/* --- Header Section with Avatar --- */}
            <header className="flex items-center space-x-4">
                <div className="bg-indigo-600 text-white w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold">
                    {initials} {/* ⭐ Use dynamic initials */}
                </div>
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">User Profile</h1>
                    <p className="text-sm text-gray-500">Manage your application and user preferences.</p>
                </div>
            </header>

            {/* --- User Info --- */}
            <div className="bg-white shadow-xl rounded-xl p-6 border border-gray-200">
                <h2 className="text-xl font-semibold mb-4 text-gray-800 flex items-center">
                    <User className="w-5 h-5 mr-2 text-indigo-500" /> User Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-gray-600 text-sm mb-2 font-medium">Nickname (Editable)</label>
                        <input
                            type="text"
                            value={nickname}
                            // ⭐ Use generic handleChange
                            onChange={(e) => handleChange('nickname', e.target.value)} 
                            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                        />
                    </div>
                    <div>
                        <label className="block text-gray-600 text-sm mb-2 font-medium">Platform (Read-Only)</label>
                        <input
                            type="text"
                            // You should ideally get this from a 'window.api.getPlatform()' call in a real app
                            value="Windows 10" 
                            readOnly
                            className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                    </div>
                </div>
            </div>

            {/* --- Preferences --- */}
            <div className="bg-white shadow-xl rounded-xl p-6 border border-gray-200">
                <h2 className="text-xl font-semibold mb-4 text-gray-800 flex items-center">
                    <Settings className="w-5 h-5 mr-2 text-indigo-500" /> General Preferences
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Theme Selector */}
                    <div>
                        <label className="block text-sm text-gray-600 mb-2 font-medium">Application Theme</label>
                        <select
                            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                            value={theme}
                            // ⭐ Use generic handleChange
                            onChange={(e) => handleChange('theme', e.target.value)} 
                        >
                            <option value="Light">Light ☀️</option>
                            <option value="Dark">Dark 🌙</option>
                            <option value="System">System Default 🖥️</option>
                        </select>
                    </div>

                    {/* Language Selector */}
                    <div>
                        <label className="block text-sm text-gray-600 mb-2 font-medium">Interface Language</label>
                        <select
                            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                            value={language}
                            // ⭐ Use generic handleChange
                            onChange={(e) => handleChange('language', e.target.value)} 
                        >
                            <option value="English">English</option>
                            <option value="Hindi">Hindi</option>
                            <option value="Spanish">Spanish</option>
                        </select>
                    </div>

                    {/* Toggles use the new SettingToggle component */}
                    <div className="col-span-1 sm:col-span-2 space-y-1">
                        <SettingToggle 
                            label="Auto Resubscribe on Connection" 
                            checked={autoResubscribe} 
                            // ⭐ Use generic handleChange
                            onChange={() => handleChange('autoResubscribe', !autoResubscribe)} 
                            icon={Server}
                        />
                        <SettingToggle 
                            label="Automatically Check for Updates" 
                            checked={autoCheckForUpdates} 
                            // ⭐ Use generic handleChange
                            onChange={() => handleChange('autoCheckForUpdates', !autoCheckForUpdates)} 
                            icon={RefreshCw}
                        />
                    </div>
                </div>
            </div>

            {/* --- App Info (kept for completeness) --- */}
            <div className="bg-white shadow-xl rounded-xl p-6 border border-gray-200">
                <h2 className="text-xl font-semibold mb-4 text-gray-800 flex items-center">
                    <Globe className="w-5 h-5 mr-2 text-indigo-500" /> Application Details
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-gray-600 text-sm mb-2 font-medium">Version</label>
                        <input
                            type="text"
                            value="v1.0.0"
                            readOnly
                            className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                    </div>
                    <div>
                        <label className="block text-gray-600 text-sm mb-2 font-medium">Build Type</label>
                        <input
                            type="text"
                            value="Production"
                            readOnly
                            className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                    </div>
                </div>
            </div>

            {/* --- Action Buttons --- */}
            <div className="flex justify-end space-x-4 pt-4">
                <button 
                    className="px-6 py-2 bg-gray-200 hover:bg-gray-300 text-sm rounded-lg font-medium transition duration-150"
                    onClick={handleReset} // ⭐ Implemented reset
                    disabled={isSaving || isLoading}
                >
                    Reset to Defaults
                </button>
                <button 
                    className={`px-6 py-2 text-sm rounded-lg font-semibold flex items-center transition duration-150 shadow-md ${
                        isSaving 
                        ? 'bg-indigo-400 cursor-not-allowed' 
                        : 'bg-indigo-600 hover:bg-indigo-700'
                    } text-white`}
                    onClick={handleSave}
                    disabled={isSaving || isLoading} // ⭐ Disable while saving/loading
                >
                    <Save className="w-4 h-4 mr-2" /> 
                    {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
            </div>
        </div>
    );
}
