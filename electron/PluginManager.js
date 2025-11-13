/**
 * PluginManager.js
 * Handles plugin installation, loading, validation, enabling/disabling, and uninstalling.
 * Plugins are stored in userData/plugins/ directory and metadata is persisted in app store.
 */

import path from 'path';
import fs from 'fs/promises';
import AdmZip from 'adm-zip';
import { app } from 'electron';
import { fork } from 'child_process';
import { fileURLToPath } from 'url';

class PluginManager {
  constructor(store) {
    this.store = store;
    this.pluginsDir = path.join(app.getPath("userData"), "plugins");
    this.pluginInstances = new Map(); // Loaded plugin instances
    this.loadedPlugins = new Set(); // Plugin IDs that are currently loaded
    // Track child process references for sandboxed plugins
    this.pluginProcesses = new Map();
    // Track active subscriptions requested by plugins: { '<pluginId>::<topic>': unsubscribeFn }
    this.pluginSubscriptions = new Map();
  }

  // Plugin sandbox safety constants
  static PLUGIN_INIT_TIMEOUT_MS = 30 * 1000; // 30 seconds to init
  static PLUGIN_CRASH_WINDOW_MS = 60 * 60 * 1000; // 1 hour window
  static PLUGIN_CRASH_THRESHOLD = 3; // disable after 3 crashes within window

  /**
   * Initialize: ensure plugins directory exists and load metadata from store
   */
  async initialize() {
    try {
      // Create plugins directory if it doesn't exist
      await fs.mkdir(this.pluginsDir, { recursive: true });

      // Load plugin metadata from store
      const savedPlugins = this.store.get("plugins", []);
      console.log(
        `[PluginManager] Initialized with ${savedPlugins.length} plugins`
      );

      return savedPlugins;
    } catch (err) {
      console.error("[PluginManager] Failed to initialize:", err);
      return [];
    }
  }

  /**
   * List all installed plugins with their metadata
   */
  async listPlugins() {
    try {
      const savedPlugins = this.store.get("plugins", []);
      return savedPlugins;
    } catch (err) {
      console.error("[PluginManager] Failed to list plugins:", err);
      return [];
    }
  }

  /**
   * Validate plugin manifest structure
   */
  validateManifest(manifest) {
    if (!manifest.id || typeof manifest.id !== "string") {
      throw new Error("Plugin manifest missing or invalid 'id' field");
    }
    if (!manifest.name || typeof manifest.name !== "string") {
      throw new Error("Plugin manifest missing or invalid 'name' field");
    }
    if (!manifest.version || typeof manifest.version !== "string") {
      throw new Error("Plugin manifest missing or invalid 'version' field");
    }
    if (!manifest.entry || typeof manifest.entry !== "string") {
      throw new Error("Plugin manifest missing or invalid 'entry' field");
    }

    return true;
  }

  /**
   * Load a plugin from a folder (e.g., from .zip extraction or local dev)
   * @param {string} pluginPath - Absolute path to plugin folder
   * @returns {object} Plugin metadata
   */
  async loadPluginFromPath(pluginPath) {
    try {
      // Read manifest.json
      const manifestPath = path.join(pluginPath, "manifest.json");
      const manifestContent = await fs.readFile(manifestPath, "utf-8");
      const manifest = JSON.parse(manifestContent);

      // Validate
      this.validateManifest(manifest);

      // Extract plugin info (metadata only; don't load code yet)
      const pluginInfo = {
        id: manifest.id,
        name: manifest.name,
        version: manifest.version,
        author: manifest.author || "Unknown",
        description: manifest.description || "",
        homepage: manifest.homepage || "",
        permissions: manifest.permissions || [],
        configurable: !!manifest.configSchema,
        configSchema: manifest.configSchema || {},
        entry: manifest.entry,
        installed: new Date().toISOString(),
        enabled: false, // Default: disabled on first install
        path: pluginPath,
      };

      return pluginInfo;
    } catch (err) {
      console.error("[PluginManager] Failed to load plugin from path:", err);
      throw new Error(`Invalid plugin: ${err.message}`);
    }
  }

