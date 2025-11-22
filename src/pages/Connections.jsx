// src/pages/Connections.jsx

import React, { useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { doToast } from "../utils/toastHelper";
import { useLanguage } from '../contexts/LanguageContext';
import { PlusCircle, Save, XCircle, ChevronLeft, Upload, FileText, RefreshCw } from "lucide-react"; // Added RefreshCw for client ID regeneration
import {mqttDefaults} from '~electron/MQTT_files/mqttDefaults.js';
import logger from '../utils/logger';
// Reusable Toggle component
const Toggle = ({ name, checked, onChange, label }) => (
  <label className="flex items-center gap-3 cursor-pointer">
    <div
      className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors ${
        checked ? "bg-slack-primary dark:bg-dark-accent-purple" : "bg-gray-300 dark:bg-slate-600"
      }`}
      onClick={() =>
        onChange({ target: { name, type: "checkbox", checked: !checked } })
      }
    >
      <div
        className={`w-4 h-4 rounded-full bg-white dark:bg-slate-200 shadow-md transform transition-transform ${
          checked ? "translate-x-6" : ""
        }`}
      />
    </div>
    <span className="text-sm text-gray-700 dark:text-dark-text-secondary">{label}</span>
  </label>
);

// Reusable NumberInput component
const NumberInput = ({ name, value, onChange, label, min = "0", placeholder = "" }) => {
  // Convert value to string, handling undefined, null, and NaN
  const displayValue = (value === undefined || value === null || isNaN(value)) ? "" : String(value);
  
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">
        {label}
      </label>
      <input
        type="number"
        name={name}
        value={displayValue}
        onChange={onChange}
        className="input w-full dark:bg-slate-700 dark:text-white"
        min={min}
        placeholder={placeholder}
      />
    </div>
  );
};

// Reusable TextInput component
const TextInput = ({ name, value, onChange, label, type = "text", placeholder = "" }) => (
  <div>
    <label className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">
      {label}
    </label>
    <input
      type={type}
      name={name}
      value={value}
      onChange={onChange}
      className="input w-full dark:bg-slate-700 dark:text-white"
      placeholder={placeholder}
    />
  </div>
);

// Helper to generate a unique client ID base
const generateClientIdBase = () => "mqtt_" + Math.random().toString(16).substr(2, 8);



const initialForm = {
  // Meta fields (not part of MQTT connection)
  id: "", // Unique ID for the connection profile
  name: "",
  caFile: "",
  clientCertFile: "",
  clientKeyFile: "",
  
  // All MQTT-related defaults from shared config (may be overridden from runtime settings)
  ...mqttDefaults,
  userProperties: [{ key: "", value: "" }],
  willTopic: "",
  willQoS: "0",
  willRetain: false,
  willPayload: "",
  payloadFormat: false,
  willDelayInterval: "",
  messageExpiryInterval: "",
  contentType: "",
  responseTopic: "",
  correlationData: "",
  createdAt: null, // ⭐ NEW: Timestamp for creation date
};


const Connections = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  // ⭐ MODIFIED: Use editId instead of editIndex
  const editId = location.state?.editId ?? null;

  const [form, setForm] = useState(initialForm);
  // ⭐ MODIFIED: Store original ID and name for updates
  const [originalProfileId, setOriginalProfileId] = useState("");
  const [originalProfileName, setOriginalProfileName] = useState("");
  const [isApiReady, setIsApiReady] = useState(false);
  const [runtimeDefaults, setRuntimeDefaults] = useState(mqttDefaults);

  // Effect to check for window.api readiness
  useEffect(() => {
    if (window.api) {
      setIsApiReady(true);
      logger.log("Connections: window.api is ready.");
    } else {
      logger.log("Connections: window.api is NOT ready.");
      doToast.t.error('electronApiNotAvailable');
    }
    // Apply any settings already available on window (populated in App.jsx)
    try {
      const s = (window && window.appSettings) ? window.appSettings : null;
      if (s && s.mqtt) {
        setRuntimeDefaults(prev => ({ ...prev, ...s.mqtt }));
      }
    } catch (e) {
      // ignore
    }
    // Subscribe to runtime settings changes
    let cleanupSettingsSub;
    if (window && window.api && window.api.onSettingsUpdated) {
      cleanupSettingsSub = window.api.onSettingsUpdated((newSettings) => {
        if (newSettings && newSettings.mqtt) {
          setRuntimeDefaults(prev => ({ ...prev, ...newSettings.mqtt }));
        }
      });
    }
    return () => {
      if (typeof cleanupSettingsSub === 'function') cleanupSettingsSub();
    };
  }, []);

  // Effect to load connection data if in edit mode
  useEffect(() => {
    const loadConnectionData = async () => {
      if (!isApiReady) return; // Wait for API to be ready

      // ⭐ MODIFIED: Use editId to fetch the connection
      if (editId !== null && window.api && window.api.getConnections) {
        try {
          const connections = await window.api.getConnections();
          // Find connection by ID
          const connectionToEdit = connections.find(conn => conn.id === editId);

          if (connectionToEdit) {
            // Preserve user-provided values from the existing connection
            setForm({
              ...initialForm, // Start with defaults
              ...connectionToEdit, // Overlay with loaded data
              // Ensure we keep the exact client ID if it was previously set
              clientId: connectionToEdit.clientId || "", 
              // Explicitly parse numbers that might be stored as strings, or default to initial form if empty string
              port: connectionToEdit.port ? parseInt(connectionToEdit.port, 10) : initialForm.port,
              connectTimeout: connectionToEdit.connectTimeout ? parseInt(connectionToEdit.connectTimeout, 10) : initialForm.connectTimeout,
              keepAlive: connectionToEdit.keepAlive ? parseInt(connectionToEdit.keepAlive, 10) : initialForm.keepAlive,
              reconnectPeriod: connectionToEdit.reconnectPeriod ? parseInt(connectionToEdit.reconnectPeriod, 10) : initialForm.reconnectPeriod,
              sessionExpiryInterval: connectionToEdit.sessionExpiryInterval ? parseInt(connectionToEdit.sessionExpiryInterval, 10) : initialForm.sessionExpiryInterval,
              receiveMaximum: connectionToEdit.receiveMaximum !== "" ? parseInt(connectionToEdit.receiveMaximum, 10) : "",
              maxPacketSize: connectionToEdit.maxPacketSize !== "" ? parseInt(connectionToEdit.maxPacketSize, 10) : "",
              topicAliasMax: connectionToEdit.topicAliasMax !== "" ? parseInt(connectionToEdit.topicAliasMax, 10) : "",
              willQoS: connectionToEdit.willQoS ? String(parseInt(connectionToEdit.willQoS, 10)) : initialForm.willQoS,
              willDelayInterval: connectionToEdit.willDelayInterval !== "" ? parseInt(connectionToEdit.willDelayInterval, 10) : "",
              messageExpiryInterval: connectionToEdit.messageExpiryInterval !== "" ? parseInt(connectionToEdit.messageExpiryInterval, 10) : "",
              userProperties: connectionToEdit.userProperties && connectionToEdit.userProperties.length > 0
                ? connectionToEdit.userProperties
                : [{ key: "", value: "" }],
            });
            // ⭐ Store original ID and name for update operations
            setOriginalProfileId(connectionToEdit.id || "");
            setOriginalProfileName(connectionToEdit.name || "");
          } else {
            doToast.t.error('profileNotFound');
            navigate("/"); // Redirect if not found
          }
        } catch (error) {
          console.error("Error loading connection for edit:", error);
          doToast.t.error('failedToLoadProfiles');
          navigate("/");
        }
      } else if (editId === null) {
        // If not in edit mode (creating new profile), ensure initialForm has a fresh ID and timestamp
        // and apply runtime defaults from app settings when available.
        const appliedDefaults = {
          ...initialForm,
          ...runtimeDefaults,
        };
        setForm({
          ...appliedDefaults,
          id: crypto.randomUUID(), // Generate a new ID for new profiles
          createdAt: Date.now(), // Set creation timestamp for new profiles
          clientId: generateClientIdBase(), // Generate a new client ID base for new profiles
        });
      }
    };
    loadConnectionData();
  }, [editId, isApiReady, navigate]);


  // Generic handleChange function
  const handleChange = (e) => {
    const { name, type, value, checked } = e.target;
    let newValue = value;

    if (type === "checkbox") {
      newValue = checked;
    } else if (type === "number") {
      // Handle numeric inputs
      if (value === "") {
        newValue = ""; // Keep empty string for empty input
      } else {
        const parsed = Number(value);
        newValue = isNaN(parsed) ? "" : parsed; // Use empty string if parsing fails
      }
    }

    setForm((prev) => {
      let updatedForm = { ...prev, [name]: newValue };

      // Specific logic for cleanStart
      if (name === "cleanStart" && !checked) {
        updatedForm.sessionExpiryInterval = 0; // Reset session expiry if clean start is off
      }
      // Specific logic for autoReconnect
      if (name === "autoReconnect" && !checked) {
        updatedForm.reconnectPeriod = 0; // Reset reconnect period if auto-reconnect is off
      }

      return updatedForm;
    });
  };

  // Handle file selection for certificates
  const handleFileSelect = useCallback(async (fieldName) => {
    if (!isApiReady || !window.api || !window.api.openFile) {
      doToast.t.error('electronApiNotAvailable');
      return;
    }
    try {
      const filePaths = await window.api.openFile({
        properties: ['openFile'],
        filters: [{ name: 'Certificates', extensions: ['pem', 'crt', 'key', 'ca'] }]
      });

      if (filePaths && filePaths.length > 0) {
        const filePath = filePaths[0];
        if (typeof filePath === 'string') {
          setForm(prev => ({
            ...prev,
            [fieldName]: filePath,
          }));
          doToast.success(`Selected file: ${filePath.split(/[\\/]/).pop()}`);
        } else {
          doToast.t.error('electronApiNotAvailable');
        }
      } else {
        setForm(prev => ({
          ...prev,
          [fieldName]: "",
        }));
      }
    } catch (error) {
      console.error("Error opening file dialog:", error);
      doToast.t.error('electronApiNotAvailable');
    }
  }, [isApiReady]);

  // Handle adding/removing user properties
  const handleAddUserProperty = () => {
    setForm((prev) => ({
      ...prev,
      userProperties: [...prev.userProperties, { key: "", value: "" }],
    }));
  };
  const handleRemoveUserProperty = (index) => {
    setForm((prev) => ({
      ...prev,
      userProperties: prev.userProperties.filter((_, i) => i !== index),
    }));
  };
  const handleUserPropertyChange = (e, index) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const list = [...prev.userProperties];
      list[index][name] = value;
      return { ...prev, userProperties: list };
    });
  };

  // Handle Client ID regeneration
  const handleRegenerateClientId = () => {
    setForm((prev) => ({
      ...prev,
      clientId: generateClientIdBase(),
    }));
  };

  // Handle form submission for both Save and Update (single function)
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isApiReady || !window.api) {
      doToast.t.error('electronApiNotAvailable');
      return;
    }

    // Basic validation
    if (!form.name.trim()) {
      doToast.t.error('profileNameRequired');
      return;
    }
    if (!form.host.trim()) {
      doToast.t.error('hostRequired');
      return;
    }
    if (form.port === null || form.port === "" || isNaN(parseInt(form.port, 10))) {
      doToast.t.error('portRequired');
      return;
    }
    if (form.useTLS && form.certificateType === 'Self' && (!form.caFile || !form.clientCertFile || !form.clientKeyFile)) {
      doToast.t.error('allCertificatesRequired');
      return;
    }

    // Prepare connection data, prioritizing user-provided values and falling back to defaults
    const connectionData = {
      ...form, // Start with current form state as base
      // Required fields - must have values
      name: form.name.trim(),
      host: form.host.trim(),
      port: parseInt(form.port, 10),
      
      // Optional fields - use user-provided values if they exist, otherwise use defaults
      clientId: form.clientId && form.clientId.trim() ? form.clientId.trim() : generateClientIdBase(),
      username: form.username ? form.username.trim() : '',
      password: form.password ? form.password.trim() : '',
      caFile: form.caFile ? form.caFile.trim() : '',
      clientCertFile: form.clientCertFile ? form.clientCertFile.trim() : '',
      clientKeyFile: form.clientKeyFile ? form.clientKeyFile.trim() : '',
      alpn: form.alpn ? form.alpn.trim() : '',
      willTopic: form.willTopic ? form.willTopic.trim() : '',
      willPayload: form.willPayload ? form.willPayload.trim() : '',
      willQoS: form.willQoS !== undefined ? parseInt(form.willQoS, 10) : 0,
      
      // MQTT 5.0 specific fields - only set if user provided values
      willDelayInterval: form.willDelayInterval !== "" && form.willDelayInterval !== undefined ? 
        parseInt(form.willDelayInterval, 10) : undefined,
      messageExpiryInterval: form.messageExpiryInterval !== "" && form.messageExpiryInterval !== undefined ? 
        parseInt(form.messageExpiryInterval, 10) : undefined,
      contentType: form.contentType ? form.contentType.trim() : '',
      responseTopic: form.responseTopic ? form.responseTopic.trim() : '',
      correlationData: form.correlationData ? form.correlationData.trim() : '',
      
      // Advanced settings - use user values if provided, otherwise use protocol defaults
      receiveMaximum: form.receiveMaximum !== "" && form.receiveMaximum !== undefined ? 
        parseInt(form.receiveMaximum, 10) : 65535,
      maxPacketSize: form.maxPacketSize !== "" && form.maxPacketSize !== undefined ? 
        parseInt(form.maxPacketSize, 10) : 268435455,
      topicAliasMax: form.topicAliasMax !== "" && form.topicAliasMax !== undefined ? 
        parseInt(form.topicAliasMax, 10) : 0,
      
      // Filter out empty user properties
      userProperties: form.userProperties.filter(p => p.key.trim() !== ""),
    };

    try {
      if (editId !== null) {
        // ⭐ MODIFIED: Update existing connection using originalProfileId
        if (window.api.updateConnection) {
          // Check for duplicate name if name was changed
          if (connectionData.name.toLowerCase() !== originalProfileName.toLowerCase()) {
            const existingConnections = await window.api.getConnections();
            if (existingConnections.some(conn => conn.name && conn.name.toLowerCase() === connectionData.name.toLowerCase() && conn.id !== originalProfileId)) {
              doToast.t.error('profileWithNewNameExists');
              return;
            }
          }
          // Pass the original ID and the updated connection data
          await window.api.updateConnection(originalProfileId, connectionData);
          doToast.t.success('profileUpdated');
        } else {
          throw new Error("updateConnection API not available.");
        }
      } else {
        // ⭐ MODIFIED: Save new connection with generated ID and createdAt
        if (window.api.saveConnection) {
          const existingConnections = await window.api.getConnections();
          if (existingConnections.some(conn => conn.name && conn.name.toLowerCase() === connectionData.name.toLowerCase())) {
            doToast.t.error('profileWithNameExists');
            return;
          }
          // Ensure ID and createdAt are present for new profiles
          connectionData.id = form.id || crypto.randomUUID(); // Use existing form.id if set, otherwise generate
          connectionData.createdAt = form.createdAt || Date.now(); // Use existing form.createdAt if set, otherwise generate
          await window.api.saveConnection(connectionData);
          doToast.t.success('profileSaved');
        } else {
          throw new Error("saveConnection API not available.");
        }
      }
      navigate("/"); // Go back to dashboard after save/update
    } catch (error) {
      console.error("Error saving/updating connection:", error);
      doToast.t.error('failedToSaveProfile', { error: error.message });
    }
  };

  const handleConnect = async () => {
    const fakeEvent = { preventDefault: () => {} };
    await handleSubmit(fakeEvent);

    if (!isApiReady || !window.api || !window.api.mqttConnect) {
      doToast.t.error('electronApiNotAvailable');
      return;
    }
    doToast.t.info('attemptingConnect', { profile: form.name });
    window.api.mqttConnect(form);
  };

  const handleSaveProfile = async () => {
    const fakeEvent = { preventDefault: () => {} };
    await handleSubmit(fakeEvent);
  };


  return (
    <div className="connections-page space-y-8 p-4 bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-dark-bg-primary dark:via-slate-900 dark:to-slate-800 min-h-screen transition-all duration-300">
      <div className="flex justify-between items-center">
        {/* Fallback if BackButton is not used */}
        {!window.api || !window.api.getConnections ? (
          <button
            onClick={() => navigate("/")}
            className="px-4 py-2 rounded-md border border-gray-300 dark:border-dark-border text-gray-700 dark:text-dark-text-primary hover:bg-gray-50 dark:hover:bg-dark-bg-tertiary transition"
          >
            {t('backToDashboard')}
          </button>
        ) : (
          <button
            onClick={() => navigate("/")}
            className="px-4 py-2 rounded-md border border-gray-300 dark:border-dark-border text-gray-700 dark:text-dark-text-primary hover:bg-gray-50 dark:hover:bg-dark-bg-tertiary transition flex items-center gap-2"
          >
            <ChevronLeft size={18} /> {t('backToDashboard')}
          </button>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            form="connection-form"
            onClick={handleSaveProfile}
            className="bg-gray-200 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary px-5 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-slate-600 shadow transition"
          >
            {editId !== null ? t('updateProfile') : t('saveProfile')}
          </button>
          <button
            type="button"
            onClick={handleConnect}
            className="bg-slack-primary dark:bg-dark-accent-purple text-white px-5 py-2 rounded-lg hover:bg-slack-hover dark:hover:bg-purple-600 shadow transition"
          >
            {t('connect')}
          </button>
        </div>
      </div>

      {/* The form tag needs to wrap the entire content for handleSubmit to work as expected */}
      <form id="connection-form" onSubmit={handleSubmit} className="space-y-8">
        <div className="bg-white/80 dark:bg-dark-bg-secondary/80 backdrop-blur-md rounded-xl shadow-xl dark:shadow-dark-xl border border-gray-200/50 dark:border-dark-border/50 p-6 space-y-8 transition-all duration-300 hover:shadow-2xl dark:hover:shadow-dark-2xl">
          <h1 className="text-2xl font-bold text-slate-800 dark:text-dark-text-primary">
            {t('mqttConfiguration')}
          </h1>

          <section className="bg-white/50 dark:bg-slate-800/50 p-4 rounded-lg">
            <h2 className="text-xl font-semibold border-b dark:border-dark-border pb-1 mb-4 text-gray-800 dark:text-dark-text-primary">{t('general')}</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <TextInput
                name="name"
                value={form.name}
                onChange={handleChange}
                label={t('connectionNameRequired')}
                placeholder={t('connectionNamePlaceholder')}
              />
              <TextInput name="host" value={form.host} onChange={handleChange} label={t('hostRequired')} placeholder={t('hostPlaceholder')} />
              <NumberInput name="port" value={form.port} onChange={handleChange} label={t('portRequired')} placeholder="8883" />
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">
                  {t('clientId')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    name="clientId"
                    value={form.clientId}
                    onChange={handleChange}
                    className="input flex-1 dark:bg-slate-700 dark:text-white"
                    placeholder="Auto-generated if empty"
                  />
                  <button
                    type="button"
                    onClick={handleRegenerateClientId}
                    className="text-slack-primary dark:text-dark-accent-purple hover:text-slack-accent dark:hover:text-purple-400"
                    title="Regenerate Client ID"
                  >
                    <RefreshCw size={18} />
                  </button>
                </div>
                   <p className="text-xs text-gray-500 dark:text-dark-text-muted mt-1">{t('clientIdDescription')}</p>
              </div>
              <TextInput
                name="username"
                value={form.username}
                onChange={handleChange}
                label={t('username')}
              />
              <TextInput
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                label={t('password')}
              />
            </div>

            <div className="mt-4">
              <Toggle
                name="useTLS"
                checked={form.useTLS}
                onChange={handleChange}
                label={t('enableTLS')}
              />
            </div>

            {form.useTLS && (
              <div className="grid md:grid-cols-2 gap-4 border dark:border-dark-border p-4 mt-4 rounded bg-slate-50/80 dark:bg-slate-800/80 backdrop-blur-sm">
                <Toggle
                  name="sslSecure"
                  checked={form.sslSecure}
                  onChange={handleChange}
                  label={t('sslSecure')}
                />
                <TextInput name="alpn" value={form.alpn} onChange={handleChange} label={t('alpn')} placeholder={t('alpnPlaceholder')} />
                <div>
                  <label className="text-sm text-gray-700 dark:text-dark-text-secondary block mb-1">
                    {t('certificateType')}
                  </label>
                  <select
                    name="certificateType"
                    value={form.certificateType}
                    onChange={handleChange}
                    className="input dark:bg-slate-700 dark:text-white"
                  >
                    <option value="None">None</option>
                    <option value="CA">CA signed</option>
                    <option value="Self">{t('selfSigned')}</option>
                  </select>
                </div>

                {form.certificateType !== "None" && (
                  <>
                    <div>
                      <label className="text-sm text-gray-700 dark:text-dark-text-secondary block mb-1">{t('caCertificateFile')}</label>
                      <div className="flex items-center gap-2">
                        <input
                          value={form.caFile}
                          readOnly
                          placeholder={t('noFileSelected')}
                          className="input flex-1 bg-gray-100 dark:bg-slate-700 cursor-not-allowed"
                        />
                        <button
                          type="button"
                          onClick={() => handleFileSelect("caFile")}
                          className="px-4 py-2 bg-blue-500 dark:bg-dark-accent-blue text-white rounded-md hover:bg-blue-600 dark:hover:bg-blue-500"
                          title="Select CA File"
                        >
                          <Upload size={18} />
                        </button>
                        {form.caFile && (
                          <button
                            type="button"
                            onClick={() => setForm(prev => ({ ...prev, caFile: '' }))}
                            className="btn-icon text-red-500 dark:text-dark-accent-red"
                            title="Clear CA File"
                          >
                            <XCircle size={18} />
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {form.certificateType === "Self" && (
                  <>
                    <div>
                      <label className="text-sm text-gray-700 dark:text-dark-text-secondary block mb-1">{t('clientCertificateFile')}</label>
                      <div className="flex items-center gap-2">
                        <input
                          value={form.clientCertFile}
                          readOnly
                          placeholder={t('noFileSelected')}
                          className="input flex-1 bg-gray-100 dark:bg-slate-700 cursor-not-allowed"
                        />
                        <button
                          type="button"
                          onClick={() => handleFileSelect("clientCertFile")}
                          className="px-4 py-2 bg-blue-500 dark:bg-dark-accent-blue text-white rounded-md hover:bg-blue-600 dark:hover:bg-blue-500"
                          title="Select Client Certificate File"
                        >
                          <Upload size={18} />
                        </button>
                        {form.clientCertFile && (
                          <button
                            type="button"
                            onClick={() => setForm(prev => ({ ...prev, clientCertFile: '' }))}
                            className="btn-icon text-red-500 dark:text-dark-accent-red"
                            title="Clear Client Certificate"
                          >
                            <XCircle size={18} />
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="text-sm text-gray-700 dark:text-dark-text-secondary block mb-1">{t('clientKeyFile')}</label>
                      <div className="flex items-center gap-2">
                        <input
                          value={form.clientKeyFile}
                          readOnly
                          placeholder={t('noFileSelected')}
                          className="input flex-1 bg-gray-100 dark:bg-slate-700 cursor-not-allowed"
                        />
                        <button
                          type="button"
                          onClick={() => handleFileSelect("clientKeyFile")}
                          className="px-4 py-2 bg-blue-500 dark:bg-dark-accent-blue text-white rounded-md hover:bg-blue-600 dark:hover:bg-blue-500"
                          title="Select Client Key File"
                        >
                          <Upload size={18} />
                        </button>
                        {form.clientKeyFile && (
                          <button
                            type="button"
                            onClick={() => setForm(prev => ({ ...prev, clientKeyFile: '' }))}
                            className="btn-icon text-red-500 dark:text-dark-accent-red"
                            title="Clear Client Key"
                          >
                            <XCircle size={18} />
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          <section className="bg-white/50 dark:bg-slate-800/50 p-4 rounded-lg">
            <h2 className="text-xl font-semibold border-b dark:border-dark-border pb-1 mb-4 text-gray-800 dark:text-dark-text-primary">{t('advanced')}</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">{t('mqttVersion')}</label>
                <select
                  name="mqttVersion"
                  value={form.mqttVersion}
                  onChange={handleChange}
                  className="input w-full dark:bg-slate-700 dark:text-white"
                >
                  <option value="5.0">{t('mqtt50')}</option>
                  <option value="3.1.1">{t('mqtt311')}</option>
                </select>
              </div>
              <NumberInput
                name="connectTimeout"
                value={form.connectTimeout}
                onChange={handleChange}
                label={t('connectTimeout')}
              />
              <NumberInput
                name="keepAlive"
                value={form.keepAlive}
                onChange={handleChange}
                label={t('keepAlive')}
              />
              <Toggle
                name="autoReconnect"
                checked={form.autoReconnect}
                onChange={handleChange}
                label={t('autoReconnect')}
              />
              {form.autoReconnect && (
                <NumberInput
                  name="reconnectPeriod"
                  value={form.reconnectPeriod}
                  onChange={handleChange}
                  label={t('reconnectPeriod')}
                />
              )}
              <Toggle
                name="cleanStart"
                checked={form.cleanStart}
                onChange={handleChange}
                label={t('cleanStart')}
              />
              {form.mqttVersion === "5.0" && !form.cleanStart && (
                <NumberInput
                  name="sessionExpiryInterval"
                  value={form.sessionExpiryInterval}
                  onChange={handleChange}
                  label="Session Expiry Interval (s)"
                  min="0"
                />
              )}
              {form.mqttVersion === "5.0" && (
                <>
                  <NumberInput
                    name="receiveMaximum"
                    value={form.receiveMaximum}
                    onChange={handleChange}
                    label={t('receiveMaximum')}
                  />
                  <NumberInput
                    name="maxPacketSize"
                    value={form.maxPacketSize}
                    onChange={handleChange}
                    label={t('maxPacketSize')}
                  />
                  <NumberInput
                    name="topicAliasMax"
                    value={form.topicAliasMax}
                    onChange={handleChange}
                    label={t('topicAliasMaximum')}
                  />
                  <Toggle
                    name="requestResponseInfo"
                    checked={form.requestResponseInfo}
                    onChange={handleChange}
                    label={t('requestResponseInfo')}
                  />
                  <Toggle
                    name="requestProblemInfo"
                    checked={form.requestProblemInfo}
                    onChange={handleChange}
                    label={t('requestProblemInfo')}
                  />
                </>
              )}
            </div>

            <div className="mt-6">
              <label className="block font-medium text-gray-800 dark:text-dark-text-primary mb-2">{t('userProperties')}</label>
              {form.userProperties.map((prop, i) => (
                <div key={i} className="grid md:grid-cols-3 gap-2 mb-2">
                  <input
                    type="text"
                    name="key"
                    value={prop.key}
                    onChange={(e) => handleUserPropertyChange(e, i)}
                    placeholder={t('key')}
                    className="input dark:bg-slate-700 dark:text-white"
                  />
                  <input
                    type="text"
                    name="value"
                    value={prop.value}
                    onChange={(e) => handleUserPropertyChange(e, i)}
                    placeholder={t('value')}
                    className="input dark:bg-slate-700 dark:text-white"
                  />
                  {form.userProperties.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveUserProperty(i)}
                      className="text-red-500 dark:text-dark-accent-red hover:text-red-700 dark:hover:text-red-400 text-sm"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddUserProperty}
                className="text-sm text-slack-primary dark:text-dark-accent-purple hover:underline mt-2"
              >
                {t('addProperty')}
              </button>
            </div>
          </section>

          <section className="bg-white/50 dark:bg-slate-800/50 p-4 rounded-lg">
            <h2 className="text-xl font-semibold border-b dark:border-dark-border pb-1 mb-4 text-gray-800 dark:text-dark-text-primary">
              {t('lastWillMessage')}
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              <TextInput
                name="willTopic"
                value={form.willTopic}
                onChange={handleChange}
                label={t('willTopic')}
              />
              <TextInput
                name="willPayload"
                value={form.willPayload}
                onChange={handleChange}
                label={t('willPayload')}
              />
              <div>
                <label className="text-sm text-gray-700 dark:text-dark-text-secondary block mb-1">{t('willQos')}</label>
                <select
                  name="willQoS"
                  value={form.willQoS}
                  onChange={handleChange}
                  className="input dark:bg-slate-700 dark:text-white"
                >
                  <option value={0}>{t('qos0')}</option>
                  <option value={1}>{t('qos1')}</option>
                  <option value={2}>{t('qos2')}</option>
                </select>
              </div>
              <Toggle
                name="willRetain"
                checked={form.willRetain}
                onChange={handleChange}
                label={t('willRetain')}
              />
              {form.mqttVersion === "5.0" && (
                <>
                  <NumberInput
                    name="willDelayInterval"
                    value={form.willDelayInterval}
                    onChange={handleChange}
                    label={t('willDelayInterval')}
                    min="0"
                  />
                  <NumberInput
                    name="messageExpiryInterval"
                    value={form.messageExpiryInterval}
                    onChange={handleChange}
                    label={t('messageExpiryInterval')}
                    min="0"
                  />
                  <TextInput
                    name="contentType"
                    value={form.contentType}
                    onChange={handleChange}
                    label={t('contentType')}
                  />
                  <TextInput
                    name="responseTopic"
                    value={form.responseTopic}
                    onChange={handleChange}
                    label={t('responseTopic')}
                  />
                  <TextInput
                    name="correlationData"
                    value={form.correlationData}
                    onChange={handleChange}
                    label={t('correlationData')}
                  />
                  <Toggle
                    name="payloadFormat"
                    checked={form.payloadFormat}
                    onChange={handleChange}
                    label={t('payloadFormatIndicator')}
                  />
                </>
              )}
            </div>
          </section>

          {/* Form Actions */}
          <div className="flex justify-end gap-4 mt-6">
            <button
              type="submit"
              className="btn-primary flex items-center gap-2 px-6 py-2"
            >
              <Save size={18} /> {editId !== null ? t('updateProfile') : t('saveProfile')}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Connections;
