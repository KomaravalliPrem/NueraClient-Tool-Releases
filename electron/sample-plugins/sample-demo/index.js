// Sample Demo Plugin (CommonJS)
// Demonstrates: onLoad, onUnload, config, store usage, mqtt publish/subscribe, toasts and logs.

let heartbeatTimer = null;
let currentConfig = {};
let subscribedTopic = null;

module.exports = {
  onLoad: async (context) => {
    // Save config snapshot
    currentConfig = context.config || {};
    const profileName = currentConfig.profileName || 'LocalBroker';
    const topic = currentConfig.topic || 'demo/topic';
    const intervalSec = Number(currentConfig.heartbeatInterval || 15);

    // Log and toast
    await context.request('log', 'Sample Demo Plugin loaded');
    await context.request('toast', { message: `Sample Demo Plugin loaded (profile: ${profileName}, topic: ${topic})` });

    // Save a value to host store to demonstrate store usage
    try {
      await context.request('store.set', { key: `plugins.${module.exports.id}.lastLoaded`, value: Date.now() });
    } catch (e) {
      // ignore
    }

    // Subscribe to the configured topic on the configured profile
    try {
      const subRes = await context.request('mqtt.subscribe', { profileName, topic });
      if (subRes && subRes.ok) {
        subscribedTopic = topic;
        await context.request('log', `Sample Demo subscribed to ${topic} on profile ${profileName}`);
      } else {
        await context.request('log', `Sample Demo failed to subscribe to ${topic} on ${profileName}: ${subRes && subRes.error}`);
      }
    } catch (e) {
      await context.request('log', `Sample Demo subscribe error: ${String(e)}`);
    }

    // Start heartbeat publisher
    heartbeatTimer = setInterval(async () => {
      try {
        const payload = JSON.stringify({ plugin: 'sample.demo', ts: Date.now() });
        await context.request('mqtt.publish', { profileName, topic, message: payload, options: {} });
        await context.request('log', `Sample Demo published heartbeat to ${topic} on ${profileName}`);
      } catch (e) {
        try { await context.request('log', `Sample Demo publish error: ${String(e)}`); } catch (e2) {}
      }
    }, Math.max(1, intervalSec) * 1000);
    
    // Keep the context handy for onUnload/onConfigUpdate convenience
    module.exports._context = context;
  },

  onUnload: async () => {
    // Cleanup heartbeat
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    // Unsubscribe (ask host)
    try {
      if (subscribedTopic) {
        const profileName = currentConfig.profileName || 'LocalBroker';
        await module.exports._context.request('mqtt.unsubscribe', { profileName, topic: subscribedTopic });
      }
    } catch (e) {
      // swallow
    }
  },

  onConfigUpdate: async (newConfig) => {
    // Apply new config by restarting heartbeat with new interval/profile/topic
    try {
      const oldProfile = currentConfig.profileName || 'LocalBroker';
      currentConfig = newConfig || {};
      const newProfile = currentConfig.profileName || 'LocalBroker';
      const newTopic = currentConfig.topic || 'demo/topic';
      
      // If topic or profile changed, unsubscribe old then subscribe new
      if (newTopic !== subscribedTopic || newProfile !== oldProfile) {
        if (subscribedTopic) {
          try { await module.exports._context.request('mqtt.unsubscribe', { profileName: oldProfile, topic: subscribedTopic }); } catch (e) {}
        }
        try {
          const subRes = await module.exports._context.request('mqtt.subscribe', { profileName: newProfile, topic: newTopic });
          if (subRes && subRes.ok) subscribedTopic = newTopic;
        } catch (e) {}
      }
      
      // Restart heartbeat with new interval
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      const intervalSec = Number(currentConfig.heartbeatInterval || 15);
      heartbeatTimer = setInterval(async () => {
        try {
          const payload = JSON.stringify({ plugin: 'sample.demo', ts: Date.now() });
          await module.exports._context.request('mqtt.publish', { profileName: currentConfig.profileName || newProfile, topic: subscribedTopic || newTopic, message: payload, options: {} });
        } catch (e) {}
      }, Math.max(1, intervalSec) * 1000);
    } catch (e) {
      try { await module.exports._context.request('log', `Sample Demo onConfigUpdate error: ${String(e)}`); } catch (e2) {}
    }
  },

  // Optional: handle events forwarded from host (e.g., mqtt messages)
  onEvent: async (eventName, payload) => {
    try {
      if (eventName === 'mqtt:message') {
        // payload: { topic, payload }
        await module.exports._context.request('log', `Sample Demo received MQTT: ${String(payload.topic)} -> ${String(payload.payload)}`);
        // show a toast for demonstration (throttled by host settings)
        await module.exports._context.request('toast', { message: `Received on ${payload.topic}: ${String(payload.payload)}` });
      }
    } catch (e) {
      try { await module.exports._context.request('log', `Sample Demo onEvent error: ${String(e)}`); } catch (e2) {}
    }
  }
};

// The plugin-sandbox provides a `pluginContext` with request(), config, permissions
// but to allow onConfigUpdate and onUnload to call request we keep a reference here
// The sandbox will assign the pluginContext to module.exports._context after loading.
