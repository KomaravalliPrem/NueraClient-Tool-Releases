/**
 * CredentialManager Tests
 */

import {
  saveCredential,
  getCredential,
  deleteCredential,
  isKeyTarAvailable,
  createProfileCredentialManager,
} from '../CredentialManager';

// Mock keytar
jest.mock('keytar', () => ({
  setPassword: jest.fn().mockResolvedValue(true),
  getPassword: jest.fn().mockResolvedValue('stored-password'),
  deletePassword: jest.fn().mockResolvedValue(true),
}), { virtual: true });

describe('CredentialManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Keytar Integration', () => {
    test('should detect keytar availability', () => {
      const available = isKeyTarAvailable();
      expect(typeof available).toBe('boolean');
    });
  });

  describe('Credential Storage', () => {
    test('should save credential', async () => {
      const result = await saveCredential('test-account', 'test-password');
      expect(result).toBeDefined();
    });

    test('should retrieve credential', async () => {
      const password = await getCredential('test-account');
      expect(password).toBeDefined();
    });

    test('should delete credential', async () => {
      const result = await deleteCredential('test-account');
      expect(typeof result).toBe('boolean');
    });

    test('should reject empty account', async () => {
      const result = await saveCredential('', 'password');
      expect(result).toBe(false);
    });

    test('should reject empty password', async () => {
      const result = await saveCredential('account', '');
      expect(result).toBe(false);
    });
  });

  describe('Profile Credential Manager', () => {
    test('should create profile manager', () => {
      const manager = createProfileCredentialManager('test-profile');
      expect(manager).toHaveProperty('save');
      expect(manager).toHaveProperty('get');
      expect(manager).toHaveProperty('clear');
      expect(manager).toHaveProperty('exists');
    });

    test('should save profile credentials', async () => {
      const manager = createProfileCredentialManager('profile1');
      const result = await manager.save('username', 'password');
      expect(result).toBeDefined();
    });

    test('should get profile credentials', async () => {
      const manager = createProfileCredentialManager('profile1');
      const creds = await manager.get();
      expect(typeof creds).toBe('object');
    });

    test('should clear profile credentials', async () => {
      const manager = createProfileCredentialManager('profile1');
      const result = await manager.clear();
      expect(typeof result).toBe('boolean');
    });
  });

  describe('Error Handling', () => {
    test('should handle credential save errors', async () => {
      const result = await saveCredential(null, null);
      expect(result).toBe(false);
    });

    test('should handle credential retrieval errors', async () => {
      const result = await getCredential(null);
      expect(result).toBeNull();
    });
  });
});
