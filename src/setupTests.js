/* global jest, beforeAll, afterAll */
import '@testing-library/jest-dom';

// Mock window.api for Electron preload
global.window = {
  ...window,
  api: {
    mqttConnect: jest.fn(),
    mqttDisconnect: jest.fn(),
    mqttPublish: jest.fn(),
    mqttSubscribe: jest.fn(),
    mqttUnsubscribe: jest.fn(),
    onMqttConnectStatus: jest.fn(() => () => {}),
    onMqttMessage: jest.fn(() => () => {}),
    getConnections: jest.fn(() => Promise.resolve([])),
    getSettings: jest.fn(() => Promise.resolve({})),
    system: {
      addLog: jest.fn(),
    },
  },
};

// Suppress console errors in tests
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('Warning: ReactDOM.render')
    ) {
      return;
    }
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});
