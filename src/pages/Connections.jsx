// src/pages/Connections.jsx

import React, { useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { doToast } from "../utils/toastHelper";
import { PlusCircle, Save, XCircle, ChevronLeft, Upload, FileText, RefreshCw } from "lucide-react"; // Added RefreshCw for client ID regeneration
import {mqttDefaults} from '~electron/MQTT_files/mqttDefaults.js';
// Reusable Toggle component
const Toggle = ({ name, checked, onChange, label }) => (
  <label className="flex items-center gap-3 cursor-pointer">
    <div
      className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors ${
        checked ? "bg-slack-primary" : "bg-gray-300"
      }`}
      onClick={() =>
        onChange({ target: { name, type: "checkbox", checked: !checked } })
      }
    >
      <div
        className={`w-4 h-4 rounded-full bg-white shadow-md transform transition-transform ${
          checked ? "translate-x-6" : ""
        }`}
      />
    </div>
    <span className="text-sm text-gray-700">{label}</span>
  </label>
);

// Reusable NumberInput component
const NumberInput = ({ name, value, onChange, label, min = "0", placeholder = "" }) => {
  // Convert value to string, handling undefined, null, and NaN
  const displayValue = (value === undefined || value === null || isNaN(value)) ? "" : String(value);
  
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
      </label>
      <input
        type="number"
        name={name}
        value={displayValue}
        onChange={onChange}
        className="input w-full"
        min={min}
        placeholder={placeholder}
      />
    </div>
  );
};

// Reusable TextInput component
const TextInput = ({ name, value, onChange, label, type = "text", placeholder = "" }) => (
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-1">
      {label}
    </label>
    <input
      type={type}
      name={name}
      value={value}
      onChange={onChange}
      className="input w-full"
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
      console.log("Connections: window.api is ready.");
    } else {
      console.log("Connections: window.api is NOT ready.");
      doToast.error("Electron API not available. Please restart application.");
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
            doToast.error("Connection profile not found.");
            navigate("/"); // Redirect if not found
          }
        } catch (error) {
          console.error("Error loading connection for edit:", error);
          doToast.error("Failed to load connection profile for editing.");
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
      doToast.error("Electron API for file dialog not available.");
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
          doToast.info(`Selected file: ${filePath.split(/[\\/]/).pop()}`);
        } else {
          doToast.error("Selected file path is invalid.");
        }
      } else {
        doToast.info(`File selection cancelled.`);
        setForm(prev => ({
          ...prev,
          [fieldName]: "",
        }));
      }
    } catch (error) {
      console.error("Error opening file dialog:", error);
      doToast.error(`Failed to open file dialog: ${error.message}`);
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
      doToast.error("Electron API not available. Please restart application.");
      return;
    }

    // Basic validation
    if (!form.name.trim()) {
      doToast.error("Profile Name is required.");
      return;
    }
    if (!form.host.trim()) {
      doToast.error("Host is required.");
      return;
    }
    if (form.port === null || form.port === "" || isNaN(parseInt(form.port, 10))) {
      doToast.error("Valid Port is required.");
      return;
    }
    if (form.useTLS && form.certificateType === 'Self' && (!form.caFile || !form.clientCertFile || !form.clientKeyFile)) {
      doToast.error("All certificate files (CA, Client Cert, Client Key) are required for Self-signed TLS.");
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
              doToast.error("A profile with this new name already exists. Please choose a different name.");
              return;
            }
          }
          // Pass the original ID and the updated connection data
          await window.api.updateConnection(originalProfileId, connectionData);
          doToast.success("✅ Profile updated successfully!");
        } else {
          throw new Error("updateConnection API not available.");
        }
      } else {
        // ⭐ MODIFIED: Save new connection with generated ID and createdAt
        if (window.api.saveConnection) {
          const existingConnections = await window.api.getConnections();
          if (existingConnections.some(conn => conn.name && conn.name.toLowerCase() === connectionData.name.toLowerCase())) {
            doToast.error("A profile with this name already exists. Please choose a different name.");
            return;
          }
          // Ensure ID and createdAt are present for new profiles
          connectionData.id = form.id || crypto.randomUUID(); // Use existing form.id if set, otherwise generate
          connectionData.createdAt = form.createdAt || Date.now(); // Use existing form.createdAt if set, otherwise generate
          await window.api.saveConnection(connectionData);
          doToast.success("✅ Profile saved successfully!");
        } else {
          throw new Error("saveConnection API not available.");
        }
      }
      navigate("/"); // Go back to dashboard after save/update
    } catch (error) {
      console.error("Error saving/updating connection:", error);
      doToast.error(`Failed to save/update profile: ${error.message}`);
    }
  };

  const handleConnect = async () => {
    const fakeEvent = { preventDefault: () => {} };
    await handleSubmit(fakeEvent);

    if (!isApiReady || !window.api || !window.api.mqttConnect) {
      doToast.error("Electron API for MQTT connection not available.");
      return;
    }
    doToast.info("Attempting to connect with saved/updated profile...");
    window.api.mqttConnect(form);
  };

  const handleSaveProfile = async () => {
    const fakeEvent = { preventDefault: () => {} };
    await handleSubmit(fakeEvent);
  };


  return (
    <div className="space-y-8 p-4 bg-gradient-to-br from-white to-[#fdf6f9] min-h-screen">
      <div className="flex justify-between items-center">
        {/* Fallback if BackButton is not used */}
        {!window.api || !window.api.getConnections ? (
          <button
            onClick={() => navigate("/")}
            className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 transition"
          >
            Back to Dashboard
          </button>
        ) : (
          <button
            onClick={() => navigate("/")}
            className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 transition flex items-center gap-2"
          >
            <ChevronLeft size={18} /> Back to Dashboard
          </button>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            form="connection-form"
            onClick={handleSaveProfile}
            className="bg-gray-200 text-gray-800 px-5 py-2 rounded-lg hover:bg-gray-300 shadow"
          >
            {editId !== null ? "Update Profile" : "Save Profile"}
          </button>
          <button
            type="button"
            onClick={handleConnect}
            className="bg-slack-primary text-white px-5 py-2 rounded-lg hover:bg-slack-hover shadow"
          >
            Connect
          </button>
        </div>
      </div>

      {/* The form tag needs to wrap the entire content for handleSubmit to work as expected */}
      <form id="connection-form" onSubmit={handleSubmit} className="space-y-8">
        <div className="bg-white rounded-xl shadow p-6 space-y-8">
          <h1 className="text-2xl font-bold text-slate-800">
            MQTT Connection Configuration
          </h1>

          <section>
            <h2 className="text-xl font-semibold border-b pb-1 mb-4">General</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <TextInput
                name="name"
                value={form.name}
                onChange={handleChange}
                label="Connection Name *"
                placeholder="e.g., My Local Broker"
              />
              <TextInput name="host" value={form.host} onChange={handleChange} label="Host *" placeholder="e.g., localhost, broker.hivemq.com" />
              <NumberInput name="port" value={form.port} onChange={handleChange} label="Port *" placeholder="e.g., 1883, 8883" />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Client ID (Base)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    name="clientId"
                    value={form.clientId}
                    onChange={handleChange}
                    className="input flex-1"
                    placeholder="Auto-generated if empty"
                  />
                  <button
                    type="button"
                    onClick={handleRegenerateClientId}
                    className="text-slack-primary hover:text-slack-accent"
                    title="Regenerate Client ID"
                  >
                    <RefreshCw size={18} />
                  </button>
                </div>
                   <p className="text-xs text-gray-500 mt-1">A unique ID will be generated for each connection based on this base and profile name.</p>
              </div>
              <TextInput
                name="username"
                value={form.username}
                onChange={handleChange}
                label="Username"
              />
              <TextInput
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                label="Password"
              />
            </div>

            <div className="mt-4">
              <Toggle
                name="useTLS"
                checked={form.useTLS}
                onChange={handleChange}
                label="Enable SSL/TLS"
              />
            </div>

            {form.useTLS && (
              <div className="grid md:grid-cols-2 gap-4 border p-4 mt-4 rounded bg-slate-50">
                <Toggle
                  name="sslSecure"
                  checked={form.sslSecure}
                  onChange={handleChange}
                  label="SSL Secure (Validate Certificate)"
                />
                <TextInput name="alpn" value={form.alpn} onChange={handleChange} label="ALPN" placeholder="e.g., mqtt" />
                <div>
                  <label className="text-sm text-gray-700 block mb-1">
                    Certificate Type
                  </label>
                  <select
                    name="certificateType"
                    value={form.certificateType}
                    onChange={handleChange}
                    className="input"
                  >
                    <option value="None">None</option>
                    <option value="CA">CA signed</option>
                    <option value="Self">Self signed</option>
                  </select>
                </div>

                {form.certificateType !== "None" && (
                  <>
                    <div>
                      <label className="text-sm text-gray-700 block mb-1">CA Certificate File</label>
                      <div className="flex items-center gap-2">
                        <input
                          value={form.caFile}
                          readOnly
                          placeholder="No file selected"
                          className="input flex-1 bg-gray-100 cursor-not-allowed"
                        />
                        <button
                          type="button"
                          onClick={() => handleFileSelect("caFile")}
                          className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                          title="Select CA File"
                        >
                          <Upload size={18} />
                        </button>
                        {form.caFile && (
                          <button
                            type="button"
                            onClick={() => setForm(prev => ({ ...prev, caFile: '' }))}
                            className="btn-icon text-red-500"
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
                      <label className="text-sm text-gray-700 block mb-1">Client Certificate File</label>
                      <div className="flex items-center gap-2">
                        <input
                          value={form.clientCertFile}
                          readOnly
                          placeholder="No file selected"
                          className="input flex-1 bg-gray-100 cursor-not-allowed"
                        />
                        <button
                          type="button"
                          onClick={() => handleFileSelect("clientCertFile")}
                          className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                          title="Select Client Certificate File"
                        >
                          <Upload size={18} />
                        </button>
                        {form.clientCertFile && (
                          <button
                            type="button"
                            onClick={() => setForm(prev => ({ ...prev, clientCertFile: '' }))}
                            className="btn-icon text-red-500"
                            title="Clear Client Certificate"
                          >
                            <XCircle size={18} />
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="text-sm text-gray-700 block mb-1">Client Key File</label>
                      <div className="flex items-center gap-2">
                        <input
                          value={form.clientKeyFile}
                          readOnly
                          placeholder="No file selected"
                          className="input flex-1 bg-gray-500 cursor-not-allowed"
                        />
                        <button
                          type="button"
                          onClick={() => handleFileSelect("clientKeyFile")}
                          className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                          title="Select Client Key File"
                        >
                          <Upload size={18} />
                        </button>
                        {form.clientKeyFile && (
                          <button
                            type="button"
                            onClick={() => setForm(prev => ({ ...prev, clientKeyFile: '' }))}
                            className="btn-icon text-red-500"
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

          <section>
            <h2 className="text-xl font-semibold border-b pb-1 mb-4">Advanced</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">MQTT Version</label>
                <select
                  name="mqttVersion"
                  value={form.mqttVersion}
                  onChange={handleChange}
                  className="input w-full"
                >
                  <option value="5.0">MQTT 5.0</option>
                  <option value="3.1.1">MQTT 3.1.1</option>
                </select>
              </div>
              <NumberInput
                name="connectTimeout"
                value={form.connectTimeout}
                onChange={handleChange}
                label="Connect Timeout (s)"
              />
              <NumberInput
                name="keepAlive"
                value={form.keepAlive}
                onChange={handleChange}
                label="Keep Alive (s)"
              />
              <Toggle
                name="autoReconnect"
                checked={form.autoReconnect}
                onChange={handleChange}
                label="Auto Reconnect"
              />
              {form.autoReconnect && (
                <NumberInput
                  name="reconnectPeriod"
                  value={form.reconnectPeriod}
                  onChange={handleChange}
                  label="Reconnect Period (ms)"
                />
              )}
              <Toggle
                name="cleanStart"
                checked={form.cleanStart}
                onChange={handleChange}
                label="Clean Start (Clean Session)"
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
                    label="Receive Maximum"
                  />
                  <NumberInput
                    name="maxPacketSize"
                    value={form.maxPacketSize}
                    onChange={handleChange}
                    label="Max Packet Size"
                  />
                  <NumberInput
                    name="topicAliasMax"
                    value={form.topicAliasMax}
                    onChange={handleChange}
                    label="Topic Alias Maximum"
                  />
                  <Toggle
                    name="requestResponseInfo"
                    checked={form.requestResponseInfo}
                    onChange={handleChange}
                    label="Request Response Info"
                  />
                  <Toggle
                    name="requestProblemInfo"
                    checked={form.requestProblemInfo}
                    onChange={handleChange}
                    label="Request Problem Info"
                  />
                </>
              )}
            </div>

            <div className="mt-6">
              <label className="block font-medium mb-2">User Properties</label>
              {form.userProperties.map((prop, i) => (
                <div key={i} className="grid md:grid-cols-3 gap-2 mb-2">
                  <input
                    type="text"
                    name="key"
                    value={prop.key}
                    onChange={(e) => handleUserPropertyChange(e, i)}
                    placeholder="Key"
                    className="input"
                  />
                  <input
                    type="text"
                    name="value"
                    value={prop.value}
                    onChange={(e) => handleUserPropertyChange(e, i)}
                    placeholder="Value"
                    className="input"
                  />
                  {form.userProperties.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveUserProperty(i)}
                      className="text-red-500 hover:text-red-700 text-sm"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddUserProperty}
                className="text-sm text-slack-primary hover:underline mt-2"
              >
                + Add Property
              </button>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold border-b pb-1 mb-4">
              Last Will Message
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              <TextInput
                name="willTopic"
                value={form.willTopic}
                onChange={handleChange}
                label="Will Topic"
              />
              <TextInput
                name="willPayload"
                value={form.willPayload}
                onChange={handleChange}
                label="Will Payload"
              />
              <div>
                <label className="text-sm text-gray-700 block mb-1">Will QoS</label>
                <select
                  name="willQoS"
                  value={form.willQoS}
                  onChange={handleChange}
                  className="input"
                >
                  <option value={0}>QoS 0</option>
                  <option value={1}>QoS 1</option>
                  <option value={2}>QoS 2</option>
                </select>
              </div>
              <Toggle
                name="willRetain"
                checked={form.willRetain}
                onChange={handleChange}
                label="Will Retain"
              />
              {form.mqttVersion === "5.0" && (
                <>
                  <NumberInput
                    name="willDelayInterval"
                    value={form.willDelayInterval}
                    onChange={handleChange}
                    label="Will Delay Interval (s)"
                    min="0"
                  />
                  <NumberInput
                    name="messageExpiryInterval"
                    value={form.messageExpiryInterval}
                    onChange={handleChange}
                    label="Message Expiry Interval (s)"
                    min="0"
                  />
                  <TextInput
                    name="contentType"
                    value={form.contentType}
                    onChange={handleChange}
                    label="Content Type"
                  />
                  <TextInput
                    name="responseTopic"
                    value={form.responseTopic}
                    onChange={handleChange}
                    label="Response Topic"
                  />
                  <TextInput
                    name="correlationData"
                    value={form.correlationData}
                    onChange={handleChange}
                    label="Correlation Data"
                  />
                  <Toggle
                    name="payloadFormat"
                    checked={form.payloadFormat}
                    onChange={handleChange}
                    label="Payload Format Indicator"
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
              <Save size={18} /> {editId !== null ? "Save Changes" : "Save Profile"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Connections;
