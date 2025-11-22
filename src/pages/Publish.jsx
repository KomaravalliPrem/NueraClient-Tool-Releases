// src/pages/Publish.jsx

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { doToast } from "../utils/toastHelper";
import { useLanguage } from '../contexts/LanguageContext';
import { FaFolderOpen } from "react-icons/fa"; // Using react-icons for convenience
import { CircleDot, Eye, Trash2 } from "lucide-react"; // Eye icon for Preview, Trash2 for deleting templates
import 'prismjs'; // For syntax highlighting
import 'prismjs/themes/prism-tomorrow.css'; // Dark theme for code preview

// Lazy load PrismJS components to avoid syntax parsing errors
if (typeof window !== 'undefined') {
    import('prismjs/components/prism-json').catch(() => {});
    import('prismjs/components/prism-markup').catch(() => {});
}

import logger from '../utils/logger';

// Assuming BackButton component exists at this path. Uncomment if you have this component.
// import BackButton from "../components/BackButton";


// Predefined templates for quick message composition
const predefinedTemplates = [
    {
        name: "Temperature Sensor",
        topic: "sensors/temperature",
        payload: '{"value": 22.5, "unit": "C"}',
        format: "JSON",
        qos: 0,
        retain: false,
        numMessages: 1, // Added for consistency
        delay: 0          // Added for consistency
    },
    {
        name: "Status Update",
        topic: "devices/status",
        payload: '{"status": "active", "timestamp": ' + Date.now() + '}',
        format: "JSON",
        qos: 1,
        retain: true,
        numMessages: 1, // Added for consistency
        delay: 0          // Added for consistency
    },
    {
        name: "Custom Alert",
        topic: "alerts/warning",
        payload: "High temperature detected! System ID: XYZ789",
        format: "Plain Text",
        qos: 2,
        retain: false,
        numMessages: 1, // Added for consistency
        delay: 0          // Added for consistency
    }
];

