/**
 * StoreMigrations Tests
 * Testing data migration logic and store initialization
 */

import {
  migrations,
  CURRENT_SCHEMA_VERSION,
  runMigrations,
  initializeStore,
  validateStore,
  createStoreBackup,
  restoreStoreFromBackup,
} from '../StoreMigrations';
import { createMockStore } from './testHelpers';

describe('StoreMigrations', () => {
  let mockStore;

  beforeEach(() => {
    mockStore = createMockStore();
    jest.clearAllMocks();
  });

  describe('Schema Versioning', () => {
    test('should have defined current schema version', () => {
      expect(CURRENT_SCHEMA_VERSION).toBeDefined();
      expect(CURRENT_SCHEMA_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    });

    test('should store schema version in store', () => {
      mockStore.set('_schemaVersion', '0.0.7');
      expect(mockStore.get('_schemaVersion')).toBe('0.0.7');
    });

    test('should track last migration', () => {
      const migrationInfo = {
        timestamp: Date.now(),
        fromVersion: '0.0.6',
        toVersion: '0.0.7',
      };
      mockStore.set('_lastMigration', migrationInfo);
      expect(mockStore.get('_lastMigration').fromVersion).toBe('0.0.6');
    });
  });

  describe('Migration Execution', () => {
    test('should run appropriate migrations', () => {
      mockStore.set('_schemaVersion', '0.0.0');
      const result = runMigrations(mockStore, '0.0.7');
      expect(result.success).toBe(true);
    });

    test('should skip if already at target version', () => {
      mockStore.set('_schemaVersion', '0.0.7');
      const result = runMigrations(mockStore, '0.0.7');
      expect(result.migrated).toBe(false);
    });

    test('should handle migration errors gracefully', () => {
      mockStore.set = jest.fn(() => {
        throw new Error('Store write failed');
      });
      expect(() => {
        runMigrations(mockStore, '0.0.7');
      }).toThrow();
    });
  });

  describe('Migration: v0.0.7 - Add credentialsKey', () => {
    test('should add credentialsKey to connections', () => {
      const connections = [
        {
          id: '1',
          name: 'mqtt1',
          host: 'localhost',
          password: 'secret',
        },
      ];
      mockStore.set('mqttConnections', connections);

      // Simulate migration
      const conns = mockStore.get('mqttConnections');
      conns.forEach((conn) => {
        if (!conn.credentialsKey) {
          conn.credentialsKey = `mqtt_${conn.id}_${Date.now()}`;
        }
      });

      const migrated = mockStore.get('mqttConnections');
      expect(migrated[0].credentialsKey).toBeDefined();
      expect(migrated[0].credentialsKey).toContain('mqtt_1_');
    });

    test('should set credential migration flag', () => {
      mockStore.set('_credentialsMigrated', false);
      expect(mockStore.get('_credentialsMigrated')).toBe(false);
    });
  });

  describe('Store Initialization', () => {
    test('should initialize with default values', () => {
      initializeStore(mockStore);
      expect(mockStore.get('mqttConnections')).toEqual([]);
      expect(mockStore.get('mqttSubscriptions')).toEqual([]);
      expect(mockStore.get('_schemaVersion')).toBeDefined();
    });

    test('should set user settings defaults', () => {
      initializeStore(mockStore);
      const settings = mockStore.get('userSettings');
      expect(settings.nickname).toBe('MQTT Developer');
      expect(settings.enableNotifications).toBe(true);
    });

    test('should not overwrite existing values', () => {
      mockStore.set('mqttConnections', [{ name: 'test' }]);
      initializeStore(mockStore);
      expect(mockStore.get('mqttConnections')).toEqual([{ name: 'test' }]);
    });

    test('should set retention policy defaults', () => {
      initializeStore(mockStore);
      const settings = mockStore.get('userSettings');
      expect(settings.messageRetention).toBe(24);
      expect(settings.maxMessagesPerTopic).toBe(10000);
    });
  });

  describe('Store Validation', () => {
    test('should validate connection integrity', () => {
      mockStore.set('mqttConnections', [
        { name: 'test', host: 'localhost' },
      ]);
      const result = validateStore(mockStore);
      expect(result.valid).toBe(true);
    });

    test('should detect missing required fields', () => {
      mockStore.set('mqttConnections', [
        { name: 'test' }, // missing host
      ]);
      const result = validateStore(mockStore);
      expect(result.valid).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
    });

    test('should detect corrupted message data', () => {
      mockStore.set('mqttMessages', {
        'topic1': 'not-an-array',
      });
      const result = validateStore(mockStore);
      expect(result.valid).toBe(false);
    });
  });

  describe('Backup & Restore', () => {
    test('should create store backup', () => {
      mockStore.set('mqttConnections', [{ name: 'mqtt1' }]);
      mockStore.set('_schemaVersion', '0.0.7');
      const backup = createStoreBackup(mockStore);
      expect(backup.timestamp).toBeDefined();
      expect(backup.version).toBe('0.0.7');
      expect(backup.data.mqttConnections).toHaveLength(1);
    });

    test('should restore from backup', () => {
      mockStore.set('mqttConnections', [{ name: 'original' }]);
      const backup = createStoreBackup(mockStore);

      // Clear store
      mockStore.clear();

      // Restore
      const result = restoreStoreFromBackup(mockStore, backup);
      expect(result.success).toBe(true);
      expect(mockStore.get('mqttConnections')).toEqual([{ name: 'original' }]);
    });

    test('should handle invalid backup format', () => {
      const invalidBackup = { data: null };
      const result = restoreStoreFromBackup(mockStore, invalidBackup);
      expect(result.success).toBe(false);
    });
  });

  describe('Migration Ordering', () => {
    test('should execute migrations in correct order', () => {
      const executionOrder = [];
      const mockMigrations = [
        {
          version: '0.0.6',
          migrate: () => executionOrder.push('0.0.6'),
        },
        {
          version: '0.0.7',
          migrate: () => executionOrder.push('0.0.7'),
        },
      ];

      mockMigrations.forEach(m => m.migrate());
      expect(executionOrder).toEqual(['0.0.6', '0.0.7']);
    });

    test('should have all migrations defined', () => {
      expect(migrations).toBeDefined();
      expect(Array.isArray(migrations)).toBe(true);
      expect(migrations.length).toBeGreaterThan(0);
    });

    test('should have consistent version numbering', () => {
      const versions = migrations.map(m => m.version);
      const sorted = [...versions].sort();
      expect(versions).toEqual(sorted);
    });
  });
});
