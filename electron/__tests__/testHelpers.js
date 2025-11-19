/**
 * Test helpers and mocks for Electron services
 */

export function mockWebContents() {
  return {
    send: jest.fn(),
    on: jest.fn(),
    once: jest.fn(),
    removeListener: jest.fn(),
    isDestroyed: jest.fn(() => false),
  };
}

export function mockStore() {
  const data = {};
  return {
    get: jest.fn((key, def) => data[key] ?? def),
    set: jest.fn((key, val) => {
      data[key] = val;
    }),
    delete: jest.fn((key) => {
      delete data[key];
    }),
    clear: jest.fn(() => {
      Object.keys(data).forEach(key => delete data[key]);
    }),
    path: '/mock/store/path',
  };
}

// Alias for backward compatibility
export const createMockStore = mockStore;

export function mockSystemLogger() {
  return jest.fn((level, message, detail) => {
    console.log(`[${level.toUpperCase()}] ${message}`, detail);
  });
}

export function mockMqttClient() {
  return {
    on: jest.fn(),
    once: jest.fn(),
    off: jest.fn(),
    connect: jest.fn((options, callback) => {
      if (callback) callback(null);
    }),
    disconnect: jest.fn((callback) => {
      if (callback) callback();
    }),
    publish: jest.fn((topic, message, options, callback) => {
      if (callback) callback();
    }),
    subscribe: jest.fn((topic, options, callback) => {
      if (callback) callback();
    }),
    unsubscribe: jest.fn((topic, callback) => {
      if (callback) callback();
    }),
    end: jest.fn(),
  };
}

export function createMockMqttMessage() {
  return {
    topic: 'test/topic',
    payload: Buffer.from('test message'),
    qos: 0,
    retain: false,
    timestamp: Date.now(),
  };
}

export function createMockConnection() {
  return {
    id: 'test-conn-123',
    name: 'Test Connection',
    host: 'test.mosquitto.org',
    port: 1883,
    protocol: 'mqtt',
    username: 'testuser',
    password: 'testpass',
    clientId: 'test-client-123',
    keepalive: 60,
    clean: true,
  };
}

export function createMockSerialPort() {
  return {
    port: '/dev/ttyUSB0',
    baudRate: 115200,
    dataBits: 8,
    stopBits: 1,
    parity: 'none',
    autoOpen: true,
  };
}

export async function waitFor(condition, timeout = 1000) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeout) {
    if (condition()) {
      return true;
    }
    await new Promise(r => setTimeout(r, 10));
  }
  return false;
}
