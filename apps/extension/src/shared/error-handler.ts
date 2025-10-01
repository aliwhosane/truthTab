import { Logger } from './logger';

/**
 * Global error handler for TruthTab Chrome Extension
 * Provides centralized error handling and reporting
 */
export class ErrorHandler {
  private static instance: ErrorHandler;
  private logger: Logger;

  private constructor() {
    this.logger = new Logger('ErrorHandler');
    this.setupGlobalErrorHandlers();
  }

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  private setupGlobalErrorHandlers(): void {
    // Handle uncaught JavaScript errors
    window.addEventListener('error', (event) => {
      this.handleError(event.error || new Error(event.message), {
        source: 'window.error',
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    });

    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.handleError(
        event.reason instanceof Error ? event.reason : new Error(String(event.reason)),
        {
          source: 'unhandledrejection',
          type: 'promise',
        }
      );
    });

    this.logger.info('Global error handlers setup completed');
  }

  /**
   * Handle and log errors with context
   */
  handleError(error: Error, context?: Record<string, any>): void {
    const errorInfo = {
      name: error.name,
      message: error.message,
      stack: error.stack,
      timestamp: Date.now(),
      context: context || {},
    };

    this.logger.error('Unhandled error occurred', errorInfo);

    // Store error for reporting
    this.storeError(errorInfo);

    // In development, show more detailed error information
    if (process.env['NODE_ENV'] === 'development') {
      console.group('🚨 TruthTab Error Details');
      console.error('Error:', error);
      console.table(context);
      console.groupEnd();
    }
  }

  /**
   * Handle Chrome extension specific errors
   */
  handleExtensionError(error: Error, operation: string, details?: Record<string, any>): void {
    const context = {
      operation,
      extensionContext: true,
      ...details,
    };

    this.handleError(error, context);
  }

  /**
   * Handle API errors with retry information
   */
  handleApiError(
    error: Error,
    endpoint: string,
    retryCount: number = 0,
    maxRetries: number = 3
  ): void {
    const context = {
      type: 'api_error',
      endpoint,
      retryCount,
      maxRetries,
      shouldRetry: retryCount < maxRetries,
    };

    this.handleError(error, context);
  }

  /**
   * Handle content script errors
   */
  handleContentScriptError(error: Error, url: string, selector?: string): void {
    const context = {
      type: 'content_script_error',
      url,
      selector,
      userAgent: navigator.userAgent,
    };

    this.handleError(error, context);
  }

  private async storeError(errorInfo: any): Promise<void> {
    try {
      const storageKey = `error_${errorInfo.timestamp}`;
      await chrome.storage.local.set({
        [storageKey]: errorInfo,
      });

      // Keep only last 50 error entries
      this.cleanupOldErrors();
    } catch (error) {
      console.error('Failed to store error:', error);
    }
  }

  private async cleanupOldErrors(): Promise<void> {
    try {
      const storage = await chrome.storage.local.get();
      const errorKeys = Object.keys(storage).filter((key) => key.startsWith('error_'));

      if (errorKeys.length > 50) {
        const sortedKeys = errorKeys.sort((a, b) => {
          const timestampA = parseInt(a.replace('error_', ''));
          const timestampB = parseInt(b.replace('error_', ''));
          return timestampA - timestampB;
        });

        const keysToRemove = sortedKeys.slice(0, errorKeys.length - 50);
        await chrome.storage.local.remove(keysToRemove);
      }
    } catch (error) {
      console.error('Failed to cleanup old errors:', error);
    }
  }

  /**
   * Get stored errors for debugging
   */
  static async getStoredErrors(): Promise<any[]> {
    try {
      const storage = await chrome.storage.local.get();
      const errors: any[] = [];

      for (const [key, value] of Object.entries(storage)) {
        if (key.startsWith('error_') && typeof value === 'object' && value !== null) {
          errors.push(value);
        }
      }

      return errors.sort((a, b) => b.timestamp - a.timestamp);
    } catch (error) {
      console.error('Failed to retrieve stored errors:', error);
      return [];
    }
  }

  /**
   * Clear all stored errors
   */
  static async clearStoredErrors(): Promise<void> {
    try {
      const storage = await chrome.storage.local.get();
      const errorKeys = Object.keys(storage).filter((key) => key.startsWith('error_'));
      await chrome.storage.local.remove(errorKeys);
    } catch (error) {
      console.error('Failed to clear stored errors:', error);
    }
  }
}

/**
 * Utility function to wrap async functions with error handling
 */
export function withErrorHandling<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  context?: string
): T {
  const errorHandler = ErrorHandler.getInstance();

  return (async (...args: any[]) => {
    try {
      return await fn(...args);
    } catch (error) {
      errorHandler.handleError(
        error instanceof Error ? error : new Error(String(error)),
        {
          function: fn.name,
          context,
          arguments: args.length,
        }
      );
      throw error;
    }
  }) as T;
}

/**
 * Utility function to wrap sync functions with error handling
 */
export function withSyncErrorHandling<T extends (...args: any[]) => any>(
  fn: T,
  context?: string
): T {
  const errorHandler = ErrorHandler.getInstance();

  return ((...args: any[]) => {
    try {
      return fn(...args);
    } catch (error) {
      errorHandler.handleError(
        error instanceof Error ? error : new Error(String(error)),
        {
          function: fn.name,
          context,
          arguments: args.length,
        }
      );
      throw error;
    }
  }) as T;
}

// Initialize global error handler
ErrorHandler.getInstance();