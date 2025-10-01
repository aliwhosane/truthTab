import { LogLevel, LogEntry } from './types';

/**
 * Logger utility for TruthTab Chrome Extension
 * Provides structured logging with different levels and context awareness
 */
export class Logger {
  private context: string;
  private isDevelopment: boolean;

  constructor(context: string) {
    this.context = context;
    this.isDevelopment = process.env['NODE_ENV'] === 'development';
  }

  /**
   * Log debug information (only in development mode)
   */
  debug(message: string, data?: any): void {
    if (this.isDevelopment) {
      this.log('debug', message, data);
    }
  }

  /**
   * Log general information
   */
  info(message: string, data?: any): void {
    this.log('info', message, data);
  }

  /**
   * Log warnings
   */
  warn(message: string, data?: any): void {
    this.log('warn', message, data);
  }

  /**
   * Log errors
   */
  error(message: string, error?: Error | any): void {
    let errorData = error;

    // Format error objects for better logging
    if (error instanceof Error) {
      errorData = {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    }

    this.log('error', message, errorData);
  }

  private log(level: LogLevel, message: string, data?: any): void {
    const timestamp = Date.now();
    const logEntry: LogEntry = {
      level,
      message,
      context: this.context,
      timestamp,
      data,
    };

    // Console output with appropriate method
    const consoleMethod = this.getConsoleMethod(level);
    const formattedMessage = this.formatMessage(logEntry);

    if (data !== undefined) {
      consoleMethod(formattedMessage, data);
    } else {
      consoleMethod(formattedMessage);
    }

    // Store critical logs for debugging
    if (level === 'error' || (level === 'warn' && this.isDevelopment)) {
      this.storeLogEntry(logEntry);
    }
  }

  private getConsoleMethod(level: LogLevel): Console['log'] {
    switch (level) {
      case 'debug':
        return console.debug;
      case 'info':
        return console.info;
      case 'warn':
        return console.warn;
      case 'error':
        return console.error;
      default:
        return console.log;
    }
  }

  private formatMessage(entry: LogEntry): string {
    const timestamp = new Date(entry.timestamp).toISOString();
    const levelUpper = entry.level.toUpperCase().padEnd(5);
    return `[${timestamp}] ${levelUpper} [${entry.context}] ${entry.message}`;
  }

  private async storeLogEntry(entry: LogEntry): Promise<void> {
    try {
      // Store in extension local storage for debugging
      const storageKey = `log_${entry.timestamp}`;
      await chrome.storage.local.set({
        [storageKey]: entry,
      });

      // Keep only last 100 log entries to prevent storage bloat
      this.cleanupOldLogs();
    } catch (error) {
      // Fallback to console if storage fails
      console.error('Failed to store log entry:', error);
    }
  }

  private async cleanupOldLogs(): Promise<void> {
    try {
      const storage = await chrome.storage.local.get();
      const logKeys = Object.keys(storage).filter((key) => key.startsWith('log_'));

      if (logKeys.length > 100) {
        // Sort by timestamp and remove oldest entries
        const sortedKeys = logKeys.sort((a, b) => {
          const timestampA = parseInt(a.replace('log_', ''));
          const timestampB = parseInt(b.replace('log_', ''));
          return timestampA - timestampB;
        });

        const keysToRemove = sortedKeys.slice(0, logKeys.length - 100);
        await chrome.storage.local.remove(keysToRemove);
      }
    } catch (error) {
      console.error('Failed to cleanup old logs:', error);
    }
  }

  /**
   * Get stored log entries for debugging
   */
  static async getStoredLogs(): Promise<LogEntry[]> {
    try {
      const storage = await chrome.storage.local.get();
      const logEntries: LogEntry[] = [];

      for (const [key, value] of Object.entries(storage)) {
        if (key.startsWith('log_') && typeof value === 'object' && value !== null) {
          logEntries.push(value as LogEntry);
        }
      }

      // Sort by timestamp (newest first)
      return logEntries.sort((a, b) => b.timestamp - a.timestamp);
    } catch (error) {
      console.error('Failed to retrieve stored logs:', error);
      return [];
    }
  }

  /**
   * Clear all stored logs
   */
  static async clearStoredLogs(): Promise<void> {
    try {
      const storage = await chrome.storage.local.get();
      const logKeys = Object.keys(storage).filter((key) => key.startsWith('log_'));
      await chrome.storage.local.remove(logKeys);
    } catch (error) {
      console.error('Failed to clear stored logs:', error);
    }
  }
}