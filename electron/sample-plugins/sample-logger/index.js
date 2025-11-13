module.exports = {
  onLoad: async (context) => {
    await context.request('log', 'Sample Logger Plugin loaded');
    await context.request('toast', { message: 'Sample Logger Plugin loaded' });
  },
  onUnload: async () => {},
};