  /**
   * Install a plugin from a .zip file or local folder
   * @param {string} sourcePath - Source path (.zip file or folder)
   * @returns {object} Installed plugin metadata
   */
  async installPlugin(sourcePath) {
    let tempDir = null;
    try {
      // Determine if source is a .zip file or folder
      let pluginSourcePath = sourcePath;

      if (sourcePath.toLowerCase().endsWith('.zip')) {
        // Extract .zip file to a temporary directory
        console.log(`[PluginManager] Extracting zip file: ${sourcePath}`);
        tempDir = path.join(this.pluginsDir, `.temp-${Date.now()}`);
        await fs.mkdir(tempDir, { recursive: true });

        try {
          const zip = new AdmZip(sourcePath);
          zip.extractAllTo(tempDir, true);
          console.log(`[PluginManager] Zip extracted to: ${tempDir}`);
        } catch (err) {
          throw new Error(`Failed to extract zip file: ${err.message}`);
        }

        // Check if extracted content is a single folder (common pattern)
        // If so, use that folder as the plugin source
        const extracted = await fs.readdir(tempDir);
        if (extracted.length === 1) {
          const firstItem = path.join(tempDir, extracted[0]);
          const stat = await fs.stat(firstItem);
          if (stat.isDirectory()) {
            pluginSourcePath = firstItem;
            console.log(`[PluginManager] Using single extracted folder as source: ${pluginSourcePath}`);
          }
        } else {
          // Multiple items or files at root; use the temp dir directly
          pluginSourcePath = tempDir;
        }
      }

      // Load and validate plugin from the source path (zip-extracted or folder)
      const pluginInfo = await this.loadPluginFromPath(pluginSourcePath);

      // Check if already installed
      const existing = this.store
        .get("plugins", [])
        .find((p) => p.id === pluginInfo.id);
      if (existing) {
        throw new Error(
          `Plugin "${pluginInfo.name}" is already installed. Uninstall first to reinstall.`
        );
      }

      // Copy plugin to plugins directory
      const destPath = path.join(this.pluginsDir, pluginInfo.id);
      await this.copyDirectory(pluginSourcePath, destPath);

      // Update metadata with final path
      pluginInfo.path = destPath;

      // Save to store
      const plugins = this.store.get("plugins", []);
      plugins.push(pluginInfo);
      this.store.set("plugins", plugins);

      console.log(
        `[PluginManager] Plugin installed: ${pluginInfo.name} (${pluginInfo.id})`
      );

      return pluginInfo;
    } catch (err) {
      console.error("[PluginManager] Failed to install plugin:", err);
      throw err;
    } finally {
      // Clean up temporary directory if one was created
      if (tempDir) {
        try {
          await this.deleteDirectory(tempDir);
          console.log(`[PluginManager] Cleaned up temp directory: ${tempDir}`);
        } catch (err) {
          console.warn(`[PluginManager] Failed to clean up temp directory: ${err.message}`);
        }
      }
    }
  }

  /**
   * Enable a plugin (mark as enabled, don't load code yet)
   * @param {string} pluginId
   */
  async enablePlugin(pluginId) {
    try {
      const plugins = this.store.get("plugins", []);
      const plugin = plugins.find((p) => p.id === pluginId);

      if (!plugin) {
        throw new Error(`Plugin "${pluginId}" not found`);
      }

      plugin.enabled = true;
      this.store.set("plugins", plugins);

      console.log(`[PluginManager] Plugin enabled: ${pluginId}`);

      return plugin;
    } catch (err) {
      console.error("[PluginManager] Failed to enable plugin:", err);
      throw err;
    }
  }

  /**
   * Disable a plugin (mark as disabled)
   * @param {string} pluginId
   */
  async disablePlugin(pluginId) {
    try {
      const plugins = this.store.get("plugins", []);
      const plugin = plugins.find((p) => p.id === pluginId);

      if (!plugin) {
        throw new Error(`Plugin "${pluginId}" not found`);
      }

      plugin.enabled = false;
      this.store.set("plugins", plugins);

      // If loaded in a sandboxed process, signal it to shutdown
      if (this.pluginProcesses.has(pluginId)) {
        try {
          const child = this.pluginProcesses.get(pluginId);
          // Ask child to perform its unload and then exit
          if (child && child.connected) {
            child.send({ type: 'shutdown' });
            // Give it a short grace period
            setTimeout(() => {
              try {
                if (!child.killed) child.kill();
              } catch (e) {}
            }, 2000);
          }
        } catch (e) {
          console.warn('[PluginManager] Error shutting down plugin process:', e);
        }
        this.pluginProcesses.delete(pluginId);
      }

      if (this.pluginInstances.has(pluginId)) {
        this.pluginInstances.delete(pluginId);
        this.loadedPlugins.delete(pluginId);
      }

      console.log(`[PluginManager] Plugin disabled: ${pluginId}`);

      return plugin;
    } catch (err) {
      console.error("[PluginManager] Failed to disable plugin:", err);
      throw err;
    }
  }

