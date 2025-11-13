module.exports = {
  onLoad: async (context) => {
    // Subscribe to a topic (example)
    const topic = 'test/plugin/#';
    const resp = await context.request('mqtt.subscribe', { topic });
    // resp is { ok: true } or error
  },
  onUnload: async () => {},
  onEvent: async (event, payload, context) => {
    if (event === 'mqtt:message') {
      // payload: { topic, payload }
      await context.request('log', `Sample MQTT Plugin received on ${payload.topic}: ${JSON.stringify(payload.payload)}`);
    }
  }
};

