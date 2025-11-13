// Simple harness to run plugin-sandbox.js and act as the host for testing plugins.
const path = require('path');
const { fork } = require('child_process');

if (process.argv.length < 3) {
  console.log('Usage: node scripts/plugin-sandbox-harness.js <path-to-plugin-entry-or-plugin-folder>');
  process.exit(1);
}

let entryArg = process.argv[2];
const stat = require('fs').statSync(entryArg);
if (stat.isDirectory()) {
  // Resolve manifest to find entry
  const manifestPath = path.join(entryArg, 'manifest.json');
  if (!require('fs').existsSync(manifestPath)) {
    console.error('Plugin folder missing manifest.json');
    process.exit(1);
  }
  const manifest = require(manifestPath);
  entryArg = path.join(entryArg, manifest.entry || 'index.js');
}

const sandbox = path.join(__dirname, '..', 'electron', 'plugin-sandbox.js');
const child = fork(sandbox, [entryArg], { cwd: path.dirname(entryArg), stdio: ['pipe','pipe','pipe','ipc'] });

child.on('message', (msg) => {
  console.log('[HOST] Received from plugin process:', msg);
  if (msg.type === 'loaded') {
    // init plugin with config and permissions
    child.send({ type: 'init', config: {}, permissions: [] });
  }

  if (msg.type === 'request') {
    const id = msg.id;
    const action = msg.action;
    const payload = msg.payload;
    switch (action) {
      case 'log':
        console.log(`[PLUGIN LOG] ${payload}`);
        child.send({ type: 'response', id, ok: true });
        break;
      case 'toast':
        console.log(`[PLUGIN TOAST] ${JSON.stringify(payload)}`);
        child.send({ type: 'response', id, ok: true });
        break;
      case 'store.get':
        // simple in-memory store
        child.send({ type: 'response', id, ok: true, result: null });
        break;
      case 'store.set':
        child.send({ type: 'response', id, ok: true });
        break;
      case 'mqtt.subscribe':
        // simulate receiving a message after subscribing
        child.send({ type: 'response', id, ok: true });
        setTimeout(() => {
          child.send({ type: 'event', event: 'mqtt:message', payload: { topic: payload.topic, payload: 'hello from harness' } });
        }, 1000);
        break;
      default:
        child.send({ type: 'response', id, ok: false, error: 'unknown_action' });
    }
  }
});

child.on('exit', (code) => {
  console.log('Plugin process exited', code);
  process.exit(0);
});
