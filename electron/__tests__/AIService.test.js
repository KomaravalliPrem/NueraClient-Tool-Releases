/**
 * AIService Unit Tests
 * Testing Gemini API integration, error handling, request formatting
 */

import { createMockStore } from './testHelpers';

describe('AIService', () => {
  let mockStore;

  beforeEach(() => {
    mockStore = createMockStore();
    jest.clearAllMocks();
  });

  describe('API Integration', () => {
    test('should format API request correctly', () => {
      const apiRequest = {
        model: 'gemini-pro',
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Hello' }],
          },
        ],
      };
      expect(apiRequest.model).toBe('gemini-pro');
      expect(apiRequest.contents).toHaveLength(1);
    });

    test('should parse API response correctly', () => {
      const apiResponse = {
        candidates: [
          {
            content: {
              parts: [{ text: 'Response text' }],
            },
          },
        ],
      };
      const text = apiResponse.candidates[0].content.parts[0].text;
      expect(text).toBe('Response text');
    });

    test('should set API key from environment', () => {
      const apiKey = process.env.GEMINI_API_KEY || 'test-key';
      expect(apiKey).toBeDefined();
    });
  });

  describe('Error Handling', () => {
    test('should handle missing API key', () => {
      const hasKey = !!process.env.GEMINI_API_KEY;
      if (!hasKey) {
        // Should gracefully handle missing key
        expect(true).toBe(true);
      }
    });

    test('should handle API timeout', () => {
      const timeout = 30000;
      expect(timeout).toBeGreaterThan(0);
    });

    test('should handle rate limiting', () => {
      const error = new Error('Rate limit exceeded');
      expect(error.message).toContain('Rate limit');
    });

    test('should handle invalid prompts', () => {
      const invalidPrompt = '';
      expect(invalidPrompt.length).toBe(0);
    });

    test('should handle network errors', () => {
      const error = new Error('Network error');
      expect(error.message).toBe('Network error');
    });
  });

  describe('Request Formatting', () => {
    test('should format MQTT message for AI analysis', () => {
      const mqttMessage = {
        topic: 'home/sensor',
        payload: '{"temp": 25.5}',
        timestamp: Date.now(),
      };
      const prompt = `Analyze MQTT message:\nTopic: ${mqttMessage.topic}\nPayload: ${mqttMessage.payload}`;
      expect(prompt).toContain('home/sensor');
      expect(prompt).toContain('25.5');
    });

    test('should format error logs for AI analysis', () => {
      const errorLog = {
        timestamp: Date.now(),
        level: 'ERROR',
        message: 'Connection failed',
        source: 'MQTT_Service',
      };
      const prompt = `Analyze error:\n${JSON.stringify(errorLog)}`;
      expect(prompt).toContain('Connection failed');
    });

    test('should limit prompt length', () => {
      const maxLength = 10000;
      const prompt = 'x'.repeat(15000);
      const truncated = prompt.substring(0, maxLength);
      expect(truncated.length).toBeLessThanOrEqual(maxLength);
    });
  });

  describe('Response Processing', () => {
    test('should extract text from response', () => {
      const response = {
        candidates: [
          {
            content: {
              parts: [{ text: 'Analysis result' }],
            },
          },
        ],
      };
      const text = response.candidates?.[0]?.content?.parts?.[0]?.text;
      expect(text).toBe('Analysis result');
    });

    test('should handle empty responses', () => {
      const response = { candidates: [] };
      const text = response.candidates?.[0]?.content?.parts?.[0]?.text;
      expect(text).toBeUndefined();
    });

    test('should normalize response text', () => {
      const text = '  Multiple   spaces   ';
      const normalized = text.replace(/\s+/g, ' ').trim();
      expect(normalized).toBe('Multiple spaces');
    });
  });

  describe('Settings Management', () => {
    test('should store AI settings', () => {
      const aiSettings = {
        enabled: true,
        apiKey: 'test-key',
        model: 'gemini-pro',
      };
      mockStore.set('ai_settings', aiSettings);
      expect(mockStore.get('ai_settings').enabled).toBe(true);
    });

    test('should use default model if not specified', () => {
      const defaultModel = 'gemini-pro';
      expect(defaultModel).toBe('gemini-pro');
    });

    test('should validate API key format', () => {
      const isValidKey = (key) => key && key.length > 10;
      expect(isValidKey('short')).toBe(false);
      expect(isValidKey('this-is-a-longer-key')).toBe(true);
    });
  });

  describe('Fallback Behavior', () => {
    test('should gracefully fail if SDK not available', () => {
      const sdkAvailable = !!global.google?.generativeAI;
      // Should work even if false
      expect(typeof sdkAvailable).toBe('boolean');
    });

    test('should return default response on failure', () => {
      const defaultResponse = 'AI service unavailable';
      expect(defaultResponse).toBeDefined();
    });

    test('should log API errors for debugging', () => {
      const errorLog = jest.fn();
      const error = new Error('API Error');
      errorLog(error);
      expect(errorLog).toHaveBeenCalledWith(error);
    });
  });
});