  /**
   * Uninstall a plugin (remove from disk and store)
   * @param {string} pluginId
   */
  async uninstallPlugin(pluginId) {
    try {
      // Disable first (cleanup)
      const plugins = this.store.get("plugins", []);
      const plugin = plugins.find((p) => p.id === pluginId);

      if (!plugin) {
        throw new Error(`Plugin "${pluginId}" not found`);
      }

      // Unload if active
      if (plugin.enabled) {
        await this.disablePlugin(pluginId);
      }

      // Delete from disk
      const pluginPath = plugin.path || path.join(this.pluginsDir, pluginId);
      try {
        await this.deleteDirectory(pluginPath);
      } catch (err) {
        console.warn(
          `[PluginManager] Failed to delete plugin folder: ${err.message}`
        );
      }

      // Remove from store
      const updated = plugins.filter((p) => p.id !== pluginId);
      this.store.set("plugins", updated);

      console.log(`[PluginManager] Plugin uninstalled: ${pluginId}`);

      return true;
    } catch (err) {
      console.error("[PluginManager] Failed to uninstall plugin:", err);
      throw err;
    }
  }

  /**
   * Toggle plugin enabled state
   * @param {string} pluginId
   * @param {boolean} enabled
   */
  async togglePlugin(pluginId, enabled) {
    if (enabled) {
      return await this.enablePlugin(pluginId);
    } else {
      return await this.disablePlugin(pluginId);
    }
  }

  /**
   * Save plugin configuration
   * @param {string} pluginId
   * @param {object} config
   */
  async savePluginConfig(pluginId, config) {
    try {
      const plugins = this.store.get("plugins", []);
      const plugin = plugins.find((p) => p.id === pluginId);

      if (!plugin) {
        throw new Error(`Plugin "${pluginId}" not found`);
      }

      plugin.config = config;
      this.store.set("plugins", plugins);

      // If plugin is loaded and has a config callback, notify it
      // If plugin is running in sandboxed process, send config update
      if (this.pluginProcesses.has(pluginId)) {
        try {
          const child = this.pluginProcesses.get(pluginId);
          if (child && child.connected) {
            child.send({ type: 'config:update', config });
          }
        } catch (e) {
          console.warn('[PluginManager] Failed to send config update to plugin process:', e);
        }
      } else if (this.pluginInstances.has(pluginId)) {
        const instance = this.pluginInstances.get(pluginId);
        if (instance.onConfigUpdate) {
          await instance.onConfigUpdate(config);
        }
      }

      console.log(`[PluginManager] Plugin config saved: ${pluginId}`);

      return plugin;
    } catch (err) {
      console.error("[PluginManager] Failed to save plugin config:", err);
      throw err;
    }
  }