const Publish = () => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [connections, setConnections] = useState([]);
    const [publishTemplates, setPublishTemplates] = useState([]); // State for user-saved templates
    const [connectionName, setConnectionName] = useState("");
    const [topic, setTopic] = useState("");
    const [payload, setPayload] = useState("");
    const [format, setFormat] = useState("JSON");
    const [qos, setQos] = useState("0"); // Kept as string for select input
    const [retain, setRetain] = useState(false);
    // NEW: States for number of messages and delay
    const [numMessages, setNumMessages] = useState(1);
    const [delay, setDelay] = useState(0); // in milliseconds

    const [isApiReady, setIsApiReady] = useState(false);
    const [connectedClients, setConnectedClients] = useState(new Map()); // Map to store connected client info (profileName -> {profileName, clientId})
    const [showPreview, setShowPreview] = useState(false); // State for preview modal
    const [previewContent, setPreviewContent] = useState(''); // Content for preview modal
    const [previewLanguage, setPreviewLanguage] = useState('json'); // Language for syntax highlighting

    // New states for custom Save Template and Delete Confirmation Modals
    const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
    const [newTemplateName, setNewTemplateName] = useState('');
    const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
    const [templateToDeleteName, setTemplateToDeleteName] = useState('');

    // ⭐ NEW: State for custom connection dropdown visibility
    const [showConnectionDropdown, setShowConnectionDropdown] = useState(false);
    const connectionInputRef = useRef(null); // Ref for the connection input field


    // Effect to check for window.api readiness
    useEffect(() => {
        if (window.api) {
            setIsApiReady(true);
            logger.log("Publish: window.api is ready.");
        } else {
            logger.log("Publish: window.api NOT ready.");
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
        }
    }, []);

    // Callback to load all saved connections from Electron Store
    const loadConnections = useCallback(async () => {
        if (!isApiReady || !window.api || !window.api.getConnections) {
            logger.warn("Publish: API not ready for loading connections.");
            return;
        }
        try {
            const storedConnections = await window.api.getConnections();
            setConnections(storedConnections || []);
            logger.log("Publish: Connections loaded:", storedConnections);
        } catch (error) {
            console.error("Publish: Error loading connections:", error);
            setTimeout(() => doToast.t.error('failedToLoadProfiles'), 0);
        }
    }, [isApiReady]);

    // Callback to load all saved publishing templates
    const loadPublishTemplates = useCallback(async () => {
        if (!isApiReady || !window.api || !window.api.getPublishTemplates) {
            logger.warn("Publish: API not ready for loading templates.");
            return;
        }
        try {
            const storedTemplates = await window.api.getPublishTemplates();
            setPublishTemplates(storedTemplates || []);
            logger.log("Publish: Templates loaded:", storedTemplates);
        } catch (error) {
            console.error("Publish: Error loading templates:", error);
            setTimeout(() => doToast.t.error('failedToLoadPublishTemplates'), 0);
        }
    }, [isApiReady]);

    // Callback to get the initial connected client status from the main process
    const getInitialConnectedStatus = useCallback(async () => {
        if (!isApiReady || !window.api || !window.api.getConnectedClientInfo) {
            logger.warn("Publish: API not ready for initial connected status.");
            return;
        }
        try {
            const infoArray = await window.api.getConnectedClientInfo();
            const initialStates = new Map();
            infoArray.forEach(info => {
                initialStates.set(info.profileName, { profileName: info.profileName, clientId: info.clientId });
            });
            setConnectedClients(initialStates);
            logger.log("Publish: Initial connected states loaded:", initialStates);
        } catch (error) {
            console.error("Publish: Error getting initial connected client info:", error);
        }
    }, [isApiReady]);

    // NEW: Callback to load the last published message data
    const loadLastPublishedMessage = useCallback(async () => {
        if (!isApiReady || !window.api || !window.api.getLastPublishedMessage) {
            logger.warn("Publish: API not ready for loading last published message.");
            return;
        }
        try {
            const lastMessage = await window.api.getLastPublishedMessage();
            if (lastMessage && lastMessage.topic) { // Ensure lastMessage is not just an empty default object
                setConnectionName(lastMessage.profileName || "");
                setTopic(lastMessage.topic || "");
                setPayload(lastMessage.payload || "");
                setFormat(lastMessage.format || "Plain Text");
                setQos(String(lastMessage.qos) || "0");
                setRetain(lastMessage.retain || false);
                setNumMessages(lastMessage.numMessages !== undefined ? lastMessage.numMessages : 1); // Set numMessages, default to 1
                setDelay(lastMessage.delay !== undefined ? lastMessage.delay : 0);          // Set delay, default to 0
                logger.log("Publish: Last published message loaded.", lastMessage);
            } else {
                logger.log("Publish: No previous published message found or empty default.");
            }
        } catch (error) {
            console.error("Publish: Error loading last published message:", error);
            setTimeout(() => doToast.t.error('failedToLoadLastPublishedMessage'), 0);
        }
    }, [isApiReady]);


    // Main useEffect for initial data loading and setting up listeners
    useEffect(() => {
        if (isApiReady) {
            loadConnections();
            loadPublishTemplates(); // Load user-defined templates
            getInitialConnectedStatus();
            loadLastPublishedMessage(); // NEW: Load last published message on mount

            // Listener for MQTT connection status updates from the main process
            const handleMqttStatus = (status, message, receivedClientId, receivedProfileName) => {
                setConnectedClients(prevStates => {
                    const newStates = new Map(prevStates);
                    if (status === 'success') {
                        try {
                            const parsed = JSON.parse(message);
                            if (parsed.key && parsed.params) {
                                setTimeout(() => doToast.t.success(parsed.key, parsed.params), 0);
                            } else {
                                setTimeout(() => doToast.success(message || `✅ Connected: ${receivedProfileName}!`), 0);
                            }
                        } catch {
                            setTimeout(() => doToast.success(message || `✅ Connected: ${receivedProfileName}!`), 0);
                        }
                        newStates.set(receivedProfileName, {
                            clientId: receivedClientId,
                            profileName: receivedProfileName,
                        });
                    } else if (status === 'error' || status === 'closed' || status === 'disconnected') {
                        try {
                            const parsed = JSON.parse(message);
                            if (parsed.key && parsed.params) {
                                setTimeout(() => doToast.t.warning(parsed.key, parsed.params), 0);
                            } else {
                                setTimeout(() => doToast.warning(message || `Connection closed/disconnected for ${receivedProfileName}.`), 0);
                            }
                        } catch {
                            setTimeout(() => doToast.warning(message || `Connection closed/disconnected for ${receivedProfileName}.`), 0);
                        }
                        newStates.delete(receivedProfileName);
                    }
                    return newStates;
                });
            };

            // Listeners for save/delete template responses
            const handleSaveTemplateResponse = (response) => {
                if (response.success) {
                    setTimeout(() => doToast.success(response.message), 0);
                    loadPublishTemplates(); // Reload templates after successful save
                } else {
                    setTimeout(() => doToast.error(response.message), 0);
                }
            };

            const handleDeleteTemplateResponse = (response) => {
                if (response.success) {
                    setTimeout(() => doToast.success(response.message), 0);
                    loadPublishTemplates(); // Reload templates after successful delete
                } else {
                    setTimeout(() => doToast.error(response.message), 0);
                }
            };


            if (window.api) {
                const cleanupMqtt = window.api.onMqttConnectStatus(handleMqttStatus);
                const cleanupSaveTemplate = window.api.on('save-publish-template-response', handleSaveTemplateResponse);
                const cleanupDeleteTemplate = window.api.on('delete-publish-template-response', handleDeleteTemplateResponse);

                return () => {
                    if (cleanupMqtt) cleanupMqtt();
                    if (cleanupSaveTemplate) cleanupSaveTemplate();
                    if (cleanupDeleteTemplate) cleanupDeleteTemplate();
                };
            }
        }
    }, [isApiReady, loadConnections, loadPublishTemplates, getInitialConnectedStatus, loadLastPublishedMessage]);


    // Handle connecting to a broker
    const handleConnect = async () => {
        if (!isApiReady || !window.api || !window.api.mqttConnect || !window.api.getConnections) {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
            return;
        }

        if (!connectionName.trim()) {
            setTimeout(() => doToast.t.error('selectConnectionToConnect'), 0);
            return;
        }

        const selectedConnection = connections.find(
            (conn) => conn.name === connectionName
        );

        if (!selectedConnection) {
            setTimeout(() => doToast.t.error('profileNotFound'), 0);
            return;
        }

        // Check if a client for this profile is already connected
        const isAlreadyConnected = connectedClients.has(connectionName);

        if (isAlreadyConnected) {
            setTimeout(() => doToast.t.info('alreadyConnected', { profile: connectionName }), 0);
            return;
        }

        setTimeout(() => doToast.t.info('attemptingConnect', { profile: connectionName }), 0);
        window.api.mqttConnect(selectedConnection); // Pass the full connection object
    };

    // Handle publishing a message
    const handlePublish = () => {
        if (!isApiReady || !window.api || !window.api.mqttPublish || !window.api.saveLastPublishedMessage) {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
            return;
        }

        if (!connectionName.trim()) {
            setTimeout(() => doToast.t.error('selectConnectionToPublish'), 0);
            return;
        }
        if (!topic.trim()) {
            setTimeout(() => doToast.t.error('topicRequired'), 0);
            return;
        }

        // Convert numMessages and delay to numbers, ensuring defaults if empty string
        const finalNumMessages = numMessages === '' ? 1 : parseInt(numMessages, 10);
        const finalDelay = delay === '' ? 0 : parseInt(delay, 10);

        if (finalNumMessages <= 0 || !Number.isInteger(finalNumMessages)) {
            setTimeout(() => doToast.t.error('numMessagesMustBePositive'), 0);
            return;
        }
        if (finalDelay < 0 || !Number.isInteger(finalDelay)) {
            setTimeout(() => doToast.t.error('delayMustBeNonNegative'), 0);
            return;
        }

        // Check if the selected profile is actually connected
        const currentConnectionInfo = connectedClients.get(connectionName);

        if (!currentConnectionInfo) {
            setTimeout(() => doToast.t.error('noActiveConnectionFound', { profile: connectionName }), 0);
            return;
        }

        try {
            // Validate JSON if format is JSON
            let processedPayload = payload; // Keep payload as string for now, service will convert
            if (format === "JSON") {
                JSON.parse(payload); // Just validate, the service will handle string conversion
            }

            const publishData = {
                profileName: connectionName, // Use profile name to identify the client in main process
                topic,
                payload: processedPayload,
                qos: parseInt(qos, 10), // Ensure QoS is a number
                retain,
                format, // Pass format for potential future processing in main.js
                numMessages: finalNumMessages, // Use parsed value
                delay: finalDelay            // Use parsed value
            };

            // Call mqttPublish with new parameters
            window.api.mqttPublish(publishData);

            if (finalNumMessages === 1) {
                setTimeout(() => doToast.t.success('publishedToTopic', { topic, profile: connectionName }), 0);
            } else {
                setTimeout(() => doToast.t.info('publishingMultipleMessages', { count: finalNumMessages, topic, delay: finalDelay }), 0);
            }


            // NEW: Save the last published message data to Electron Store
            window.api.saveLastPublishedMessage(publishData);

        } catch (e) {
            if (format === "JSON") {
                setTimeout(() => doToast.t.error('invalidJsonPayload'), 0);
            } else {
                setTimeout(() => doToast.t.error('failedToPublish', { error: e.message }), 0);
            }
            console.error("Publish error:", e);
        }
    };

    // Handle template selection from both predefined and user-saved templates
    const handleTemplateSelect = (templateName) => {
        const selectedTemplate = [...predefinedTemplates, ...publishTemplates].find(t => t.name === templateName);
        if (selectedTemplate) {
            setConnectionName(selectedTemplate.profileName || connectionName); // Retain existing connection name if not in template
            setTopic(selectedTemplate.topic);
            setPayload(selectedTemplate.payload);
            setFormat(selectedTemplate.format);
            setQos(String(selectedTemplate.qos)); // Ensure QoS is set as string for select
            setRetain(selectedTemplate.retain);
            setNumMessages(selectedTemplate.numMessages !== undefined ? selectedTemplate.numMessages : 1); // NEW: Load numMessages
            setDelay(selectedTemplate.delay !== undefined ? selectedTemplate.delay : 0);          // NEW: Load delay
            setTimeout(() => doToast.t.info('templateLoaded', { name: selectedTemplate.name }), 0);
        }
    };

    // Handle Save Template (opens modal)
    const handleOpenSaveTemplateModal = () => {
        if (!topic.trim()) {
            setTimeout(() => doToast.t.error('topicRequiredForTemplate'), 0);
            return;
        }
        setNewTemplateName(''); // Reset input field
        setShowSaveTemplateModal(true);
    };

    // Handle Save Template Confirmation from Modal
    const handleConfirmSaveTemplate = async () => {
        if (!isApiReady || !window.api || !window.api.savePublishTemplate) {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
            setShowSaveTemplateModal(false); // Close modal
            return;
        }

        let templateName = newTemplateName.trim();
        if (!templateName) {
            setTimeout(() => doToast.t.info('templateNameRequired'), 0);
            return;
        }

        // Check for duplicate names (case-insensitive) before sending to main
        const isDuplicate = [...predefinedTemplates, ...publishTemplates].some(
            t => t.name.toLowerCase() === templateName.toLowerCase()
        );

        if (isDuplicate) {
            setTimeout(() => doToast.t.error('templateNameExists', { name: templateName }), 0);
            return;
        }

        const newTemplate = {
            name: templateName,
            topic: topic.trim(),
            payload: payload,
            format: format,
            qos: parseInt(qos, 10),
            retain: retain,
            numMessages: numMessages === '' ? 1 : parseInt(numMessages, 10), // Save parsed value
            delay: delay === '' ? 0 : parseInt(delay, 10),             // Save parsed value
            profileName: connectionName // Save which profile it was associated with
        };

        window.api.savePublishTemplate(newTemplate);
        setShowSaveTemplateModal(false); // Close modal
        setNewTemplateName(''); // Clear input
    };

    // Handle Delete Template (opens confirmation modal)
    const handleOpenDeleteConfirmModal = (templateName) => {
        setTemplateToDeleteName(templateName);
        setShowDeleteConfirmModal(true);
    };

    // Handle Delete Template Confirmation from Modal
    const handleConfirmDeleteTemplate = async () => {
        if (!isApiReady || !window.api || !window.api.deletePublishTemplate) {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
            setShowDeleteConfirmModal(false); // Close modal
            return;
        }
        window.api.deletePublishTemplate(templateToDeleteName);
        setShowDeleteConfirmModal(false); // Close modal
        setTemplateToDeleteName(''); // Clear state
    };


    // Handle import files using Electron's dialog API and read content
    const handleImport = async () => {
        if (!isApiReady || !window.api || !window.api.openFile || !window.api.readFile) {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
            return;
        }
        try {
            const filePaths = await window.api.openFile({
                properties: ['openFile'], // Only allow single file selection for now to simplify payload reading
                filters: [
                    { name: 'Text Files', extensions: ['txt', 'json', 'csv', 'log', 'xml', 'md'] },
                    { name: 'All Files', extensions: ['*'] },
                ]
            });

            if (filePaths && filePaths.length > 0) {
                const filePath = filePaths[0]; // Take the first selected file
                const fileName = filePath.split(/[\\/]/).pop();
                setTimeout(() => doToast.t.info('readingFileContent', { file: fileName }), 0);

                const fileContent = await window.api.readFile(filePath);
                setPayload(fileContent); // Set payload to file content
                // Attempt to auto-detect format for common types
                if (fileName.toLowerCase().endsWith('.json')) {
                    setFormat('JSON');
                } else {
                    setFormat('Plain Text'); // Default to plain text if not JSON
                }
                setTimeout(() => doToast.t.success('fileContentLoaded', { file: fileName }), 0);
            } else {
                setTimeout(() => doToast.t.info('fileImportCancelled'), 0);
            }
        } catch (error) {
            console.error("Error importing file:", error);
            setTimeout(() => doToast.t.error('failedToImportFile', { error: error.message }), 0);
        }
    };

    // Handle Preview
    const handlePreview = () => {
        let contentToPreview = payload;
        let language = 'text'; // Default to plain text highlighting

        try {
            if (format === 'JSON') {
                contentToPreview = JSON.stringify(JSON.parse(payload), null, 2); // Pretty print JSON
                language = 'json';
            } else if (format === 'Hex') {
                // For hex, display bytes. This is a simplification; a full hex editor is complex.
                contentToPreview = payload.replace(/\s/g, '').match(/.{1,2}/g)?.join(' ') || '';
                language = 'text'; // No specific hex highlighter in Prism, use text
            } else if (format === 'Base64') {
                try {
                    // Check if Buffer is available (it should be in Electron renderer with contextIsolation off, but safer)
                    // For Web context, this would require a polyfill or different approach.
                    contentToPreview = typeof Buffer !== 'undefined' ? Buffer.from(payload, 'base64').toString('utf8') : atob(payload); // Decode to UTF-8 string for preview
                    language = 'text'; // Can try to detect if it's JSON after decoding
                    if ((contentToPreview.startsWith('{') && contentToPreview.endsWith('}')) || (contentToPreview.startsWith('[') && contentToPreview.endsWith(']'))) { // More robust JSON check
                        JSON.parse(contentToPreview); // Try parsing as JSON for highlighting
                        language = 'json';
                    }
                } catch {
                    // Keep as text if decoding fails or isn't JSON
                    language = 'text';
                }
            }
        } catch (err) {
            setTimeout(() => doToast.t.error('payloadParsingError', { format, error: err.message }), 0);
            contentToPreview = `Error parsing payload: ${err.message}\n\nOriginal Payload:\n${payload}`;
            language = 'text';
        }

        setPreviewContent(contentToPreview);
        setPreviewLanguage(language);
        setShowPreview(true);
    };


    // Determine connection status for the selected profile
    const isSelectedProfileConnected = connectionName.trim()
        ? connectedClients.has(connectionName)
        : false;

    // Filtered connections for the custom dropdown
    const filteredConnectionOptions = connections.filter(conn =>
        conn.name.toLowerCase().includes(connectionName.toLowerCase())
    );

    return (
        <div className="p-6 overflow-y-auto max-h-screen bg-gradient-to-br from-white to-[#fdf6f9] dark:from-dark-bg-primary dark:to-slate-900 transition-colors duration-300">
            {/* Back button (uncomment if you have this component) */}
            {/* {BackButton && <BackButton to="/dashboard" />} */}
            <button
                onClick={() => navigate("/")}
                className="px-4 py-2 mb-6 rounded-md bg-purple-600 dark:bg-dark-accent-purple text-white hover:bg-purple-700 dark:hover:bg-purple-600 shadow-md transition"
            >
                {t('backToDashboard')}
            </button>

            <h1 className="text-3xl font-bold text-slate-800 dark:text-dark-text-primary mb-6">{t('publishMessage')}</h1>

            {/* Connection Selection */}
            <div className="relative z-20 bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-6 rounded-xl shadow-md dark:shadow-dark-lg border border-gray-100 dark:border-dark-border mb-6 space-y-4 transition-colors duration-300">
                <h2 className="text-xl font-semibold text-slate-700 dark:text-dark-text-primary">{t('connectionSelection')}</h2>
                <div className="flex items-center gap-2">
                    <label className="block text-sm font-medium text-slate-700 dark:text-dark-text-secondary">
                        {t('selectConnectionProfile')}:
                    </label>
                    <span className={`flex items-center gap-1 text-sm font-medium ${isSelectedProfileConnected ? 'text-green-600' : 'text-red-600'}`}>
                        <CircleDot size={14} className={isSelectedProfileConnected ? 'fill-green-600' : 'fill-red-600'} />
                        {isSelectedProfileConnected ? t('connected') : t('disconnected')}
                    </span>
                </div>
                {/* ⭐ MODIFIED: Custom dropdown for connection selection */}
                <div className="relative">
                    <input
                        ref={connectionInputRef}
                        type="text"
                        placeholder={t('connectionPlaceholder')}
                        value={connectionName}
                        onChange={(e) => {
                            setConnectionName(e.target.value);
                            setShowConnectionDropdown(true); // Keep dropdown open while typing
                        }}
                        onFocus={() => setShowConnectionDropdown(true)}
                        onBlur={() => setTimeout(() => setShowConnectionDropdown(false), 100)} // Delay to allow click on options
                        className="w-full p-2 border border-slate-300 dark:border-dark-border rounded bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                    />
                    {showConnectionDropdown && (
                        <div className="absolute z-50 w-full bg-white dark:bg-dark-bg-tertiary border border-slate-300 dark:border-dark-border rounded-md shadow-lg dark:shadow-dark-lg mt-1 max-h-60 overflow-y-auto">
                            {filteredConnectionOptions.length > 0 ? (
                                filteredConnectionOptions.map((conn, index) => (
                                    <div
                                        key={conn.name || index}
                                        className="p-2 hover:bg-purple-100 dark:hover:bg-slate-700 cursor-pointer text-gray-900 dark:text-dark-text-primary"
                                        onMouseDown={() => { // Use onMouseDown to prevent onBlur from firing too soon
                                            setConnectionName(conn.name);
                                            setShowConnectionDropdown(false);
                                        }}
                                    >
                                        {conn.name}
                                    </div>
                                ))
                            ) : (
                                <div className="p-2 text-gray-500 dark:text-dark-text-muted">{t('noMatchingConnections')}</div>
                            )}
                        </div>
                    )}
                </div>
                <button
                    onClick={handleConnect}
                    className="mt-4 bg-purple-600 dark:bg-dark-accent-purple text-white px-6 py-2 rounded-lg hover:bg-purple-700 dark:hover:bg-purple-600 shadow-md transition"
                >
                    {t('connect')}
                </button>
            </div>

            {/* Message Publishing */}
            <div className="relative z-10 bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-6 rounded-xl shadow-md dark:shadow-dark-lg border border-gray-100 dark:border-dark-border mb-6 space-y-4 transition-colors duration-300">
                <h2 className="text-xl font-semibold text-slate-700 dark:text-dark-text-primary">{t('messagePublishing')}</h2>
                <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                    {/* Templates */}
                    <div className="flex gap-2 flex-wrap">
                        <select
                            onChange={(e) => handleTemplateSelect(e.target.value)}
                            className="px-4 py-2 border rounded-md border-slate-300 dark:border-dark-border text-slate-700 dark:text-dark-text-primary bg-white dark:bg-dark-bg-tertiary"
                        >
                            <option value="">{t('loadTemplate')}</option>
                            {/* Combine predefined and user-saved templates */}
                            <optgroup label={t('predefined')}>
                                {predefinedTemplates.map((template, idx) => (
                                    <option key={`predefined-${idx}`} value={template.name}>{template.name}</option>
                                ))}
                            </optgroup>
                            {publishTemplates.length > 0 && (
                                <optgroup label={t('myTemplates')}>
                                    {publishTemplates.map((template, idx) => (
                                        <option key={`custom-${idx}`} value={template.name}>{template.name}</option>
                                    ))}
                                </optgroup>
                            )}
                        </select>

                        <button
                            className="px-4 py-2 border rounded-md border-slate-300 dark:border-dark-border text-slate-700 dark:text-dark-text-primary hover:bg-slate-100 dark:hover:bg-dark-bg-tertiary bg-white dark:bg-dark-bg-secondary transition"
                            onClick={handleOpenSaveTemplateModal} // Opens custom modal
                        >
                            {t('saveTemplate')}
                        </button>

                        {/* Delete Template Dropdown */}
                        {publishTemplates.length > 0 && (
                            <select
                                onChange={(e) => {
                                    const templateName = e.target.value;
                                    if (templateName) {
                                        handleOpenDeleteConfirmModal(templateName); // Opens custom modal
                                        e.target.value = ''; // Reset select after action
                                    }
                                }}
                                className="px-4 py-2 border rounded-md border-slate-300 dark:border-dark-border text-slate-700 dark:text-dark-text-primary bg-white dark:bg-dark-bg-tertiary hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                            >
                                <option value="">{t('deleteTemplate')}</option>
                                {publishTemplates.map((template, idx) => (
                                    <option key={`delete-${idx}`} value={template.name}>{template.name}</option>
                                ))}
                            </select>
                        )}

                        {/* Import Button with Icon */}
                        <button
                            className="px-4 py-2 border rounded-md border-slate-300 dark:border-dark-border flex items-center gap-2 text-slate-700 dark:text-dark-text-primary bg-white dark:bg-dark-bg-secondary hover:bg-slate-100 dark:hover:bg-dark-bg-tertiary transition"
                            onClick={handleImport} // Call new import handler
                        >
                            <FaFolderOpen className="text-slate-600" />
                            {t('importFiles')}
                        </button>
                    </div>

                    {/* Preview Button */}
                    <button
                        className="px-4 py-2 border rounded-md border-slate-300 dark:border-dark-border text-slate-700 dark:text-dark-text-primary bg-white dark:bg-dark-bg-secondary hover:bg-slate-100 dark:hover:bg-dark-bg-tertiary transition flex items-center gap-2"
                        onClick={handlePreview} // Call new preview handler
                    >
                        <Eye size={18} />
                        {t('preview')}
                    </button>
                </div>

                {/* Topic Field */}
                <div className="mb-4">
                    <label className="block font-medium text-slate-700 dark:text-dark-text-secondary mb-1">{t('topicRequired')}</label>
                    <input
                        type="text"
                        placeholder={t('enterTopic')}
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        className="w-full p-2 border border-slate-300 dark:border-dark-border rounded bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                    />
                </div>

                {/* Payload Field */}
                <div className="mb-4">
                    <label className="block font-medium text-slate-700 dark:text-dark-text-secondary mb-1">{t('payload')}</label>
                    <textarea
                        rows="5"
                        placeholder={t('enterPayload')}
                        value={payload}
                        onChange={(e) => setPayload(e.target.value)}
                        className="w-full p-2 border border-slate-300 dark:border-dark-border rounded resize-none bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                    />
                </div>

                {/* Format, QoS, Retain */}
                <div className="flex gap-6 flex-wrap items-center">
                    <div className="flex items-center gap-2">
                        <label className="text-slate-700 dark:text-dark-text-secondary font-medium">{t('format')}:</label>
                        <select
                            value={format}
                            onChange={(e) => setFormat(e.target.value)}
                            className="p-2 border border-slate-300 dark:border-dark-border rounded text-slate-700 dark:text-dark-text-primary bg-white dark:bg-dark-bg-tertiary"
                        >
                            <option value="JSON">{t('json')}</option>
                            <option value="Plain Text">{t('plainText')}</option>
                            <option value="Base64">{t('base64')}</option>
                            <option value="Hex">{t('hex')}</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="text-slate-700 dark:text-dark-text-secondary font-medium">{t('qos')}:</label>
                        <select
                            value={qos}
                            onChange={(e) => setQos(e.target.value)}
                            className="p-2 border border-slate-300 dark:border-dark-border rounded text-slate-700 dark:text-dark-text-primary bg-white dark:bg-dark-bg-tertiary"
                        >
                            <option value="0">0</option>
                            <option value="1">1</option>
                            <option value="2">2</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={retain}
                            onChange={(e) => setRetain(e.target.checked)}
                            className="w-4 h-4 text-purple-600 dark:text-dark-accent-purple border-gray-300 dark:border-dark-border rounded focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                        />
                        <label className="text-slate-700 dark:text-dark-text-secondary font-medium">{t('retain')}</label>
                    </div>
                </div>

                {/* Number of Messages and Delay */}
                <div className="flex gap-6 flex-wrap items-center mt-4">
                    <div className="flex items-center gap-2">
                        <label className="text-slate-700 dark:text-dark-text-secondary font-medium">{t('numberOfMessages')}:</label>
                        <input
                            type="number"
                            min="1"
                            value={numMessages}
                            onChange={(e) => {
                                // Allow empty string temporarily for deletion, then convert to number
                                const val = e.target.value;
                                setNumMessages(val === '' ? '' : Math.max(1, parseInt(val, 10) || 1));
                            }}
                            onBlur={(e) => {
                                // On blur, if empty, set to default 1
                                if (e.target.value === '') {
                                    setNumMessages(1);
                                }
                            }}
                            className="p-2 border border-slate-300 dark:border-dark-border rounded text-slate-700 dark:text-dark-text-primary bg-white dark:bg-dark-bg-tertiary w-24"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <label className="text-slate-700 dark:text-dark-text-secondary font-medium">{t('delayMs')}:</label>
                        <input
                            type="number"
                            min="0"
                            value={delay}
                            onChange={(e) => {
                                // Allow empty string temporarily for deletion, then convert to number
                                const val = e.target.value;
                                setDelay(val === '' ? '' : Math.max(0, parseInt(val, 10) || 0));
                            }}
                            onBlur={(e) => {
                                // On blur, if empty, set to default 0
                                if (e.target.value === '') {
                                    setDelay(0);
                                }
                            }}
                            className="p-2 border border-slate-300 dark:border-dark-border rounded text-slate-700 dark:text-dark-text-primary bg-white dark:bg-dark-bg-tertiary w-24"
                        />
                    </div>
                </div>
            </div>

            <button
                onClick={handlePublish}
                className="bg-purple-700 dark:bg-dark-accent-purple text-white px-6 py-3 rounded-lg hover:bg-purple-800 dark:hover:bg-purple-600 shadow-md transition text-lg"
            >
                {t('publish')}
            </button>

            {/* Preview Modal */}
            {showPreview && (
                <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex justify-center items-center p-4 z-50">
                    <div className="bg-white/95 dark:bg-dark-bg-secondary/95 backdrop-blur-md rounded-xl shadow-2xl dark:shadow-dark-xl border border-gray-200 dark:border-dark-border p-6 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
                        <div className="flex justify-between items-center border-b dark:border-dark-border pb-3 mb-4">
                            <h2 className="text-xl font-bold text-slate-800 dark:text-dark-text-primary">{t('payloadPreview')}</h2>
                            <button
                                onClick={() => setShowPreview(false)}
                                className="text-gray-500 hover:text-gray-700 text-2xl font-bold"
                            >
                                &times;
                            </button>
                        </div>
                        <div className="overflow-auto flex-grow p-2 border dark:border-dark-border rounded bg-gray-50 dark:bg-dark-bg-tertiary">
                            <pre className={`language-${previewLanguage} line-numbers`}>
                                <code dangerouslySetInnerHTML={{ __html: window.Prism?.highlight(previewContent, window.Prism?.languages[previewLanguage] || window.Prism?.languages.text, previewLanguage) || previewContent }} />
                            </pre>
                        </div>
                        <div className="mt-4 flex justify-end">
                            <button
                                onClick={() => setShowPreview(false)}
                                className="px-4 py-2 bg-purple-600 dark:bg-dark-accent-purple text-white rounded-md hover:bg-purple-700 dark:hover:bg-purple-600 transition"
                            >
                                {t('close')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Custom Save Template Modal */}
            {showSaveTemplateModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex justify-center items-center p-4 z-50">
                    <div className="bg-white/95 dark:bg-dark-bg-secondary/95 backdrop-blur-md rounded-xl shadow-2xl dark:shadow-dark-xl border border-gray-200 dark:border-dark-border p-6 w-full max-w-sm">
                        <h2 className="text-xl font-bold text-slate-800 dark:text-dark-text-primary mb-4">{t('saveTemplate')}</h2>
                        <p className="text-slate-700 dark:text-dark-text-secondary mb-4">{t('enterTemplateName')}</p>
                        <input
                            type="text"
                            value={newTemplateName}
                            onChange={(e) => setNewTemplateName(e.target.value)}
                            placeholder={t('templateNamePlaceholder')}
                            className="w-full p-2 border border-slate-300 dark:border-dark-border rounded bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple mb-6"
                        />
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowSaveTemplateModal(false)}
                                className="px-4 py-2 text-gray-600 dark:text-dark-text-secondary hover:text-black dark:hover:text-dark-text-primary rounded-md transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmSaveTemplate}
                                className="px-4 py-2 bg-purple-600 dark:bg-dark-accent-purple text-white rounded-md hover:bg-purple-700 dark:hover:bg-purple-600 transition"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Custom Delete Confirmation Modal */}
            {showDeleteConfirmModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex justify-center items-center p-4 z-50">
                    <div className="bg-white/95 dark:bg-dark-bg-secondary/95 backdrop-blur-md rounded-xl shadow-2xl dark:shadow-dark-xl border border-gray-200 dark:border-dark-border p-6 w-full max-w-sm">
                        <h2 className="text-xl font-bold text-slate-800 dark:text-dark-text-primary mb-4">{t('confirmDeletion')}</h2>
                        <p className="text-slate-700 dark:text-dark-text-secondary mb-6">
                            {t('confirmDeleteTemplate', { name: templateToDeleteName })}
                        </p>
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowDeleteConfirmModal(false)}
                                className="px-4 py-2 text-gray-600 dark:text-dark-text-secondary hover:text-black dark:hover:text-dark-text-primary rounded-md transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmDeleteTemplate}
                                className="px-4 py-2 bg-red-600 dark:bg-dark-accent-red text-white rounded-md hover:bg-red-700 dark:hover:bg-red-600 transition"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Publish;

