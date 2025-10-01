import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Logger } from './logger';

// Mock chrome storage
const mockStorage = {
  get: vi.fn(),
  set: vi.fn(),
  remove: vi.fn(),
};

global.chrome = {
  storage: {
    local: mockStorage,
  },
} as any;

describe('Logger', () => {
  let logger: Logger;

  beforeEach(() => {
    vi.clearAllMocks();
    logger = new Logger('TestContext');
  });

  it('should create logger with context', () => {
    expect(logger).toBeInstanceOf(Logger);
  });

  it('should log info messages', () => {
    const consoleSpy = vi.spyOn(console, 'info');

    logger.info('Test message');

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('[TestContext] Test message')
    );
  });

  it('should log error messages with error data', () => {
    const consoleSpy = vi.spyOn(console, 'error');
    const testError = new Error('Test error');

    logger.error('Error occurred', testError);

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('[TestContext] Error occurred'),
      expect.objectContaining({
        name: 'Error',
        message: 'Test error',
        stack: expect.any(String),
      })
    );
  });

  it('should store error logs', async () => {
    logger.error('Critical error');

    // Check that set was called with a log entry
    expect(mockStorage.set).toHaveBeenCalled();
    const callArgs = mockStorage.set.mock.calls[0][0] as Record<string, any>;
    const logKeys = Object.keys(callArgs).filter(key => key.startsWith('log_'));

    expect(logKeys).toHaveLength(1);
    const logKey = logKeys[0];
    if (logKey) {
      const logEntry = callArgs[logKey];
      expect(logEntry).toEqual(expect.objectContaining({
        level: 'error',
        message: 'Critical error',
        context: 'TestContext',
        timestamp: expect.any(Number),
        data: undefined,
      }));
    }
  });

  it('should format log messages correctly', () => {
    const consoleSpy = vi.spyOn(console, 'warn');

    logger.warn('Warning message');

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] WARN  \[TestContext\] Warning message/)
    );
  });

  describe('static methods', () => {
    it('should retrieve stored logs', async () => {
      const mockLogs = {
        log_1234567890: {
          level: 'error',
          message: 'Test error',
          context: 'Test',
          timestamp: 1234567890,
        },
        other_key: 'not a log',
      };

      mockStorage.get.mockResolvedValue(mockLogs);

      const logs = await Logger.getStoredLogs();

      expect(logs).toHaveLength(1);
      expect(logs[0]).toEqual(mockLogs.log_1234567890);
    });

    it('should clear stored logs', async () => {
      const mockStorage = {
        log_123: {},
        log_456: {},
        other_key: {},
      };

      global.chrome.storage.local.get = vi.fn().mockResolvedValue(mockStorage);

      await Logger.clearStoredLogs();

      expect(global.chrome.storage.local.remove).toHaveBeenCalledWith(['log_123', 'log_456']);
    });
  });
});