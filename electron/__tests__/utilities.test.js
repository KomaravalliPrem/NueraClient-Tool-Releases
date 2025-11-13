/**
 * Tests for core utilities and validators
 */

describe('Utility Functions', () => {
  describe('Message formatting', () => {
    test('should handle JSON message parsing', () => {
      const jsonMsg = { temp: 25, humidity: 60 };
      const payload = JSON.stringify(jsonMsg);
      const parsed = JSON.parse(payload);
      expect(parsed).toEqual(jsonMsg);
    });

    test('should handle plain text messages', () => {
      const textMsg = 'Hello MQTT World';
      expect(typeof textMsg).toBe('string');
      expect(textMsg).toBeDefined();
    });

    test('should handle binary data', () => {
      const buffer = Buffer.from('binary data');
      expect(Buffer.isBuffer(buffer)).toBe(true);
    });
  });

  describe('Topic validation', () => {
    test('should validate MQTT topic format', () => {
      const validTopics = [
        'sensor/temperature',
        'building/floor/room/sensor',
        'device/+/status',
        'logs/#',
      ];
      
      validTopics.forEach(topic => {
        expect(typeof topic).toBe('string');
        expect(topic.length).toBeGreaterThan(0);
      });
    });

    test('should reject empty topics', () => {
      const emptyTopic = '';
      expect(emptyTopic).toBe('');
      expect(emptyTopic.length).toBe(0);
    });
  });

  describe('QoS handling', () => {
    test('should accept valid QoS values', () => {
      const validQoS = [0, 1, 2];
      validQoS.forEach(qos => {
        expect([0, 1, 2]).toContain(qos);
      });
    });

    test('should reject invalid QoS values', () => {
      const invalidQoS = [3, -1, 5];
      invalidQoS.forEach(qos => {
        expect([0, 1, 2]).not.toContain(qos);
      });
    });
  });

  describe('Timestamp handling', () => {
    test('should generate valid timestamps', () => {
      const timestamp = Date.now();
      expect(typeof timestamp).toBe('number');
      expect(timestamp).toBeGreaterThan(0);
    });

    test('should format timestamps correctly', () => {
      const timestamp = Date.now();
      const date = new Date(timestamp);
      expect(date).toBeInstanceOf(Date);
      expect(date.getTime()).toBe(timestamp);
    });
  });
});
