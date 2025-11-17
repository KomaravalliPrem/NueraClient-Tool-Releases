import React, { useState, useEffect } from "react";
import { Plus, Settings, Trash2, ToggleRight, ToggleLeft, AlertCircle, Download, Info } from "lucide-react";
import { doToast } from "../utils/toastHelper";
import BackButton from "../components/BackButton";
import { useLanguage } from "../contexts/LanguageContext";

const PLUGIN_STORAGE_KEY = "installedPlugins";

export default function Plugins() {
  const { t } = useLanguage();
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
      doToast.t.error('failedToLoadPlugins');
    } finally {
      setLoading(false);
    }
  };

  const handleInstallPlugin = async () => {
    try {
      // Allow user to choose a plugin folder or .zip file
      if (typeof window.api?.openFile !== "function") {
        doToast.t.error('filePickerNotAvailable');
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
        doToast.t.success('pluginInstalledSuccessfully');
        loadPlugins();
      } else {
        doToast.t.error('pluginInstallNotSupported');
      }
    } catch (err) {
      console.error("Failed to install plugin:", err);
      doToast.t.error('failedToInstallPlugin', { error: err.message || '' });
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
        doToast.t.success(actuallyEnabled ? 'pluginEnabled' : 'pluginDisabled', { name: plugin.name });
      } else {
        // Fallback: update localStorage
        const updated = plugins.map((p) =>
          p.id === plugin.id ? { ...p, enabled: newState } : p
        );
        setPlugins(updated);
        localStorage.setItem(PLUGIN_STORAGE_KEY, JSON.stringify(updated));
        doToast.t.success(newState ? 'pluginEnabled' : 'pluginDisabled', { name: plugin.name });
      }

      // Refresh list after toggle
      await loadPlugins();
    } catch (err) {
      console.error("Failed to toggle plugin:", err);
      doToast.t.error('failedToTogglePlugin');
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
      
      doToast.t.success('pluginUninstalled', { name: plugin.name });
      setShowDetailsModal(false);
      loadPlugins(); // Refresh
    } catch (err) {
      console.error("Failed to uninstall plugin:", err);
      doToast.t.error('failedToUninstallPlugin');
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
      
      doToast.t.success('configurationSaved');
      setShowConfigModal(false);
      loadPlugins(); // Refresh
    } catch (err) {
      console.error("Failed to save config:", err);
      doToast.t.error('failedToSaveConfiguration');
    } finally {
      setLoading(false);
    }
  };

  const installedCount = plugins.filter((p) => p.enabled).length;

  return (
    <div className="p-4 w-full space-y-4 h-full flex flex-col bg-gray-50 dark:bg-dark-bg-primary transition-colors duration-300">
      <BackButton to="/" className="pt-4 pl-2" />

      <div className="border-b dark:border-dark-border pb-4">
        <h2 className="text-3xl font-bold text-slate-800 dark:text-dark-text-primary flex items-center gap-2 mb-1">
          🧩 {t('pluginsTitle')}
        </h2>
        <p className="text-slate-600 dark:text-dark-text-secondary text-sm">
          {t('pluginsSubtitle')}
        </p>
      </div>

      {/* Developer Mode Toggle */}
      <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700 rounded-lg p-3 flex items-center justify-between transition-colors duration-300">
        <div>
          <p className="text-sm font-medium text-purple-800 dark:text-purple-300">{t('developerMode')}</p>
          <p className="text-xs text-purple-700 dark:text-purple-400">{t('loadLocalPlugins')}</p>
        </div>
        <button
          onClick={() => setDevMode(!devMode)}
          className={`px-3 py-1.5 rounded transition text-sm font-medium ${
            devMode
              ? "bg-purple-600 dark:bg-dark-accent-purple text-white"
              : "bg-white dark:bg-dark-bg-tertiary border border-purple-300 dark:border-dark-border text-purple-700 dark:text-dark-text-primary hover:bg-purple-50 dark:hover:bg-slate-700"
          }`}
        >
          {devMode ? t('on') : t('off')}
        </button>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={handleInstallPlugin}
          disabled={loading}
          className="bg-purple-600 dark:bg-dark-accent-purple hover:bg-purple-700 dark:hover:bg-purple-600 disabled:bg-slate-400 dark:disabled:bg-slate-600 text-white px-4 py-2 rounded-lg transition flex items-center gap-2 font-medium"
          title="Install plugin from .zip file"
        >
          <Plus size={18} />
          {t('installPlugin')}
        </button>
        {devMode && (
          <button
            onClick={() => doToast.t.info('loadLocalPluginComingSoon')}
            className="bg-slate-200 dark:bg-dark-bg-tertiary hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-dark-text-primary px-4 py-2 rounded-lg transition flex items-center gap-2 font-medium"
            title="Load plugin from local folder"
          >
            <Download size={18} />
            {t('loadLocalPlugin')}
          </button>
        )}
      </div>

      {/* Plugins List */}
      <div className="flex-1 overflow-y-auto space-y-3">
        {plugins.length === 0 ? (
          <div className="bg-slate-50 dark:bg-dark-bg-secondary border border-slate-200 dark:border-dark-border rounded-lg p-6 text-center transition-colors duration-300">
            <Info className="mx-auto mb-3 text-slate-400 dark:text-dark-text-muted" size={32} />
            <p className="text-slate-700 dark:text-dark-text-primary font-medium mb-1">{t('noPluginsInstalled')}</p>
            <p className="text-slate-600 dark:text-dark-text-secondary text-sm">
              {t('clickInstallPlugin')}
            </p>
          </div>
        ) : (
          <div>
            <div className="text-sm font-semibold text-slate-700 dark:text-dark-text-primary mb-3">
              📦 {t('installedPlugins')} ({installedCount}/{plugins.length} {t('enabled').toLowerCase()})
            </div>
            {plugins.map((plugin) => (
              <div
                key={plugin.id}
                className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm border border-slate-200 dark:border-dark-border rounded-lg p-4 hover:shadow-md dark:hover:shadow-dark-md transition flex items-start justify-between"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-slate-800 dark:text-dark-text-primary">{plugin.name}</h3>
                    <span className="text-xs bg-slate-100 dark:bg-dark-bg-tertiary text-slate-600 dark:text-dark-text-secondary px-2 py-0.5 rounded">
                      v{plugin.version || "0.0.0"}
                    </span>
                    {plugin.enabled ? (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                        ✅ {t('enabled')}
                      </span>
                    ) : (
                      <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">
                        ⊘ {t('disabled')}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-dark-text-secondary mb-2">
                    {plugin.description || t('noDescriptionAvailable')}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-dark-text-muted">
                    {t('by')} {plugin.author || t('unknown')}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 ml-4">
                  <button
                    onClick={() => handleTogglePlugin(plugin)}
                    disabled={loading}
                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition"
                    title={plugin.enabled ? t('disablePlugin') : t('enablePlugin')}
                  >
                    {plugin.enabled ? (
                      <ToggleRight className="text-green-600 dark:text-dark-accent-green" size={20} />
                    ) : (
                      <ToggleLeft className="text-slate-400 dark:text-dark-text-muted" size={20} />
                    )}
                  </button>

                  {plugin.configurable && (
                    <button
                      onClick={() => handleOpenConfig(plugin)}
                      disabled={loading}
                      className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition"
                      title={t('configurePlugin')}
                    >
                      <Settings className="text-slate-600 dark:text-dark-text-secondary" size={20} />
                    </button>
                  )}

                  <button
                    onClick={() => handleOpenDetails(plugin)}
                    disabled={loading}
                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition"
                    title={t('viewPluginDetails')}
                  >
                    <Info className="text-slate-600 dark:text-dark-text-secondary" size={20} />
                  </button>

                  <button
                    onClick={() => handleUninstallPlugin(plugin)}
                    disabled={loading}
                    className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition"
                    title={t('uninstallPlugin')}
                  >
                    <Trash2 className="text-red-600 dark:text-dark-accent-red" size={20} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Plugin Details Modal */}
      {showDetailsModal && selectedPlugin && (
        <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50 p-4">
          <div className="bg-white/95 dark:bg-dark-bg-secondary/95 backdrop-blur-md rounded-lg shadow-xl dark:shadow-dark-xl border border-slate-200 dark:border-dark-border max-w-md w-full max-h-96 overflow-y-auto">
            <div className="p-6 border-b border-slate-200 dark:border-dark-border sticky top-0 bg-white dark:bg-dark-bg-secondary flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800 dark:text-dark-text-primary">{selectedPlugin.name}</h3>
              <button
                onClick={() => setShowDetailsModal(false)}
                className="text-slate-500 dark:text-dark-text-muted hover:text-slate-700 dark:hover:text-dark-text-primary text-xl"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-dark-text-secondary mb-1">{t('version')}</p>
                <p className="text-sm text-slate-600 dark:text-dark-text-primary">{selectedPlugin.version || "0.0.0"}</p>
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700 mb-1">{t('author')}</p>
                <p className="text-sm text-slate-600">{selectedPlugin.author || t('unknown')}</p>
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700 mb-1">{t('description')}</p>
                <p className="text-sm text-slate-600">
                  {selectedPlugin.description || t('noDescriptionAvailable')}
                </p>
              </div>

              {selectedPlugin.permissions && selectedPlugin.permissions.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">{t('permissionsRequired')}</p>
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
                  <p className="text-sm font-semibold text-slate-700 mb-1">{t('homepage')}</p>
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
                    <Settings size={16} /> {t('config')}
                  </button>
                )}
                <button
                  onClick={() => {
                    handleUninstallPlugin(selectedPlugin);
                  }}
                  className="flex-1 bg-red-100 hover:bg-red-200 text-red-800 px-3 py-2 rounded transition text-sm font-medium flex items-center justify-center gap-2"
                >
                  <Trash2 size={16} /> {t('uninstall')}
                </button>
                <button
                  onClick={() => setShowDetailsModal(false)}
                  className="flex-1 bg-slate-800 hover:bg-slate-900 text-white px-3 py-2 rounded transition text-sm font-medium"
                >
                  {t('close')}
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
                {t('configure')} {selectedPlugin.name}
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
                  {t('noConfigurableOptions')}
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
                  {t('save')}
                </button>
                <button
                  onClick={() => setShowConfigModal(false)}
                  className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-2 rounded transition text-sm font-medium"
                >
                  {t('cancel')}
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
              <h3 className="text-lg font-bold text-slate-800">{t('pluginPermissionRequest')}</h3>
              <button
                onClick={() => { setShowPermissionModal(false); setPermissionRequest(null); }}
                className="text-slate-500 hover:text-slate-700 text-xl"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-700">{t('plugins')} <strong>{permissionRequest.name}</strong> {t('requestsPermissions')}</p>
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
                        doToast.t.success('pluginEnabled', { name: permissionRequest.name });
                      }
                    } catch (err) {
                      console.error('Failed to enable plugin after granting permissions:', err);
                      doToast.t.error('failedToEnablePlugin');
                    } finally {
                      setPermissionRequest(null);
                      loadPlugins();
                    }
                  }}
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white px-3 py-2 rounded transition text-sm font-medium"
                >
                  {t('allowAndEnable')}
                </button>
                <button
                  onClick={() => { setShowPermissionModal(false); setPermissionRequest(null); doToast.t.info('permissionsDenied'); }}
                  className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-2 rounded transition text-sm font-medium"
                >
                  {t('deny')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
