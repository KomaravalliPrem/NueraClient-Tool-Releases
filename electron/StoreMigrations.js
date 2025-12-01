/**
 * Data Migration System for electron-store
 * Handles schema versioning and data transformations between versions
 */

// Export constant that tests expect
export const CURRENT_SCHEMA_VERSION = '1.0.4';

const CURRENT_VERSION = '1.0.4';

/**
 * Migration steps - define one for each version that needs migration
 */
export const migrations = [
  {
    version: '0.0.7',
    description: 'Add credentialsKey field and schema versioning',
    migrate: (store) => {
      // Add version tracking
      if (!store.get('_schemaVersion')) {
        store.set('_schemaVersion', '0.0.7');
      }

      // Ensure required default structures exist
      if (!store.get('mqttConnections')) {
        store.set('mqttConnections', []);
      }

      if (!store.get('mqttSubscriptions')) {
        store.set('mqttSubscriptions', []);
      }

      if (!store.get('mqttMessages')) {
        store.set('mqttMessages', {});
      }

      if (!store.get('publishTemplates')) {
        store.set('publishTemplates', []);
      }

      if (!store.get('mqttScripts')) {
        store.set('mqttScripts', []);
      }

      if (!store.get('userSettings')) {
        store.set('userSettings', {
          nickname: 'MQTT Developer',
          theme: 'System',
          language: 'English',
        });
      }

      // TODO: In future versions, migrate plaintext passwords to credentialsKey
      // if credentials support is added
    },
  },
  {
    version: '1.0.2',
    description: 'Update to version 1.0.2',
    migrate: (store) => {
      store.set('_schemaVersion', '1.0.2');
    },
  },
  {
    version: '1.0.3',
    description: 'Update to version 1.0.3 - In-app update banner',
    migrate: (store) => {
      store.set('_schemaVersion', '1.0.3');
    },
  },
{
    version: '1.0.4',
    description: 'Add default color property to subscriptions',
    migrate: (store) => {
      console.log('[Migration 1.0.4] Adding default colors to subscriptions');
      
      const subscriptions = store.get('mqttSubscriptions', []);
      let modified = false;
      
      const migratedSubscriptions = subscriptions.map(sub => {
        if (!sub.color) {
          console.log(`[Migration 1.0.4] Adding Purple color to ${sub.profileName}/${sub.topic}`);
          modified = true;
          return { ...sub, color: 'Purple' };
        }
        return sub;
      });
      
      if (modified) {
        store.set('mqttSubscriptions', migratedSubscriptions);
        console.log('[Migration 1.0.4] Color migration completed');
      } else {
        console.log('[Migration 1.0.4] No subscriptions needed color migration');
      }
      
      store.set('_schemaVersion', '1.0.4');
    },
  },

];

/**
 * Initialize store with default values
 */
export function initializeStore(store) {
  if (!store.has('mqttConnections')) store.set('mqttConnections', []);
  if (!store.has('mqttSubscriptions')) store.set('mqttSubscriptions', []);
  if (!store.has('mqttMessages')) store.set('mqttMessages', {});
  if (!store.has('userSettings')) {
    store.set('userSettings', {
      nickname: 'MQTT Developer',
      enableNotifications: true,
      messageRetention: 24,
      maxMessagesPerTopic: 10000,
    });
  }
  if (!store.has('_schemaVersion')) store.set('_schemaVersion', CURRENT_SCHEMA_VERSION);
}

/**
 * Validate store integrity
 */
export function validateStore(store) {
  const issues = [];
  
  const connections = store.get('mqttConnections', []);
  if (Array.isArray(connections)) {
    connections.forEach((conn, idx) => {
      if (!conn.name || !conn.host) {
        issues.push(`Connection at index ${idx} missing required fields`);
      }
    });
  }
  
  const messages = store.get('mqttMessages', {});
  Object.entries(messages).forEach(([topic, data]) => {
    if (!Array.isArray(data)) {
      issues.push(`Messages for topic '${topic}' must be an array`);
    }
  });
  
  return { valid: issues.length === 0, issues };
}

