/**
 * Error handling utilities for TruthTab API
 * Provides structured error types and user-friendly error responses
 */

export enum ErrorCode {
  // Client errors (4xx)
  INVALID_REQUEST = 'INVALID_REQUEST',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  RATE_LIMITED = 'RATE_LIMITED',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',

  // Server errors (5xx)
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  GATEWAY_TIMEOUT = 'GATEWAY_TIMEOUT',

  // External API errors
  GEMINI_API_ERROR = 'GEMINI_API_ERROR',
  SEARCH_API_ERROR = 'SEARCH_API_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',

  // Business logic errors
  CLAIM_DETECTION_FAILED = 'CLAIM_DETECTION_FAILED',
  VERIFICATION_FAILED = 'VERIFICATION_FAILED',
  INSUFFICIENT_SOURCES = 'INSUFFICIENT_SOURCES'
}

export interface ApiError {
  code: ErrorCode;
  message: string;
  details?: any;
  statusCode: number;
  timestamp: string;
  requestId?: string;
}

export class TruthTabError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: any;
  public readonly timestamp: string;
  public readonly requestId?: string;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number = 500,
    details?: any,
    requestId?: string
  ) {
    super(message);
    this.name = 'TruthTabError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.timestamp = new Date().toISOString();
    this.requestId = requestId;
  }

  toJSON(): ApiError {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
      statusCode: this.statusCode,
      timestamp: this.timestamp,
      requestId: this.requestId
    };
  }
}

// Specific error classes for different scenarios
export class RateLimitError extends TruthTabError {
  constructor(message: string = 'Rate limit exceeded', details?: any, requestId?: string) {
    super(ErrorCode.RATE_LIMITED, message, 429, details, requestId);
  }
}

export class QuotaExceededError extends TruthTabError {
  constructor(message: string = 'API quota exceeded', details?: any, requestId?: string) {
    super(ErrorCode.QUOTA_EXCEEDED, message, 429, details, requestId);
  }
}

export class GeminiApiError extends TruthTabError {
  constructor(message: string, details?: any, requestId?: string) {
    super(ErrorCode.GEMINI_API_ERROR, message, 502, details, requestId);
  }
}

export class SearchApiError extends TruthTabError {
  constructor(message: string, details?: any, requestId?: string) {
    super(ErrorCode.SEARCH_API_ERROR, message, 502, details, requestId);
  }
}

export class NetworkError extends TruthTabError {
  constructor(message: string = 'Network error occurred', details?: any, requestId?: string) {
    super(ErrorCode.NETWORK_ERROR, message, 503, details, requestId);
  }
}

export class ValidationError extends TruthTabError {
  constructor(message: string, details?: any, requestId?: string) {
    super(ErrorCode.INVALID_REQUEST, message, 400, details, requestId);
  }
}

export class VerificationError extends TruthTabError {
  constructor(message: string, details?: any, requestId?: string) {
    super(ErrorCode.VERIFICATION_FAILED, message, 500, details, requestId);
  }
}

/**
 * Error handling utilities
 */
export class ErrorHandler {
  /**
   * Create user-friendly error messages for different error types
   */
  static getUserFriendlyMessage(error: TruthTabError): string {
    switch (error.code) {
      case ErrorCode.RATE_LIMITED:
        return 'Too many requests. Please try again in a few minutes.';

      case ErrorCode.QUOTA_EXCEEDED:
        return 'Daily usage limit reached. Please try again tomorrow.';

      case ErrorCode.GEMINI_API_ERROR:
        return 'AI service is temporarily unavailable. Please try again later.';

      case ErrorCode.SEARCH_API_ERROR:
        return 'Search service is temporarily unavailable. Please try again later.';

      case ErrorCode.NETWORK_ERROR:
        return 'Network connection error. Please check your internet connection.';

      case ErrorCode.CLAIM_DETECTION_FAILED:
        return 'Unable to detect verifiable claims in the selected text.';

      case ErrorCode.VERIFICATION_FAILED:
        return 'Unable to verify the claim at this time. Please try again later.';

      case ErrorCode.INSUFFICIENT_SOURCES:
        return 'Not enough reliable sources found for verification.';

      case ErrorCode.INVALID_REQUEST:
        return 'Invalid request. Please check your input and try again.';

      default:
        return 'An unexpected error occurred. Please try again later.';
    }
  }

  /**
   * Handle unknown errors and convert them to TruthTabError
   */
  static handleUnknownError(error: unknown, requestId?: string): TruthTabError {
    if (error instanceof TruthTabError) {
      return error;
    }

    if (error instanceof Error) {
      // Check for specific error patterns
      if (error.message.includes('fetch')) {
        return new NetworkError('Network request failed', { originalError: error.message }, requestId);
      }

      if (error.message.includes('quota') || error.message.includes('limit')) {
        return new QuotaExceededError(error.message, { originalError: error.message }, requestId);
      }

      return new TruthTabError(
        ErrorCode.INTERNAL_ERROR,
        'Internal server error',
        500,
        { originalError: error.message },
        requestId
      );
    }

    return new TruthTabError(
      ErrorCode.INTERNAL_ERROR,
      'Unknown error occurred',
      500,
      { originalError: String(error) },
      requestId
    );
  }

  /**
   * Check if error is retryable
   */
  static isRetryableError(error: TruthTabError): boolean {
    const retryableCodes = [
      ErrorCode.NETWORK_ERROR,
      ErrorCode.GATEWAY_TIMEOUT,
      ErrorCode.SERVICE_UNAVAILABLE,
      ErrorCode.INTERNAL_ERROR
    ];

    return retryableCodes.includes(error.code);
  }

  /**
   * Get retry delay based on error type (exponential backoff)
   */
  static getRetryDelay(attempt: number, error: TruthTabError): number {
    if (error.code === ErrorCode.RATE_LIMITED) {
      // For rate limiting, use longer delays
      return Math.min(1000 * Math.pow(2, attempt), 30000); // Max 30 seconds
    }

    // For other retryable errors, use shorter delays
    return Math.min(500 * Math.pow(2, attempt), 10000); // Max 10 seconds
  }
}

/**
 * Retry mechanism with exponential backoff
 */
export class RetryHandler {
  static async withRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    requestId?: string
  ): Promise<T> {
    let lastError: TruthTabError;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = ErrorHandler.handleUnknownError(error, requestId);

        if (attempt === maxRetries || !ErrorHandler.isRetryableError(lastError)) {
          throw lastError;
        }

        const delay = ErrorHandler.getRetryDelay(attempt, lastError);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError!;
  }
}