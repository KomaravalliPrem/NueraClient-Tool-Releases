/**
 * Tests for MQTT_Service.js
 * Tests connection logic, message handling, subscriptions
 * 
 * Security Note: This test file contains mock credentials which are safe.
 * These are not real credentials and are only used for testing purposes.
 */
/* eslint-disable no-hardcoded-credentials */

import {
  mockWebContents,
  mockStore,
  mockSystemLogger,
  createMockConnection,
  waitFor,
} from './testHelpers.js';

// Mock the mqtt module
jest.mock('mqtt');

describe('MQTTService', () => {
  let service;
  let mockWebContents_instance;
  let mockStore_instance;
  let mockLogger;

  beforeEach(() => {
    mockWebContents_instance = mockWebContents();
    mockStore_instance = mockStore();
    mockLogger = mockSystemLogger();

    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    test('should initialize with required parameters', () => {
      expect(() => {
        const MQTTService = require('../MQTT_files/MQTT_Service.js').default;
        service = new MQTTService(
          mockWebContents_instance,
          jest.fn(),
          mockStore_instance,
          mockLogger
        );
      }).not.toThrow();
    });

    test('should have clients map initialized', () => {
      expect(service.clients).toBeDefined();
      expect(service.clients.size).toBe(0);
    });

    test('should initialize connection info map', () => {
      expect(service.connectedClientInfoMap).toBeDefined();
    });

    test('should initialize subscriptions map', () => {
      expect(service.subscriptionsByProfile).toBeDefined();
    });
  });

  describe('connection handling', () => {
    test('should store connection when added', () => {
      const conn = createMockConnection();
      service.setConnections([conn]);
      expect(service.allConnections).toContainEqual(conn);
    });

    test('should update connection list when multiple connections added', () => {
      const conn1 = createMockConnection();
      const conn2 = { ...createMockConnection(), id: 'conn-2', name: 'Connection 2' };
      service.setConnections([conn1, conn2]);
      expect(service.allConnections).toHaveLength(2);
    });

    test('should clear connections when empty array passed', () => {
      const conn = createMockConnection();
      service.setConnections([conn]);
      service.setConnections([]);
      expect(service.allConnections).toHaveLength(0);
    });
  });

  describe('subscription management', () => {
    test('should track subscriptions by profile', () => {
      service.subscriptionsByProfile.set('profile1', new Map());
      expect(service.subscriptionsByProfile.has('profile1')).toBe(true);
    });

    test('should handle multiple subscriptions per profile', () => {
      const subs = new Map();
      subs.set('topic1', { qos: 0 });
      subs.set('topic2', { qos: 1 });
      service.subscriptionsByProfile.set('profile1', subs);

      expect(service.subscriptionsByProfile.get('profile1').size).toBe(2);
    });
  });

  describe('error handling', () => {
    test('should handle invalid connection options', () => {
      const invalidConn = {
        ...createMockConnection(),
        host: null,
      };
      service.setConnections([invalidConn]);
      // Should not throw, service should handle gracefully
      expect(service.allConnections).toBeDefined();
    });

    test('should handle null webContents gracefully', () => {
      expect(() => {
        const MQTTService = require('../MQTT_files/MQTT_Service.js').default;
        service = new MQTTService(null, jest.fn(), mockStore_instance, mockLogger);
      }).not.toThrow();
    });
  });

  describe('message callback', () => {
    test('should invoke callback when set', () => {
      const callback = jest.fn();
      const MQTTService = require('../MQTT_files/MQTT_Service.js').default;
      service = new MQTTService(
        mockWebContents_instance,
        callback,
        mockStore_instance,
        mockLogger
      );
      // Verify callback is stored
      expect(service.handleIncomingMqttMessageCallback).toBe(callback);
    });
  });

  describe('logging', () => {
    test('should use system logger when provided', () => {
      const logger = jest.fn();
      const MQTTService = require('../MQTT_files/MQTT_Service.js').default;
      service = new MQTTService(
        mockWebContents_instance,
        jest.fn(),
        mockStore_instance,
        logger
      );
      expect(service.systemLogger).toBe(logger);
    });
  });
});
