import { createSaveUserSettingsHandler } from '../saveHandler.js';

describe('saveUserSettingsHandler', () => {
  test('normalizes language and persists to store', async () => {
    const mockStore = {
      data: {},
      set(key, value) {
        this.data[key] = value;
      },
      get(key, def) {
        return this.data[key] === undefined ? def : this.data[key];
      }
    };

    const mqttCalls = [];
    const mockMqttService = {
      setUserSettings(settings) {
        mqttCalls.push(settings);
      }
    };

    const broadcast = (settings) => {
      // simple no-op for test; could capture if needed
      mockStore.broadcast = settings;
    };

    const handler = createSaveUserSettingsHandler(mockStore, () => mockMqttService, broadcast);

    const input = { nickname: 'Tester', language: 'hi', autoResubscribe: true };
    const res = await handler(input);

    expect(res.success).toBe(true);
    expect(mockStore.data.userSettings).toBeDefined();
    expect(mockStore.data.userSettings.language).toBe('Hindi');
    expect(mqttCalls.length).toBe(1);
    expect(mqttCalls[0].language).toBe('Hindi');
    expect(mockStore.broadcast.language).toBe('Hindi');
  });

  test('handles alternative language labels', async () => {
    const cases = [
      ['EN', 'English'],
      ['english', 'English'],
      ['en', 'English'],
      ['हिन्दी', 'Hindi'],
      ['hi', 'Hindi'],
      ['中文', 'Chinese'],
      ['zh', 'Chinese'],
      ['简体中文', 'Chinese']
    ];

    for (const [inputLang, expected] of cases) {
      const mockStore = { data: {}, set(k,v){this.data[k]=v} };
      const handler = createSaveUserSettingsHandler(mockStore, () => null, () => {});
      const res = await handler({ language: inputLang });
      expect(res.success).toBe(true);
      expect(mockStore.data.userSettings.language).toBe(expected);
    }
  });

  test('returns error result for invalid input', async () => {
    const mockStore = { data: {}, set(k,v){this.data[k]=v} };
    const handler = createSaveUserSettingsHandler(mockStore, () => null, () => {});

    const res = await handler(null);
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/Invalid settings object/);
  });
});
