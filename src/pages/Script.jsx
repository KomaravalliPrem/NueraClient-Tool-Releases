import React, { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from 'react-router-dom';
import Prism from "prismjs";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-json";
import CodeEditor from '../components/CodeEditor';

import { FiUpload, FiSave, FiPlay, FiPlus, FiEdit, FiTrash } from "react-icons/fi"; // For icons
import { doToast } from "../utils/toastHelper";
import { useLanguage } from "../contexts/LanguageContext";

// Default script template - defined outside component to avoid recreation
const DEFAULT_SCRIPT_CONTENT = String.raw`/**
 * @description: Default script for processing MQTT payloads.
 * This function will be executed in a sandboxed environment for security.
 *
 * @param {any} value - The payload received (can be string, object, etc.).
 * @param {string} msgType - Message type, 'received' or 'publish'.
 * @param {number} index - Index of the message (if part of a sequence).
 * @returns {any} - The processed payload. This will be displayed in the output.
 * For analytics, this should return a value or an object
 * suitable for charting (e.g., a number, or an object with numeric properties).
 */
function handlePayload(value, msgType, index) {
    // If the input is a string (which it will be for plaintext)
    if (typeof value === 'string') {
        // First try to parse as JSON in case it's JSON format
        try {
            const parsed = JSON.parse(value);
            return parsed;
        } catch (e) {
            // If it's not JSON, try to parse the plaintext format
            // Look for temperature and humidity values
            let result = {};
            
            // Use regex to find temperature and humidity values
            const tempMatch = value.match(/temperature:\\s*(\\d+\\.?\\d*)/i);
            const humMatch = value.match(/humidity:\\s*(\\d+\\.?\\d*)/i);
            
            if (tempMatch) {
                result.temperature = parseFloat(tempMatch[1]);
            }
            if (humMatch) {
                result.humidity = parseFloat(humMatch[1]);
            }
            
            // If we found any values, return them
            if (Object.keys(result).length > 0) {
                return result;
            }
            
            // If we couldn't parse any values, return the original string
            return { message: value };
        }
    }
    
    // Handle objects (e.g., if input is already parsed)
    if (typeof value === 'object' && value !== null) {
        return value;
    }
    
    // For all other types, wrap in an object
    return { value: value };
}

// IMPORTANT: The 'execute' function is provided by the sandbox environment.
// Your script MUST call this function, passing your main payload handler (e.g., handlePayload).
// This registers your function so the main process can call it.
execute(handlePayload);`;

const DEFAULT_INPUT = `{
    "msg": "hello from sandbox!",
    "temperature": 25.5,
    "humidity": 60,
    "sensorId": "sensor_001"
}`;

const Script = () => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const highlightedOutputRef = useRef(null);
    const [isApiReady, setIsApiReady] = useState(false);

    // States for the script editor
    const [script, setScript] = useState(() => {
        // Try to load last script data synchronously on initial render
        if (window.api) {
            try {
                const lastData = window.api.getLastScriptData();
                if (lastData && lastData.script) {
                    return lastData.script;
                }
            } catch (e) {
                console.warn('Failed to load last script:', e);
            }
        }
        return DEFAULT_SCRIPT_CONTENT;
    });
    const [input, setInput] = useState(() => {
        // Try to load last input data synchronously on initial render
        if (window.api) {
            try {
                const lastData = window.api.getLastScriptData();
                if (lastData && lastData.input) {
                    return lastData.input;
                }
            } catch (e) {
                console.warn('Failed to load last input:', e);
            }
        }
        return DEFAULT_INPUT;
    });
    const [output, setOutput] = useState("");
    const [inputFormat, setInputFormat] = useState(() => {
        // Try to load last format data synchronously on initial render
        if (window.api) {
            try {
                const lastData = window.api.getLastScriptData();
                if (lastData && lastData.inputFormat) {
                    return lastData.inputFormat;
                }
            } catch (e) {
                console.warn('Failed to load last format:', e);
            }
        }
        return "JSON";
    });

    // States for analytics scripts
    const [scriptName, setScriptName] = useState("");
    const [selectedProfile, setSelectedProfile] = useState("");
    const [selectedTopic, setSelectedTopic] = useState("");
    const [availableProfiles, setAvailableProfiles] = useState([]);
    const [availableTopics, setAvailableTopics] = useState([]);
    const [savedScripts, setSavedScripts] = useState([]);
    const [editingScriptId, setEditingScriptId] = useState(null);
    // Save script data when it changes
    const saveScriptData = useCallback(() => {
        if (window.api && isApiReady) {
            window.api.saveScriptData({
                script,
                input,
                inputFormat
            });
        }
    }, [script, input, inputFormat, isApiReady]);

    // Runtime settings we care about (gated features)
    const [_showNotifications, setShowNotifications] = useState(() => (window.appSettings?.app?.showNotifications ?? true));
    const [jsonHighlighting, setJsonHighlighting] = useState(() => (window.appSettings?.app?.jsonHighlighting ?? true));


    // Use effect to save when script, input, or format changes
    useEffect(() => {
        if (isApiReady) {  // Only save if API is ready
            console.log('Saving script data:', { script, input, inputFormat });
            saveScriptData();
        }
    }, [script, input, inputFormat, saveScriptData, isApiReady]);

    // Fetch initial data (connections, subscriptions, saved scripts)
    useEffect(() => {
        if (window.api) {
            setIsApiReady(true);
            console.log("Script: window.api is ready.");

            const fetchInitialData = async () => {
                try {
                    const connections = await window.api.getConnections();
                    setAvailableProfiles(connections.map(conn => conn.name));

                    const scripts = await window.api.getMqttScripts();
                    setSavedScripts(scripts);

                    // Load last script data if not already loaded
                    const lastScriptData = await window.api.getLastScriptData();
                    console.log('Loaded last script data:', lastScriptData);
                    if (lastScriptData) {
                        // Only update if the current values are the defaults
                        if (script === DEFAULT_SCRIPT_CONTENT) {
                            setScript(lastScriptData.script || DEFAULT_SCRIPT_CONTENT);
                        }
                        if (input === DEFAULT_INPUT) {
                            setInput(lastScriptData.input || DEFAULT_INPUT);
                        }
                        if (inputFormat === "JSON") {
                            setInputFormat(lastScriptData.inputFormat || "JSON");
                        }
                    }
                } catch (error) {
                    console.error("Failed to fetch initial data for Script tab:", error);
                        doToast.t.error('failedToLoadConnectionsOrScripts');
                }
            };
            fetchInitialData();

            // Listen for script execution results from main process (for the Test button)
            const cleanupSuccess = window.api.onScriptExecutionResult((result) => {
                let formattedResult;
                if (typeof result === "string") {
                    try {
                        formattedResult = JSON.stringify(JSON.parse(result), null, 2);
                    } catch {
                        formattedResult = result;
                    }
                } else if (typeof result === 'object' && result !== null) {
                    formattedResult = JSON.stringify(result, null, 2);
                } else {
                    formattedResult = String(result);
                }
                setOutput(formattedResult);
                    doToast.t.success('scriptExecutedSuccessfully');
            });

            // Listen for script execution errors from main process
            const cleanupError = window.api.onScriptExecutionError((errorMsg) => {
                let displayError = "An unknown script error occurred.";
                if (typeof errorMsg === 'string') {
                    displayError = `Script Error:\n${errorMsg}`;
                    const firstLine = errorMsg.split('\n')[0];
                        doToast.t.error('scriptExecutionFailed', { error: firstLine });
                } else if (errorMsg && typeof errorMsg === 'object' && errorMsg.message) {
                    displayError = `Script Error: ${errorMsg.message}\n${errorMsg.stack || ''}`;
                        doToast.t.error('scriptExecutionFailed', { error: errorMsg.message });
                } else {
                        doToast.t.error('scriptExecutionFailedCheckOutput');
                }
                setOutput(displayError);
            });

            // Listen for runtime settings updates (preload/main broadcast)
            let cleanupSettingsListener = null;
            if (window.api && typeof window.api.onSettingsUpdated === 'function') {
                try {
                    cleanupSettingsListener = window.api.onSettingsUpdated((newSettings) => {
                        // newSettings is the full settings object
                        setShowNotifications(newSettings?.app?.showNotifications ?? true);
                        setJsonHighlighting(newSettings?.app?.jsonHighlighting ?? true);
                    });
                } catch (e) {
                    console.warn('Script.jsx: failed to subscribe to onSettingsUpdated', e);
                }
            }

            // Also listen to the legacy DOM event used elsewhere
            const domHandler = (e) => {
                const data = e?.detail || e;
                setShowNotifications(data?.app?.showNotifications ?? (window.appSettings?.app?.showNotifications ?? true));
                setJsonHighlighting(data?.app?.jsonHighlighting ?? (window.appSettings?.app?.jsonHighlighting ?? true));
            };
            window.addEventListener('app-settings-changed', domHandler);

            return () => {
                cleanupSuccess();
                cleanupError();
                if (typeof cleanupSettingsListener === 'function') cleanupSettingsListener();
                window.removeEventListener('app-settings-changed', domHandler);
            };

        } else {
            console.warn("Script: window.api NOT ready. Retrying...");
        }
    }, []);

    // Effect to update available topics when selectedProfile changes
    useEffect(() => {
        const fetchTopics = async () => {
            if (selectedProfile && window.api) {
                try {
                    const persistedSubscriptions = await window.api.getPersistedSubscriptions();
                    const topicsForProfile = persistedSubscriptions
                        .filter(sub => sub.profileName === selectedProfile)
                        .map(sub => sub.topic);
                    setAvailableTopics(topicsForProfile);
                    // Reset selected topic if the current one is not in the new list
                    if (!topicsForProfile.includes(selectedTopic)) {
                        setSelectedTopic("");
                    }
                } catch (error) {
                    console.error("Failed to fetch topics for selected profile:", error);
                        doToast.t.error('failedToLoadTopics');
                }
            } else {
                setAvailableTopics([]);
                setSelectedTopic("");
            }
        };
        fetchTopics();
    }, [selectedProfile, selectedTopic]); // Depend on selectedProfile and selectedTopic

    // Manually highlight and set innerHTML for the output
    useEffect(() => {
        if (highlightedOutputRef.current) {
            let lang = 'text';
            try {
                JSON.parse(output);
                lang = 'json';
            } catch {
                // Not JSON, keep as text or try other heuristics if needed
            }

            if (jsonHighlighting && Prism.languages) {
                const language = Prism.languages[lang] || Prism.languages.text;
                const highlightedHtml = Prism.highlight(output, language, lang);
                highlightedOutputRef.current.innerHTML = highlightedHtml;
            } else {
                // Do not inject HTML when highlighting is disabled. Use textContent for safety.
                highlightedOutputRef.current.textContent = output;
            }
        }
    }, [output, jsonHighlighting]);

    // Function to run the user's script by sending it to the main process
    const runScript = async () => {
        if (!isApiReady || !window.api.runScriptInSandbox) {
            doToast.t.error('electronApiNotAvailable');
            return;
        }

        try {
            let payloadToSend;
            // For JSON format, try to parse the input
            if (inputFormat === "JSON") {
                try {
                    payloadToSend = JSON.parse(input);
                } catch (e) {
                    doToast.t.error('inputNotValidJson');
                    setOutput(`Input Parsing Error: ${e.message}\nPlease ensure input is valid JSON or select Plaintext format.`);
                    return;
                }
            } else {
                // For Plaintext, send the raw string
                payloadToSend = input;
            }

            // Show execution state immediately
            setOutput("Executing script... Awaiting result from sandbox.");
            console.log('Running script with payload:', payloadToSend);

            // Send script and input to main process for sandboxed execution
            const result = await window.api.runScriptInSandbox(script, payloadToSend, "publish", 0);
            
            // If we don't receive a result within 5 seconds, this will reject
            if (!result || !result.success) {
                throw new Error(result?.error || 'Script execution failed');
            }
            
        } catch (e) {
            const errorMsg = `Failed to execute script: ${e.message}`;
            console.error(errorMsg);
            setOutput(errorMsg);
            doToast.t.error('scriptExecutionFailedGeneric');
        }
    };

    // ⭐ NEW: Handle saving the script for analytics
    const handleSaveAnalyticsScript = async () => {
        if (!isApiReady || !window.api.saveMqttScript) {
            doToast.t.error('electronApiNotAvailable');
            return;
        }
        if (!scriptName.trim()) {
            doToast.t.error('scriptNameCannotBeEmpty');
            return;
        }
        if (!selectedProfile || !selectedTopic) {
            doToast.t.error('selectProfileAndTopic');
            return;
        }

        const scriptData = {
            id: editingScriptId || crypto.randomUUID(), // Use existing ID if editing, otherwise new
            name: scriptName.trim(),
            profileName: selectedProfile,
            topic: selectedTopic,
            scriptContent: script,
            createdAt: editingScriptId ? savedScripts.find(s => s.id === editingScriptId)?.createdAt : Date.now(),
            updatedAt: Date.now()
        };

        try {
            const response = await window.api.saveMqttScript(scriptData);
                if (response.success) {
                doToast.success(response.message);
                // Refresh the list of saved scripts
                const updatedScripts = await window.api.getMqttScripts();
                setSavedScripts(updatedScripts);
                // Reset form
                setScriptName("");
                setSelectedProfile("");
                setSelectedTopic("");
                setScript(DEFAULT_SCRIPT_CONTENT);
                setEditingScriptId(null);
                } else {
                doToast.error(response.message);
            }
        } catch (error) {
            console.error("Error saving analytics script:", error);
                doToast.error(`Failed to save script: ${error.message}`);
        }
    };

    // ⭐ NEW: Handle loading a saved script into the editor
    const handleLoadScript = (scriptToLoad) => {
        setScriptName(scriptToLoad.name);
        setSelectedProfile(scriptToLoad.profileName);
        setSelectedTopic(scriptToLoad.topic);
        setScript(scriptToLoad.scriptContent);
        setEditingScriptId(scriptToLoad.id);
        doToast.t.info('scriptLoaded', { name: scriptToLoad.name });
    };

    // ⭐ NEW: Handle deleting a saved script
    const handleDeleteScript = async (scriptNameToDelete) => {
        if (!isApiReady || !window.api.deleteMqttScript) {
            doToast.t.error('electronApiNotAvailable');
            return;
        }
        // Replace window.confirm with a custom modal for better UX in Electron
        const confirmed = await new Promise(resolve => {
            // Implement a custom confirmation modal here.
            // For now, simulating with a direct resolve true/false.
            // In a real app, you'd show a modal and resolve based on user's button click.
            if (window.confirm(`Are you sure you want to delete the script "${scriptNameToDelete}"?`)) {
                resolve(true);
            } else {
                resolve(false);
            }
        });

            if (confirmed) {
            try {
                const response = await window.api.deleteMqttScript(scriptNameToDelete);
                if (response.success) {
                        doToast.success(response.message);
                    const updatedScripts = await window.api.getMqttScripts();
                    setSavedScripts(updatedScripts);
                    // If the deleted script was the one being edited, clear the editor
                    if (scriptNameToDelete === scriptName && editingScriptId) {
                        setScriptName("");
                        setSelectedProfile("");
                        setSelectedTopic("");
                        setScript(DEFAULT_SCRIPT_CONTENT);
                        setEditingScriptId(null);
                    }
                    } else {
                    doToast.error(response.message);
                }
            } catch (error) {
                console.error("Error deleting script:", error);
                    doToast.error(`Failed to delete script: ${error.message}`);
            }
        }
    };

    // Original handleImport (kept for general file import)
    const handleImport = async () => {
        if (!isApiReady || !window.api.openFile || !window.api.readFile) {
            doToast.error("Electron API not ready for file import.");
            return;
        }

        try {
            const filePaths = await window.api.openFile({
                properties: ['openFile'],
                filters: [{ name: 'JavaScript Files', extensions: ['js'] }]
            });

            if (filePaths && filePaths.length > 0) {
                const filePath = filePaths[0];
                const content = await window.api.readFile(filePath);
                setScript(content);
                // Clear analytics script specific fields when importing a generic file
                setScriptName("");
                setSelectedProfile("");
                setSelectedTopic("");
                setEditingScriptId(null);
                doToast.success(`Successfully imported: ${filePath.split(/[\\/]/).pop()}`);
            } else {
                doToast.info("File import cancelled.");
            }
        } catch (error) {
            console.error("Error importing script file:", error);
            doToast.error(`Failed to import file: ${error.message}`);
        }
    };

    // Original handleSave (kept for general file save)
    const handleSave = async () => {
        if (!isApiReady || !window.api.showSaveDialog || !window.api.writeFile) {
            doToast.t.error('electronApiNotAvailable');
            return;
        }

        try {
            const result = await window.api.showSaveDialog({
                title: 'Save Script',
                defaultPath: 'my_script.js',
                filters: [{ name: 'JavaScript Files', extensions: ['js'] }]
            });

            if (!result.canceled && result.filePath) {
                await window.api.writeFile(result.filePath, script);
                doToast.t.success('scriptSavedToFile', { file: result.filePath.split(/[\\/]/).pop() });
            } else {
                doToast.t.info('scriptSaveCancelled');
            }
        } catch (error) {
            console.error("Error saving script file:", error);
            doToast.t.error('failedToSaveFile', { error: error.message });
        }
    };

    return (
        <div className="p-6 bg-gradient-to-br from-white to-[#fdf6f9] dark:from-dark-bg-primary dark:to-slate-900 min-h-screen text-gray-900 dark:text-dark-text-primary font-sans transition-colors duration-300">
            {/* Back button */}
            <button
                onClick={() => navigate("/")}
                className="px-4 py-2 mb-6 rounded-md bg-purple-600 dark:bg-dark-accent-purple text-white hover:bg-purple-700 dark:hover:bg-purple-600 shadow-md transition self-start flex items-center gap-2 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
            >
                <span className="text-lg">&larr;</span> {t('backToDashboard')}
            </button>

            <h1 className="text-2xl font-bold text-purple-700 dark:text-dark-accent-purple mb-4 border-b border-purple-300 dark:border-dark-border pb-3">{t('scriptTestingAnalytics')}</h1>

            {/* Script Editing Block */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-4 rounded-xl border border-purple-200 dark:border-dark-border shadow-lg dark:shadow-dark-lg mb-6 transition-colors duration-300">
                <div className="flex justify-between items-center mb-2">
                    <select
                        className="border border-purple-300 dark:border-dark-border px-2 py-1 rounded text-sm bg-gray-50 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                        defaultValue="JavaScript"
                    >
                        <option value="JavaScript">{t('javascript')}</option>
                    </select>

                    <div className="flex gap-2">
                        <button
                            onClick={handleImport}
                            className="flex items-center gap-1 border border-purple-300 dark:border-dark-border px-3 py-1 rounded text-sm text-purple-700 dark:text-dark-accent-purple hover:bg-purple-100 dark:hover:bg-slate-700 transition focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                        >
                            <FiUpload size={14} /> {t('importJsFile')}
                        </button>
                        <button
                            onClick={handleSave}
                            className="bg-gray-600 dark:bg-slate-600 hover:bg-gray-700 dark:hover:bg-slate-500 text-white px-4 py-1 text-sm rounded shadow-md transition focus:outline-none focus:ring-2 focus:ring-gray-500 dark:focus:ring-slate-500"
                        >
                            <FiSave size={14} /> {t('saveToFile')}
                        </button>
                    </div>
                </div>

                <CodeEditor
                    value={script}
                    onChange={setScript}
                />
            </div>

            {/* Input Section */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-4 rounded-xl border border-purple-200 dark:border-dark-border shadow-lg dark:shadow-dark-lg mb-4 transition-colors duration-300">
                <div className="flex justify-between items-center mb-2">
                    <h2 className="font-semibold text-purple-700 dark:text-dark-accent-purple">{t('testInput')}</h2>
                    <button
                        onClick={runScript}
                        className="bg-purple-600 dark:bg-dark-accent-purple hover:bg-purple-700 dark:hover:bg-purple-600 text-white px-4 py-1 rounded text-sm shadow-md transition focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple flex items-center gap-1"
                    >
                        <FiPlay size={14} /> {t('testCurrentScript')}
                    </button>
                </div>
                <textarea
                    rows="8"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    className="w-full font-mono text-sm p-3 rounded border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary resize-y min-h-[100px] focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple custom-scrollbar"
                    spellCheck="false"
                />
                <div className="mt-2">
                    <label className="text-sm text-gray-700 dark:text-dark-text-secondary mr-2">{t('format')}:</label>
                    <select
                        value={inputFormat}
                        onChange={(e) => setInputFormat(e.target.value)}
                        className="p-1 border border-gray-300 dark:border-dark-border rounded text-sm bg-gray-50 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                    >
                        <option value="JSON">{t('json')}</option>
                        <option value="Plaintext">{t('plaintext')}</option>
                    </select>
                </div>
            </div>

            {/* Output */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-4 rounded-xl border border-purple-200 dark:border-dark-border shadow-lg dark:shadow-dark-lg mb-6 transition-colors duration-300">
                <h2 className="font-semibold text-purple-700 dark:text-dark-accent-purple mb-2">{t('testOutput')}</h2>
                <pre className="bg-gray-50 dark:bg-slate-800 p-3 border border-gray-300 dark:border-dark-border rounded text-sm overflow-auto custom-scrollbar max-h-[250px] text-gray-900 dark:text-dark-text-primary">
                    <code
                        ref={highlightedOutputRef}
                        className="language-json"
                    >
                        {/* Initial content can be empty, will be filled by useEffect */}
                    </code>
                </pre>
            </div>

            {/* Analytics Script Management Section */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-4 rounded-xl border border-purple-200 dark:border-dark-border shadow-lg dark:shadow-dark-lg mb-6 transition-colors duration-300">
                <h2 className="text-xl font-bold text-purple-700 dark:text-dark-accent-purple mb-3 border-b border-purple-300 dark:border-dark-border pb-2">{t('analyticsScriptConfig')}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                        <label htmlFor="scriptName" className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">{t('scriptName')}:</label>
                        <input
                            type="text"
                            id="scriptName"
                            value={scriptName}
                            onChange={(e) => setScriptName(e.target.value)}
                            placeholder={t('scriptNamePlaceholder')}
                            className="w-full p-2 border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                        />
                    </div>
                    <div>
                        <label htmlFor="profileSelect" className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">{t('associateWithProfile')}:</label>
                        <select
                            id="profileSelect"
                            value={selectedProfile}
                            onChange={(e) => setSelectedProfile(e.target.value)}
                            className="w-full p-2 border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                        >
                            <option value="">{t('selectProfile')}</option>
                            {availableProfiles.map(profile => (
                                <option key={profile} value={profile}>{profile}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="topicSelect" className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">{t('associateWithTopic')}:</label>
                        <select
                            id="topicSelect"
                            value={selectedTopic}
                            onChange={(e) => setSelectedTopic(e.target.value)}
                            className="w-full p-2 border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                            disabled={!selectedProfile || availableTopics.length === 0}
                        >
                            <option value="">{t('selectTopic')}</option>
                            {availableTopics.map(topic => (
                                <option key={topic} value={topic}>{topic}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <button
                    onClick={handleSaveAnalyticsScript}
                    className="bg-blue-600 dark:bg-dark-accent-blue hover:bg-blue-700 dark:hover:bg-blue-500 text-white px-4 py-2 rounded-md shadow-md transition focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-dark-accent-blue flex items-center gap-2 transform hover:scale-105"
                >
                    <FiSave size={16} /> {editingScriptId ? t('updateAnalyticsScript') : t('saveAsAnalyticsScript')}
                </button>
            </div>

            {/* Saved Analytics Scripts List */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-4 rounded-xl border border-purple-200 dark:border-dark-border shadow-lg dark:shadow-dark-lg mb-6 transition-colors duration-300">
                <h2 className="text-xl font-bold text-purple-700 dark:text-dark-accent-purple mb-3 border-b border-purple-300 dark:border-dark-border pb-2">{t('savedAnalyticsScripts')}</h2>
                {savedScripts.length === 0 ? (
                    <p className="text-gray-600 dark:text-dark-text-secondary italic">{t('noAnalyticsScripts')}</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200 dark:divide-dark-border">
                            <thead className="bg-gray-50 dark:bg-dark-bg-tertiary">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-dark-text-secondary uppercase tracking-wider">{t('name')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-dark-text-secondary uppercase tracking-wider">{t('profile')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-dark-text-secondary uppercase tracking-wider">{t('topic')}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-dark-text-secondary uppercase tracking-wider">{t('actions')}</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-dark-bg-secondary divide-y divide-gray-200 dark:divide-dark-border">
                                {savedScripts.map((scriptItem) => (
                                    <tr key={scriptItem.id} className="hover:bg-gray-50 dark:hover:bg-slate-700 transition">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-dark-text-primary">{scriptItem.name}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-dark-text-secondary">{scriptItem.profileName}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-dark-text-secondary">{scriptItem.topic}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <button
                                                onClick={() => handleLoadScript(scriptItem)}
                                                className="text-indigo-600 dark:text-dark-accent-purple hover:text-indigo-900 dark:hover:text-purple-400 mr-3"
                                                title="Load Script"
                                            >
                                                <FiEdit size={18} />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteScript(scriptItem.name)}
                                                className="text-red-600 dark:text-dark-accent-red hover:text-red-900 dark:hover:text-red-400"
                                                title="Delete Script"
                                            >
                                                <FiTrash size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Script;

