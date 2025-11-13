module.exports = {
  onLoad: async (context) => {
    // context.request(action, payload) -> host will respond
    await context.request('log', `Test plugin loaded with config: ${JSON.stringify(context.config)}`);
    await context.request('toast', { message: 'Test plugin loaded (sandbox)' });
    const prev = await context.request('store.get', { key: 'test.plugin.counter' });
    let counter = 0;
    if (prev && prev.result !== undefined) {
      counter = prev.result || 0;
    }
    counter = counter + 1;
    await context.request('store.set', { key: 'test.plugin.counter', value: counter });
    await context.request('log', `Test plugin counter updated to ${counter}`);
  },
  onUnload: async () => {
    // cleanup if necessary
  },
  onConfigUpdate: async (newConfig) => {
    // handle config updates
  }
};
