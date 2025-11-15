// plugin-sandbox.js
// This script is intended to be spawned as a child process (fork).
// It loads a plugin's entry module (CommonJS) and executes lifecycle hooks
// inside this process. Communication with the host is via process.send()/on('message').

import path from 'path';
import fs from 'fs';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

let plugin = null;
let initialized = false;
let config = {};
let permissions = [];
let pendingRequests = new Map();
let requestCounter = 1;

function sendRequest(action, payload) {
  return new Promise((resolve) => {
    const id = String(requestCounter++);
    pendingRequests.set(id, resolve);
    process.send({ type: 'request', id, action, payload });
  });
}

function handleHostResponse(msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'response' && msg.id) {
    const cb = pendingRequests.get(String(msg.id));
    if (cb) {
      pendingRequests.delete(String(msg.id));
      cb(msg);
    }
  }
}

process.on('message', async (msg) => {
  try {
    if (!msg || typeof msg !== 'object') return;

    switch (msg.type) {
      case 'init':
        config = msg.config || {};
        permissions = msg.permissions || [];
        if (!initialized && plugin && typeof plugin.onLoad === 'function') {
          // Provide a simple pluginContext: methods call host via IPC
          const pluginContext = {
            config,
            permissions,
            // send a typed request to host and wait for response
            request: async (action, payload) => {
              return await sendRequest(action, payload);
            },
          };
          try {
            await plugin.onLoad(pluginContext);
            initialized = true;
            process.send({ type: 'ready' });
          } catch (err) {
            process.send({ type: 'error', error: String(err) });
          }
        }
        break;
      case 'shutdown':
        try {
          if (plugin && typeof plugin.onUnload === 'function') {
            await plugin.onUnload();
          }
        } catch (e) {}
        process.exit(0);
        break;
      case 'config:update':
        config = msg.config || {};
        if (plugin && typeof plugin.onConfigUpdate === 'function') {
          try {
            await plugin.onConfigUpdate(config);
            process.send({ type: 'config:acked' });
          } catch (err) {
            process.send({ type: 'error', error: String(err) });
          }
        }
        break;
      case 'event':
        // Host-sent events (e.g., mqtt messages). If plugin exposes onEvent, call it.
        try {
          if (plugin && typeof plugin.onEvent === 'function') {
            await plugin.onEvent(msg.event, msg.payload);
          }
        } catch (e) {
          process.send({ type: 'error', error: String(e) });
        }
        break;
      default:
        // ignore unknown messages
        break;
    }
  } catch (err) {
    process.send({ type: 'error', error: String(err) });
  }
});

process.on('message', handleHostResponse);

// Load plugin entry passed as argv[2]
(async () => {
  try {
    const entry = process.argv[2];
    if (!entry) {
      process.send({ type: 'error', error: 'no_entry_passed' });
      process.exit(1);
      return;
    }

    const resolved = path.isAbsolute(entry) ? entry : path.join(process.cwd(), entry);
    if (!fs.existsSync(resolved)) {
      process.send({ type: 'error', error: `entry_not_found: ${resolved}` });
      process.exit(1);
      return;
    }

    // Load the plugin module (expect CommonJS shape: module.exports = { onLoad, onUnload, onConfigUpdate })
    plugin = require(resolved);

    // notify host we loaded module; host will send 'init' to start
    process.send({ type: 'loaded' });
  } catch (err) {
    const errorMsg = err instanceof Error ? `${err.message}\n${err.stack}` : String(err);
    console.error('[plugin-sandbox] Fatal error during plugin load:', errorMsg);
    try {
      process.send({ type: 'error', error: errorMsg });
    } catch (e) {
      console.error('[plugin-sandbox] Could not send error to host:', e);
    }
    process.exit(1);
  }
})();

// Global error handlers for uncaught exceptions and rejections
process.on('uncaughtException', (err) => {
  const errorMsg = err instanceof Error ? `${err.message}\n${err.stack}` : String(err);
  console.error('[plugin-sandbox] Uncaught exception:', errorMsg);
  try {
    process.send({ type: 'error', error: `uncaughtException: ${errorMsg}` });
  } catch (e) {
    console.error('[plugin-sandbox] Could not send uncaughtException to host:', e);
  }
  process.exit(1);
});

process.on('unhandledRejection', (reason, _promise) => {
  const errorMsg = reason instanceof Error ? `${reason.message}\n${reason.stack}` : String(reason);
  console.error('[plugin-sandbox] Unhandled rejection:', errorMsg);
  try {
    process.send({ type: 'error', error: `unhandledRejection: ${errorMsg}` });
  } catch (e) {
    console.error('[plugin-sandbox] Could not send unhandledRejection to host:', e);
  }
  process.exit(1);
});