  /**
   * Load plugin code into memory (called at app startup or when enabled)
   * Returns a context object that plugin code can use
   * @param {object} plugin
   * @param {object} appContext - {store, ipc, logger, mqtt, ui}
   */
  async loadPluginCode(plugin, appContext) {
    try {
      if (this.pluginInstances.has(plugin.id)) {
        console.warn(
          `[PluginManager] Plugin already loaded: ${plugin.id}, skipping`
        );
        return this.pluginInstances.get(plugin.id);
      }

      // For Phase 2 sandboxing we run plugins in a forked process and
      // communicate over IPC. The child process will load the plugin file
      // and invoke lifecycle hooks inside its own process. The main process
      // only proxies allowed API calls based on declared permissions.

      // Resolve __dirname for ESM
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = path.dirname(__filename);

      const sandboxScript = path.join(__dirname, 'plugin-sandbox.js');
      const entryFullPath = path.join(plugin.path, plugin.entry);

      // Spawn a child process running the sandbox script. Pass the plugin entry
      // as the first argument. Use IPC stdio so we can message.
      const child = fork(sandboxScript, [entryFullPath], {
        cwd: plugin.path,
        stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
      });

      // Track crash timestamps for this plugin to detect frequent crashes
      if (!this.pluginCrashTimestamps) this.pluginCrashTimestamps = new Map();

      // Setup an init timeout: plugin must send either 'loaded' and then 'ready' within timeout
      let initTimer = setTimeout(() => {
        try {
          console.error(`[PluginManager] Plugin initialization timeout for ${plugin.id}. Killing process.`);
          if (child && !child.killed) child.kill('SIGTERM');
          // Force kill shortly after if still alive
          setTimeout(() => { try { if (child && !child.killed) child.kill('SIGKILL'); } catch (e) {} }, 5000);
          // Update plugin state in store with an error marker
          const plugins = this.store.get('plugins', []);
          const p = plugins.find(x => x.id === plugin.id);
          if (p) { p.enabled = false; p.lastError = 'initialization_timeout'; this.store.set('plugins', plugins); }
        } catch (e) {
          console.error('[PluginManager] Error during plugin init timeout handling:', e);
        }
      }, PluginManager.PLUGIN_INIT_TIMEOUT_MS);

      // Wire messages from plugin process to host actions, enforcing
      // permissions declared in the manifest.
      child.on('message', async (msg) => {
        try {
          if (!msg || typeof msg !== 'object') return;

          // Clear init timer when child notifies it's loaded or ready
          if (msg.type === 'loaded' || msg.type === 'ready') {
            try { clearTimeout(initTimer); } catch (e) {}
          }

          // Log child error messages for debugging
          if (msg.type === 'error') {
            console.error(`[PluginManager] Plugin child error (${plugin.id}):`, msg.error);
            return;
          }

          // Expected message shape: { type: 'request', action: 'log'|'toast'|'mqtt:publish'|..., payload }
          if (msg.type === 'request') {
            const action = msg.action;
            const payload = msg.payload;

            // Basic permission enforcement mapping
            const allowed = (perm) => (plugin.permissions || []).includes(perm);

        switch (action) {
              case 'log':
                // allow if plugin has 'log' permission
                if (allowed('log')) {
                  console.log(`[plugin:${plugin.id}]`, payload);
                  child.send({ type: 'response', id: msg.id, ok: true });
                } else {
                  child.send({ type: 'response', id: msg.id, ok: false, error: 'permission_denied' });
                }
                break;
              case 'toast':
                if (allowed('ui.toast') || allowed('toast')) {
                  if (appContext && appContext.ui && typeof appContext.ui.toast === 'function') {
                    appContext.ui.toast(payload.message || String(payload));
                    child.send({ type: 'response', id: msg.id, ok: true });
                  } else {
                    child.send({ type: 'response', id: msg.id, ok: false, error: 'toast_api_unavailable' });
                  }
                } else {
                  child.send({ type: 'response', id: msg.id, ok: false, error: 'permission_denied' });
                }
                break;
              case 'store.get':
                if (allowed('store')) {
                  const val = this.store.get(payload.key);
                  child.send({ type: 'response', id: msg.id, ok: true, result: val });
                } else {
                  child.send({ type: 'response', id: msg.id, ok: false, error: 'permission_denied' });
                }
                break;
              case 'store.set':
                if (allowed('store')) {
                  this.store.set(payload.key, payload.value);
                  child.send({ type: 'response', id: msg.id, ok: true });
                } else {
                  child.send({ type: 'response', id: msg.id, ok: false, error: 'permission_denied' });
                }
                break;
              case 'mqtt.publish':
                if (allowed('mqtt')) {
                  if (appContext && appContext.mqtt && typeof appContext.mqtt.publish === 'function') {
                    try {
                      const profileName = payload.profileName || 'default';
                      await appContext.mqtt.publish(profileName, payload.topic, payload.message, payload.options || {});
                      child.send({ type: 'response', id: msg.id, ok: true });
                    } catch (err) {
                      child.send({ type: 'response', id: msg.id, ok: false, error: String(err) });
                    }
                  } else {
                    child.send({ type: 'response', id: msg.id, ok: false, error: 'mqtt_api_unavailable' });
                  }
                } else {
                  child.send({ type: 'response', id: msg.id, ok: false, error: 'permission_denied' });
                }
                break;
              case 'mqtt.subscribe':
                // payload: { profileName, topic }
                if (allowed('mqtt') || allowed('mqtt.subscribe')) {
                  try {
                    if (appContext && appContext.mqtt && typeof appContext.mqtt.subscribe === 'function') {
                      // Attempt to subscribe; if the mqtt wrapper returns an unsubscribe function, store it
                      const profileName = payload.profileName || 'default';
                      const topic = payload.topic;
                      const unsub = await appContext.mqtt.subscribe(profileName, topic, (receivedTopic, receivedPayload) => {
                        try {
                          // Forward message to plugin process
                          child.send({ type: 'event', event: 'mqtt:message', topic: receivedTopic, payload: receivedPayload });
                        } catch (e) {}
                      });

                      // If subscribe returned a function, keep it
                      if (typeof unsub === 'function') {
                        this.pluginSubscriptions.set(`${plugin.id}::${payload.topic}`, unsub);
                      }

                      child.send({ type: 'response', id: msg.id, ok: true });
                    } else {
                      child.send({ type: 'response', id: msg.id, ok: false, error: 'mqtt_api_unavailable' });
                    }
                  } catch (err) {
                    child.send({ type: 'response', id: msg.id, ok: false, error: String(err) });
                  }
                } else {
                  child.send({ type: 'response', id: msg.id, ok: false, error: 'permission_denied' });
                }
                break;
              case 'mqtt.unsubscribe':
                if (allowed('mqtt') || allowed('mqtt.subscribe')) {
                  try {
                    const topic = payload.topic;
                    const key = `${plugin.id}::${topic}`;
                    const unsubFn = this.pluginSubscriptions.get(key);
                    if (typeof unsubFn === 'function') {
                      try { unsubFn(); } catch (e) {}
                      this.pluginSubscriptions.delete(key);
                      child.send({ type: 'response', id: msg.id, ok: true });
                    } else {
                      child.send({ type: 'response', id: msg.id, ok: false, error: 'not_subscribed' });
                    }
                  } catch (err) {
                    child.send({ type: 'response', id: msg.id, ok: false, error: String(err) });
                  }
                } else {
                  child.send({ type: 'response', id: msg.id, ok: false, error: 'permission_denied' });
                }
                break;
              case 'store.keys':
                if (allowed('store')) {
                  try {
                    const prefix = payload && payload.prefix ? String(payload.prefix) : '';
                    const allKeys = Object.keys(this.store.store || {});
                    const keys = prefix ? allKeys.filter(k => k.startsWith(prefix)) : allKeys;
                    child.send({ type: 'response', id: msg.id, ok: true, result: keys });
                  } catch (err) {
                    child.send({ type: 'response', id: msg.id, ok: false, error: String(err) });
                  }
                } else {
                  child.send({ type: 'response', id: msg.id, ok: false, error: 'permission_denied' });
                }
                break;
              default:
                child.send({ type: 'response', id: msg.id, ok: false, error: 'unknown_action' });
            }
          }
        } catch (err) {
          console.error('[PluginManager] Error handling child message:', err);
        }
      });

      // Handle child exit
      child.on('exit', (code, signal) => {
        console.log(`[PluginManager] Plugin process exited: ${plugin.id} (code=${code} signal=${signal})`);
        try {
          // Track crash timestamps for throttling
          if (code !== 0) {
            const now = Date.now();
            const arr = this.pluginCrashTimestamps.get(plugin.id) || [];
            arr.push(now);
            // prune old entries outside window
            const windowStart = now - PluginManager.PLUGIN_CRASH_WINDOW_MS;
            const pruned = arr.filter(ts => ts >= windowStart);
            this.pluginCrashTimestamps.set(plugin.id, pruned);

            if (pruned.length >= PluginManager.PLUGIN_CRASH_THRESHOLD) {
              // Disable plugin automatically to avoid crash loops
              try {
                const plugins = this.store.get('plugins', []);
                const p = plugins.find(x => x.id === plugin.id);
                if (p) {
                  p.enabled = false;
                  p.lastError = `crash_loop_disabled_${pruned.length}`;
                  this.store.set('plugins', plugins);
                }
                console.error(`[PluginManager] Plugin ${plugin.id} disabled due to ${pruned.length} crashes within ${PluginManager.PLUGIN_CRASH_WINDOW_MS/1000/60} minutes.`);
              } catch (e) {
                console.error('[PluginManager] Failed to disable plugin after repeated crashes:', e);
              }
            }
          }
        } catch (e) {
          console.error('[PluginManager] Error processing plugin exit:', e);
        }

        this.pluginProcesses.delete(plugin.id);
        this.pluginInstances.delete(plugin.id);
        this.loadedPlugins.delete(plugin.id);
        // Cleanup any subscriptions
        for (const key of Array.from(this.pluginSubscriptions.keys())) {
          if (key.startsWith(`${plugin.id}::`)) this.pluginSubscriptions.delete(key);
        }
      });

      // Log stderr output for debugging
      if (child.stderr) {
        child.stderr.on('data', (data) => {
          console.error(`[PluginManager] Plugin stderr (${plugin.id}):`, data.toString());
        });
      }

      // Save process ref
      this.pluginProcesses.set(plugin.id, child);

      // Initialize plugin inside the child process with initial config & permissions
      child.send({ type: 'init', config: plugin.config || {}, permissions: plugin.permissions || [] });

      // Create a lightweight proxy instance we can use to notify config updates, unload, etc.
      const proxyInstance = {
        id: plugin.id,
        send: (msg) => {
          if (child && child.connected) child.send(msg);
        },
        kill: () => {
          try {
            if (child && child.kill) child.kill();
          } catch (e) {}
        },
      };

      this.pluginInstances.set(plugin.id, proxyInstance);
      this.loadedPlugins.add(plugin.id);

      console.log(`[PluginManager] Plugin sandbox started: ${plugin.id}`);

      return proxyInstance;
    } catch (err) {
      console.error(
        `[PluginManager] Failed to load plugin code (${plugin.id}):`,
        err
      );
      throw err;
    }
  }