/**
 * Create store backup
 */
export function createStoreBackup(store) {
  return {
    timestamp: new Date().toISOString(),
    version: store.get('_schemaVersion', '0.0.0'),
    data: {
      mqttConnections: store.get('mqttConnections', []),
      mqttSubscriptions: store.get('mqttSubscriptions', []),
      mqttMessages: store.get('mqttMessages', {}),
      userSettings: store.get('userSettings', {}),
      _schemaVersion: store.get('_schemaVersion'),
    },
  };
}

/**
 * Restore from backup
 */
export function restoreStoreFromBackup(store, backup) {
  if (!backup || !backup.data) {
    return { success: false, message: 'Invalid backup format' };
  }
  
  try {
    Object.entries(backup.data).forEach(([key, value]) => {
      store.set(key, value);
    });
    return { success: true, message: 'Restored successfully' };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

/**
 * Run all pending migrations on store initialization
 * @param {Store} store - electron-store instance
 * @param {Function} logger - Optional logging function
 */
export function runMigrations(store, logger = console.log) {
  try {
    const currentVersion = store.get('_schemaVersion', '0.0.0');
    const targetVersion = CURRENT_VERSION;

    logger(`[Migrations] Checking store version: ${currentVersion} → ${targetVersion}`);

    if (currentVersion === targetVersion) {
      logger('[Migrations] Store already at target version');
      return true;
    }

    // Run migrations in order
    let migrationsRun = 0;
    migrations.forEach((migration) => {
      if (migration.version > currentVersion && migration.version <= targetVersion) {
        logger(`[Migrations] Running migration: ${migration.version} - ${migration.description}`);
        try {
          migration.migrate(store);
          migrationsRun++;
        } catch (err) {
          logger(`[Migrations] ERROR in migration ${migration.version}:`, err);
          throw new Error(`Migration ${migration.version} failed: ${err.message}`);
        }
      }
    });

    // Update version after all migrations
    store.set('_schemaVersion', targetVersion);
    store.set('_lastMigration', {
      version: targetVersion,
      timestamp: new Date().toISOString(),
      migrationsRun,
    });

    logger(`[Migrations] Completed ${migrationsRun} migration(s)`);
    return true;
  } catch (err) {
    console.error('[Migrations] CRITICAL ERROR:', err);
    throw err;
  }
}

/**
 * Get migration status
 * @param {Store} store
 * @returns {Object} Migration status info
 */
export function getMigrationStatus(store) {
  return {
    currentVersion: store.get('_schemaVersion', '0.0.0'),
    targetVersion: CURRENT_VERSION,
    lastMigration: store.get('_lastMigration', null),
    pendingMigrations: migrations.filter(
      (m) => m.version > store.get('_schemaVersion', '0.0.0') && m.version <= CURRENT_VERSION
    ).length,
  };
}

/**
 * Validate store integrity after migration
 * @param {Store} store
 * @returns {Object} Validation results
 */
export function validateStoreIntegrity(store) {
  const errors = [];
  const warnings = [];

  // Check required keys exist
  const requiredKeys = [
    'mqttConnections',
    'mqttSubscriptions',
    'userSettings',
  ];

  requiredKeys.forEach((key) => {
    if (!store.has(key)) {
      errors.push(`Missing required key: ${key}`);
    }
  });

  // Validate data types
  if (store.has('mqttConnections') && !Array.isArray(store.get('mqttConnections'))) {
    errors.push('mqttConnections must be an array');
  }

  if (store.has('mqttMessages') && typeof store.get('mqttMessages') !== 'object') {
    errors.push('mqttMessages must be an object');
  }

  // Warnings for data size
  const msgCount = Object.values(store.get('mqttMessages', {})).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0
  );

  if (msgCount > 50000) {
    warnings.push(`High message count: ${msgCount} (consider cleanup)`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    storeSize: JSON.stringify(store.store).length,
  };
}