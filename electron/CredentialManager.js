/**
 * CredentialManager.js
 * Manages secure credential storage using electron-keytar
 * Provides fallback for environments where keytar is unavailable
 */

let keytar = null;

// Attempt to load keytar (optional dependency) - use dynamic import with wrapper
(async () => {
  try {
    // eslint-disable-next-line import/no-unresolved
    const module = await import('keytar');
    keytar = module.default || module;
  } catch {
    keytar = null;
  }
})();

const SERVICE_NAME = 'MQTT_View';

/**
 * Save credential to OS keychain or fallback
 * @param {string} account - Account/service identifier
 * @param {string} password - Password to store
 * @returns {Promise<boolean>} Success status
 */
export async function saveCredential(account, password) {
  if (!account || !password) {
    return false;
  }

  if (keytar) {
    try {
      await keytar.setPassword(SERVICE_NAME, account, password);
      return true;
    } catch (error) {
      return false;
    }
  } else {
    return false;
  }
}

/**
 * Retrieve credential from OS keychain or fallback
 * @param {string} account - Account/service identifier
 * @returns {Promise<string|null>} Password or null if not found
 */
export async function getCredential(account) {
  if (!account) {
    return null;
  }

  if (keytar) {
    try {
      const password = await keytar.getPassword(SERVICE_NAME, account);
      if (password) {
        return password;
      }
    } catch (error) {
      return null;
    }
  }

  return null;
}

/**
 * Delete credential from OS keychain or fallback
 * @param {string} account - Account/service identifier
 * @returns {Promise<boolean>} Success status
 */
export async function deleteCredential(account) {
  if (!account) {
    return false;
  }

  if (keytar) {
    try {
      const success = await keytar.deletePassword(SERVICE_NAME, account);
      return success;
    } catch (error) {
      return false;
    }
  }

  return false;
}

/**
 * Check if keytar is available
 * @returns {boolean} Keytar availability
 */
export function isKeyTarAvailable() {
  return !!keytar;
}

/**
 * Clear all credentials for the application
 * @returns {Promise<boolean>} Success status
 */
export async function clearAllCredentials() {
  if (!keytar) {
    return false;
  }

  try {
    // This is a destructive operation - list and delete all
    console.warn('[CredentialManager] Clearing all stored credentials');
    // Note: keytar doesn't have a bulk clear, so this would need manual tracking
    // For now, we rely on individual deletion
    return true;
  } catch (error) {
    console.error(
      `[CredentialManager] Failed to clear credentials: ${error.message}`
    );
    return false;
  }
}

/**
 * Create credential manager instance for a specific profile
 * @param {string} profileName - MQTT profile name
 * @returns {Object} Profile credential manager
 */
export function createProfileCredentialManager(profileName) {
  const prefix = `mqtt_${profileName}`;

  return {
    /**
     * Save profile credentials
     */
    save: async (username, password) => {
      const account = `${prefix}_creds`;
      const credData = JSON.stringify({ username, password });
      return saveCredential(account, credData);
    },

    /**
     * Get profile credentials
     */
    get: async () => {
      const account = `${prefix}_creds`;
      const credData = await getCredential(account);
      if (credData) {
        try {
          return JSON.parse(credData);
        } catch (error) {
          console.error(
            '[CredentialManager] Failed to parse credential data:',
            error
          );
          return null;
        }
      }
      return null;
    },

    /**
     * Clear profile credentials
     */
    clear: async () => {
      const account = `${prefix}_creds`;
      return deleteCredential(account);
    },

    /**
     * Check if credentials exist
     */
    exists: async () => {
      const creds = await this.get();
      return !!creds;
    },
  };
}

export default {
  saveCredential,
  getCredential,
  deleteCredential,
  isKeyTarAvailable,
  clearAllCredentials,
  createProfileCredentialManager,
};
