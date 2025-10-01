import { describe, it, expect } from 'vitest';
import { MessageType, LogLevel } from './types';

describe('Types', () => {
  describe('MessageType enum', () => {
    it('should have correct message type values', () => {
      expect(MessageType.PING).toBe('PING');
      expect(MessageType.FACT_CHECK_REQUEST).toBe('FACT_CHECK_REQUEST');
      expect(MessageType.ANALYZE_CONTENT).toBe('ANALYZE_CONTENT');
    });
  });

  describe('LogLevel type', () => {
    it('should accept valid log levels', () => {
      const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];

      levels.forEach(level => {
        expect(['debug', 'info', 'warn', 'error']).toContain(level);
      });
    });
  });
});