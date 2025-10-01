/**
 * Structured logging utility for TruthTab API
 * Provides consistent logging format for debugging and monitoring
 */

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

export interface LogContext {
  requestId?: string;
  userId?: string;
  operation?: string;
  duration?: number;
  statusCode?: number;
  apiEndpoint?: string;
  errorCode?: string;
  [key: string]: any;
}

export interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
  context: LogContext;
  environment: string;
}

export class Logger {
  private component: string;
  private minLevel: LogLevel;

  constructor(component: string) {
    this.component = component;
    this.minLevel = this.getMinLogLevel();
  }

  private getMinLogLevel(): LogLevel {
    const level = process.env.LOG_LEVEL?.toUpperCase() || 'INFO';
    switch (level) {
      case 'DEBUG': return LogLevel.DEBUG;
      case 'INFO': return LogLevel.INFO;
      case 'WARN': return LogLevel.WARN;
      case 'ERROR': return LogLevel.ERROR;
      default: return LogLevel.INFO;
    }
  }

  private shouldLog(level: LogLevel): boolean {
    return level >= this.minLevel;
  }

  private createLogEntry(level: LogLevel, message: string, context: LogContext = {}): LogEntry {
    return {
      timestamp: new Date().toISOString(),
      level: LogLevel[level],
      message,
      context: {
        ...context,
        component: this.component
      },
      environment: process.env.NODE_ENV || 'development'
    };
  }

  private log(level: LogLevel, message: string, context: LogContext = {}): void {
    if (!this.shouldLog(level)) return;

    const entry = this.createLogEntry(level, message, context);

    // In development, use console for readable output
    if (process.env.NODE_ENV === 'development') {
      const levelName = LogLevel[level];
      const contextStr = Object.keys(context).length > 0 ?
        `\n  Context: ${JSON.stringify(context, null, 2)}` : '';

      console.log(`[${entry.timestamp}] ${levelName} [${this.component}]: ${message}${contextStr}`);
    } else {
      // In production, output structured JSON
      console.log(JSON.stringify(entry));
    }
  }

  debug(message: string, context?: LogContext): void {
    this.log(LogLevel.DEBUG, message, context);
  }

  info(message: string, context?: LogContext): void {
    this.log(LogLevel.INFO, message, context);
  }

  warn(message: string, context?: LogContext): void {
    this.log(LogLevel.WARN, message, context);
  }

  error(message: string, context?: LogContext): void {
    this.log(LogLevel.ERROR, message, context);
  }

  /**
   * Log API request start
   */
  requestStart(method: string, path: string, context: LogContext = {}): void {
    this.info(`Request started: ${method} ${path}`, {
      ...context,
      operation: 'request_start',
      method,
      path
    });
  }

  /**
   * Log API request completion
   */
  requestEnd(method: string, path: string, statusCode: number, duration: number, context: LogContext = {}): void {
    const level = statusCode >= 400 ? LogLevel.WARN : LogLevel.INFO;
    this.log(level, `Request completed: ${method} ${path} - ${statusCode} (${duration}ms)`, {
      ...context,
      operation: 'request_end',
      method,
      path,
      statusCode,
      duration
    });
  }

  /**
   * Log external API call
   */
  apiCall(service: string, endpoint: string, method: string, context: LogContext = {}): void {
    this.debug(`External API call: ${service} ${method} ${endpoint}`, {
      ...context,
      operation: 'api_call',
      service,
      endpoint,
      method
    });
  }

  /**
   * Log external API response
   */
  apiResponse(service: string, statusCode: number, duration: number, context: LogContext = {}): void {
    const level = statusCode >= 400 ? LogLevel.WARN : LogLevel.DEBUG;
    this.log(level, `External API response: ${service} - ${statusCode} (${duration}ms)`, {
      ...context,
      operation: 'api_response',
      service,
      statusCode,
      duration
    });
  }

  /**
   * Log rate limiting events
   */
  rateLimited(service: string, quotaType: string, context: LogContext = {}): void {
    this.warn(`Rate limited: ${service} ${quotaType}`, {
      ...context,
      operation: 'rate_limited',
      service,
      quotaType
    });
  }

  /**
   * Log quota tracking
   */
  quotaUsage(service: string, used: number, limit: number, context: LogContext = {}): void {
    const percentage = (used / limit) * 100;
    const level = percentage > 80 ? LogLevel.WARN : LogLevel.DEBUG;

    this.log(level, `Quota usage: ${service} ${used}/${limit} (${percentage.toFixed(1)}%)`, {
      ...context,
      operation: 'quota_usage',
      service,
      used,
      limit,
      percentage
    });
  }

  /**
   * Log performance metrics
   */
  performance(operation: string, duration: number, context: LogContext = {}): void {
    const level = duration > 3000 ? LogLevel.WARN : LogLevel.DEBUG;
    this.log(level, `Performance: ${operation} completed in ${duration}ms`, {
      ...context,
      operation: 'performance',
      operationType: operation,
      duration
    });
  }
}

/**
 * Performance tracking utility
 */
export class PerformanceTracker {
  private startTime: number;
  private logger: Logger;
  private operation: string;
  private context: LogContext;

  constructor(logger: Logger, operation: string, context: LogContext = {}) {
    this.startTime = Date.now();
    this.logger = logger;
    this.operation = operation;
    this.context = context;
  }

  end(additionalContext: LogContext = {}): number {
    const duration = Date.now() - this.startTime;
    this.logger.performance(this.operation, duration, {
      ...this.context,
      ...additionalContext
    });
    return duration;
  }
}

/**
 * Request correlation utilities
 */
export class RequestTracker {
  private static requestCounter = 0;

  static generateRequestId(): string {
    const timestamp = Date.now().toString(36);
    const counter = (++RequestTracker.requestCounter).toString(36).padStart(3, '0');
    const random = Math.random().toString(36).substring(2, 5);
    return `req_${timestamp}_${counter}_${random}`;
  }

  static extractRequestId(headers: Headers): string | undefined {
    return headers.get('x-request-id') || undefined;
  }
}

// Export a default logger instance
export const logger = new Logger('API');