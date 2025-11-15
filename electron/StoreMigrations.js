/**
 * Data Migration System for electron-store
 * Handles schema versioning and data transformations between versions
 */

const CURRENT_VERSION = '1.0.3';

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
];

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
    logger('[Migrations] CRITICAL ERROR:', err);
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
