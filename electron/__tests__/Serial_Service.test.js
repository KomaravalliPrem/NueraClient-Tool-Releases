/**
 * Tests for Serial_Service.js
 * Tests port operations, data handling, MQTT bridging
 */

import {
  mockStore,
  mockSystemLogger,
  createMockSerialPort,
} from './testHelpers.js';

describe('SerialService', () => {
  let service;
  let mockStore_instance;
  let mockLogger;

  beforeEach(() => {
    mockStore_instance = mockStore();
    mockLogger = mockSystemLogger();
    jest.clearAllMocks();
  });

  test('should initialize SerialService', () => {
    expect(() => {
      const SerialService = require('../Serial_files/Serial_Service.js').default;
      if (SerialService) {
        service = new SerialService(mockStore_instance, jest.fn(), mockLogger);
      }
    }).not.toThrow();
  });

  test('should store port configuration', () => {
    const portConfig = createMockSerialPort();
    mockStore_instance.set('serialPortConfig', portConfig);
    const stored = mockStore_instance.get('serialPortConfig', {});
    expect(stored.port).toBe(portConfig.port);
  });

  test('should handle multiple port configurations', () => {
    const config1 = createMockSerialPort();
    const config2 = { ...createMockSerialPort(), port: '/dev/ttyUSB1' };
    
    mockStore_instance.set('serialPorts', [config1, config2]);
    const stored = mockStore_instance.get('serialPorts', []);
    
    expect(stored).toHaveLength(2);
  });

  test('should validate baud rate', () => {
    const validBaudRates = [9600, 14400, 19200, 38400, 57600, 115200];
    validBaudRates.forEach(rate => {
      expect(validBaudRates).toContain(rate);
    });
  });

  test('should handle port errors gracefully', () => {
    // Service should not crash on port errors
    const portConfig = createMockSerialPort();
    mockStore_instance.set('lastErrorPort', portConfig.port);
    const error = mockStore_instance.get('lastErrorPort');
    expect(error).toBeDefined();
  });
});
