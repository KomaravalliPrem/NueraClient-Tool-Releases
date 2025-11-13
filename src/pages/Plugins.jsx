import React, { useState, useEffect } from "react";
import { Plus, Settings, Trash2, ToggleRight, ToggleLeft, AlertCircle, Download, Info } from "lucide-react";
import { doToast } from "../utils/toastHelper";
import BackButton from "../components/BackButton";

const PLUGIN_STORAGE_KEY = "installedPlugins";

export default function Plugins() {
  const [plugins, setPlugins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlugin, setSelectedPlugin] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configData, setConfigData] = useState({});
  const [devMode, setDevMode] = useState(false);
  const [permissionRequest, setPermissionRequest] = useState(null);
  const [showPermissionModal, setShowPermissionModal] = useState(false);

  // Load installed plugins on mount
  useEffect(() => {
    loadPlugins();
    // Listen for plugin permission requests from main
    if (typeof window.api?.on === "function") {
      const unsub = window.api.on('plugin:request-permissions', (payload) => {
        try {
          if (payload && payload.id) {
            setPermissionRequest(payload);
            setShowPermissionModal(true);
          }
        } catch (e) {
          console.error('Failed to handle plugin permission request:', e);
        }
      });

      return () => {
        if (typeof unsub === 'function') unsub();
      };
    }
  }, []);

  // Subscribe to plugins-updated event so UI refreshes when main notifies
  useEffect(() => {
    if (typeof window.api?.on === 'function') {
      const unsubUpdate = window.api.on('plugins-updated', () => {
        loadPlugins();
      });
      return () => {
        if (typeof unsubUpdate === 'function') unsubUpdate();
      };
    }
  }, []);

  const loadPlugins = async () => {
    try {
      setLoading(true);
      if (typeof window.api?.plugin?.list === "function") {
        const pluginList = await window.api.plugin.list();
        setPlugins(pluginList || []);
      } else {
        // Fallback: load from localStorage for now
        const stored = localStorage.getItem(PLUGIN_STORAGE_KEY);
        if (stored) {
          setPlugins(JSON.parse(stored));
        }
      }
    } catch (err) {
      console.error("Failed to load plugins:", err);
      doToast.error("Failed to load plugins");
    } finally {
      setLoading(false);
    }
  };

  const handleInstallPlugin = async () => {
    try {
      // Allow user to choose a plugin folder or .zip file
      if (typeof window.api?.openFile !== "function") {
        doToast.error("File picker not available in this environment");
        return;
      }

      const result = await window.api.openFile({
        title: "Select plugin folder or .zip file",
        properties: ["openFile", "openDirectory"],
        filters: [
          { name: "All Supported", extensions: ["zip"] },
          { name: "Plugin Packages", extensions: ["zip"] },
          { name: "All Files", extensions: ["*"] }
        ]
      });

      // `openFile` returns an array of selected paths or undefined
      const chosenPath = Array.isArray(result) && result.length > 0 ? result[0] : null;
      if (!chosenPath) {
        return; // user cancelled
      }

      setLoading(true);
      // Call main process to install (PluginManager now handles both .zip and folders)
      if (typeof window.api?.plugin?.install === "function") {
        await window.api.plugin.install(chosenPath);
        doToast.success("Plugin installed successfully");
        loadPlugins();
      } else {
        doToast.error("Plugin install is not supported in this environment");
      }
    } catch (err) {
      console.error("Failed to install plugin:", err);
      doToast.error(err.message || "Failed to install plugin");
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePlugin = async (plugin) => {
    try {
      setLoading(true);
      const newState = !plugin.enabled;

      if (typeof window.api?.plugin?.toggle === "function") {
        // Wait for authoritative response from main which reflects final enabled state
        const updatedPlugin = await window.api.plugin.toggle(plugin.id, newState);
        // Show toast based on actual returned state
        const actuallyEnabled = updatedPlugin && updatedPlugin.enabled;
        doToast.success(actuallyEnabled ? `${plugin.name} enabled` : `${plugin.name} disabled`);
      } else {
        // Fallback: update localStorage
        const updated = plugins.map((p) =>
          p.id === plugin.id ? { ...p, enabled: newState } : p
        );
        setPlugins(updated);
        localStorage.setItem(PLUGIN_STORAGE_KEY, JSON.stringify(updated));
        doToast.success(newState ? `${plugin.name} enabled` : `${plugin.name} disabled`);
      }

      // Refresh list after toggle
      await loadPlugins();
    } catch (err) {
      console.error("Failed to toggle plugin:", err);
      doToast.error("Failed to toggle plugin");
    } finally {
      setLoading(false);
    }
  };

  const handleUninstallPlugin = async (plugin) => {
    if (!window.confirm(`Uninstall "${plugin.name}"? This cannot be undone.`)) {
      return;
    }

    try {
      setLoading(true);
      
      if (typeof window.api?.plugin?.uninstall === "function") {
        await window.api.plugin.uninstall(plugin.id);
      } else {
        // Fallback: update localStorage
        const updated = plugins.filter((p) => p.id !== plugin.id);
        setPlugins(updated);
        localStorage.setItem(PLUGIN_STORAGE_KEY, JSON.stringify(updated));
      }
      
      doToast.success(`${plugin.name} uninstalled`);
      setShowDetailsModal(false);
      loadPlugins(); // Refresh
    } catch (err) {
      console.error("Failed to uninstall plugin:", err);
      doToast.error("Failed to uninstall plugin");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDetails = (plugin) => {
    setSelectedPlugin(plugin);
    setShowDetailsModal(true);
  };

  const handleOpenConfig = (plugin) => {
    setSelectedPlugin(plugin);
    setConfigData(plugin.config || {});
    setShowConfigModal(true);
  };

  const handleSaveConfig = async () => {
    if (!selectedPlugin) return;

    try {
      setLoading(true);
      
      if (typeof window.api?.plugin?.saveConfig === "function") {
        await window.api.plugin.saveConfig(selectedPlugin.id, configData);
      } else {
        // Fallback: update localStorage
        const updated = plugins.map((p) =>
          p.id === selectedPlugin.id ? { ...p, config: configData } : p
        );
        setPlugins(updated);
        localStorage.setItem(PLUGIN_STORAGE_KEY, JSON.stringify(updated));
      }
      
      doToast.success("Configuration saved");
      setShowConfigModal(false);
      loadPlugins(); // Refresh
    } catch (err) {
      console.error("Failed to save config:", err);
      doToast.error("Failed to save configuration");
    } finally {
      setLoading(false);
    }
  };

  const installedCount = plugins.filter((p) => p.enabled).length;

  return (
    <div className="p-4 w-full space-y-4 h-full flex flex-col">
      <BackButton to="/" className="pt-4 pl-2" />

      <div className="border-b pb-4">
        <h2 className="text-3xl font-bold text-slate-800 flex items-center gap-2 mb-1">
          🧩 Plugins
        </h2>
        <p className="text-slate-600 text-sm">
          Extend your MQTT client with custom features and integrations.
        </p>
      </div>

      {/* Developer Mode Toggle */}
      <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-purple-800">Developer Mode</p>
          <p className="text-xs text-purple-700">Load local plugins from disk (hot-reload)</p>
        </div>
        <button
          onClick={() => setDevMode(!devMode)}
          className={`px-3 py-1.5 rounded transition text-sm font-medium ${
            devMode
              ? "bg-purple-600 text-white"
              : "bg-white border border-purple-300 text-purple-700 hover:bg-purple-50"
          }`}
        >
          {devMode ? "ON" : "OFF"}
        </button>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={handleInstallPlugin}
          disabled={loading}
          className="bg-purple-600 hover:bg-purple-700 disabled:bg-slate-400 text-white px-4 py-2 rounded-lg transition flex items-center gap-2 font-medium"
          title="Install plugin from .zip file"
        >
          <Plus size={18} />
          Install Plugin
        </button>
        {devMode && (
          <button
            onClick={() => doToast.info("Load local plugin (feature coming soon)")}
            className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-4 py-2 rounded-lg transition flex items-center gap-2 font-medium"
            title="Load plugin from local folder"
          >
            <Download size={18} />
            Load Local Plugin
          </button>
        )}
      </div>

      {/* Plugins List */}
      <div className="flex-1 overflow-y-auto space-y-3">
        {plugins.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-6 text-center">
            <Info className="mx-auto mb-3 text-slate-400" size={32} />
            <p className="text-slate-700 font-medium mb-1">No plugins installed</p>
            <p className="text-slate-600 text-sm">
              Click "Install Plugin" above to get started, or enable Developer Mode to load a local plugin.
            </p>
          </div>
        ) : (
          <div>
            <div className="text-sm font-semibold text-slate-700 mb-3">
              📦 INSTALLED PLUGINS ({installedCount}/{plugins.length} enabled)
            </div>
            {plugins.map((plugin) => (
              <div
                key={plugin.id}
                className="bg-white border border-slate-200 rounded-lg p-4 hover:shadow-md transition flex items-start justify-between"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-slate-800">{plugin.name}</h3>
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                      v{plugin.version || "0.0.0"}
                    </span>
                    {plugin.enabled ? (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                        ✅ Enabled
                      </span>
                    ) : (
                      <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">
                        ⊘ Disabled
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mb-2">
                    {plugin.description || "No description available"}
                  </p>
                  <p className="text-xs text-slate-500">
                    By {plugin.author || "Unknown"}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 ml-4">
                  <button
                    onClick={() => handleTogglePlugin(plugin)}
                    disabled={loading}
                    className="p-2 hover:bg-slate-100 rounded transition"
                    title={plugin.enabled ? "Disable plugin" : "Enable plugin"}
                  >
                    {plugin.enabled ? (
                      <ToggleRight className="text-green-600" size={20} />
                    ) : (
                      <ToggleLeft className="text-slate-400" size={20} />
                    )}
                  </button>

                  {plugin.configurable && (
                    <button
                      onClick={() => handleOpenConfig(plugin)}
                      disabled={loading}
                      className="p-2 hover:bg-slate-100 rounded transition"
                      title="Configure plugin settings"
                    >
                      <Settings className="text-slate-600" size={20} />
                    </button>
                  )}

                  <button
                    onClick={() => handleOpenDetails(plugin)}
                    disabled={loading}
                    className="p-2 hover:bg-slate-100 rounded transition"
                    title="View plugin details"
                  >
                    <Info className="text-slate-600" size={20} />
                  </button>

                  <button
                    onClick={() => handleUninstallPlugin(plugin)}
                    disabled={loading}
                    className="p-2 hover:bg-red-50 rounded transition"
                    title="Uninstall plugin"
                  >
                    <Trash2 className="text-red-600" size={20} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Plugin Details Modal */}
      {showDetailsModal && selectedPlugin && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-96 overflow-y-auto">
            <div className="p-6 border-b border-slate-200 sticky top-0 bg-white flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">{selectedPlugin.name}</h3>
              <button
                onClick={() => setShowDetailsModal(false)}
                className="text-slate-500 hover:text-slate-700 text-xl"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-1">Version</p>
                <p className="text-sm text-slate-600">{selectedPlugin.version || "0.0.0"}</p>
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700 mb-1">Author</p>
                <p className="text-sm text-slate-600">{selectedPlugin.author || "Unknown"}</p>
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700 mb-1">Description</p>
                <p className="text-sm text-slate-600">
                  {selectedPlugin.description || "No description available"}
                </p>
              </div>

              {selectedPlugin.permissions && selectedPlugin.permissions.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">Permissions Required</p>
                  <div className="space-y-1">
                    {selectedPlugin.permissions.map((perm, idx) => (
                      <div key={idx} className="text-xs bg-yellow-50 border border-yellow-200 text-yellow-800 px-2 py-1 rounded">
                        ☑ {perm}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedPlugin.homepage && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-1">Homepage</p>
                  <a
                    href={selectedPlugin.homepage}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-purple-600 hover:underline"
                  >
                    {selectedPlugin.homepage}
                  </a>
                </div>
              )}

              <div className="border-t pt-4 flex gap-2">
                {selectedPlugin.configurable && (
                  <button
                    onClick={() => {
                      setShowDetailsModal(false);
                      handleOpenConfig(selectedPlugin);
                    }}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-2 rounded transition text-sm font-medium flex items-center justify-center gap-2"
                  >
                    <Settings size={16} /> Config
                  </button>
                )}
                <button
                  onClick={() => {
                    handleUninstallPlugin(selectedPlugin);
                  }}
                  className="flex-1 bg-red-100 hover:bg-red-200 text-red-800 px-3 py-2 rounded transition text-sm font-medium flex items-center justify-center gap-2"
                >
                  <Trash2 size={16} /> Uninstall
                </button>
                <button
                  onClick={() => setShowDetailsModal(false)}
                  className="flex-1 bg-slate-800 hover:bg-slate-900 text-white px-3 py-2 rounded transition text-sm font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Plugin Config Modal */}
      {showConfigModal && selectedPlugin && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-96 overflow-y-auto">
            <div className="p-6 border-b border-slate-200 sticky top-0 bg-white flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">
                Configure {selectedPlugin.name}
              </h3>
              <button
                onClick={() => setShowConfigModal(false)}
                className="text-slate-500 hover:text-slate-700 text-xl"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              {Object.keys(selectedPlugin.configSchema || {}).length === 0 ? (
                <p className="text-sm text-slate-600">
                  This plugin has no configurable options.
                </p>
              ) : (
                Object.entries(selectedPlugin.configSchema || {}).map(([key, schema]) => (
                  <div key={key}>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      {schema.label || key}
                    </label>
                    {schema.type === "string" ? (
                      <input
                        type="text"
                        value={configData[key] || schema.default || ""}
                        onChange={(e) =>
                          setConfigData({ ...configData, [key]: e.target.value })
                        }
                        placeholder={schema.placeholder || ""}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    ) : schema.type === "number" ? (
                      <input
                        type="number"
                        value={configData[key] || schema.default || 0}
                        onChange={(e) =>
                          setConfigData({
                            ...configData,
                            [key]: parseInt(e.target.value) || 0,
                          })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    ) : schema.type === "boolean" ? (
                      <input
                        type="checkbox"
                        checked={configData[key] || schema.default || false}
                        onChange={(e) =>
                          setConfigData({ ...configData, [key]: e.target.checked })
                        }
                        className="rounded"
                      />
                    ) : schema.enum ? (
                      <select
                        value={configData[key] || schema.default || ""}
                        onChange={(e) =>
                          setConfigData({ ...configData, [key]: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      >
                        {schema.enum.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={configData[key] || schema.default || ""}
                        onChange={(e) =>
                          setConfigData({ ...configData, [key]: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    )}
                    {schema.description && (
                      <p className="text-xs text-slate-500 mt-1">{schema.description}</p>
                    )}
                  </div>
                ))
              )}

              <div className="border-t pt-4 flex gap-2">
                <button
                  onClick={handleSaveConfig}
                  disabled={loading}
                  className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-400 text-white px-3 py-2 rounded transition text-sm font-medium"
                >
                  Save
                </button>
                <button
                  onClick={() => setShowConfigModal(false)}
                  className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-2 rounded transition text-sm font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Plugin Permission Request Modal */}
      {showPermissionModal && permissionRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Plugin Permission Request</h3>
              <button
                onClick={() => { setShowPermissionModal(false); setPermissionRequest(null); }}
                className="text-slate-500 hover:text-slate-700 text-xl"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-700">The plugin <strong>{permissionRequest.name}</strong> requests the following permissions:</p>
              <div className="space-y-2">
                {Array.isArray(permissionRequest.permissions) && permissionRequest.permissions.map((perm, i) => (
                  <div key={i} className="text-xs bg-yellow-50 border border-yellow-200 text-yellow-800 px-2 py-1 rounded">
                    ☑ {perm}
                  </div>
                ))}
              </div>

              <div className="border-t pt-4 flex gap-2">
                <button
                  onClick={async () => {
                    try {
                      setShowPermissionModal(false);
                      if (typeof window.api?.plugin?.toggle === 'function') {
                        await window.api.plugin.toggle(permissionRequest.id, true);
                        doToast.success(`${permissionRequest.name} enabled`);
                      }
                    } catch (err) {
                      console.error('Failed to enable plugin after granting permissions:', err);
                      doToast.error('Failed to enable plugin');
                    } finally {
                      setPermissionRequest(null);
                      loadPlugins();
                    }
                  }}
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white px-3 py-2 rounded transition text-sm font-medium"
                >
                  Allow & Enable
                </button>
                <button
                  onClick={() => { setShowPermissionModal(false); setPermissionRequest(null); doToast.info('Permissions denied'); }}
                  className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-2 rounded transition text-sm font-medium"
                >
                  Deny
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