  /**
   * Load all enabled plugins at app startup
   */
  async loadEnabledPlugins(appContext) {
    try {
      const plugins = await this.listPlugins();
      const enabledPlugins = plugins.filter((p) => p.enabled);

      console.log(`[PluginManager] Loading ${enabledPlugins.length} enabled plugins`);

      for (const plugin of enabledPlugins) {
        try {
          await this.loadPluginCode(plugin, appContext);
        } catch (err) {
          console.error(
            `[PluginManager] Failed to load enabled plugin (${plugin.id}):`,
            err.message
          );
          // Don't crash: disable the plugin and continue
          await this.disablePlugin(plugin.id);
        }
      }
    } catch (err) {
      console.error("[PluginManager] Failed to load enabled plugins:", err);
    }
  }

  /**
   * Unload all plugins (called on app quit)
   */
  async unloadAllPlugins() {
    try {
      for (const [pluginId, instance] of this.pluginInstances.entries()) {
        if (instance.onUnload && typeof instance.onUnload === "function") {
          try {
            await instance.onUnload();
          } catch (err) {
            console.error(
              `[PluginManager] Error unloading plugin (${pluginId}):`,
              err
            );
          }
        }
      }

      this.pluginInstances.clear();
      this.loadedPlugins.clear();

      console.log("[PluginManager] All plugins unloaded");
    } catch (err) {
      console.error("[PluginManager] Failed to unload all plugins:", err);
    }
  }

  /**
   * Helper: Copy directory recursively
   */
  async copyDirectory(src, dest) {
    try {
      await fs.mkdir(dest, { recursive: true });
      const files = await fs.readdir(src);

      for (const file of files) {
        const srcPath = path.join(src, file);
        const destPath = path.join(dest, file);
        const stat = await fs.stat(srcPath);

        if (stat.isDirectory()) {
          await this.copyDirectory(srcPath, destPath);
        } else {
          await fs.copyFile(srcPath, destPath);
        }
      }
    } catch (err) {
      console.error("[PluginManager] Failed to copy directory:", err);
      throw err;
    }
  }

  /**
   * Helper: Delete directory recursively
   */
  async deleteDirectory(dirPath) {
    try {
      const files = await fs.readdir(dirPath);

      for (const file of files) {
        const filePath = path.join(dirPath, file);
        const stat = await fs.stat(filePath);

        if (stat.isDirectory()) {
          await this.deleteDirectory(filePath);
        } else {
          await fs.unlink(filePath);
        }
      }

      await fs.rmdir(dirPath);
    } catch (err) {
      console.error("[PluginManager] Failed to delete directory:", err);
      throw err;
    }
  }
}

export default PluginManager;
