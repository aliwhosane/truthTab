/**
 * Graceful Error Handler
 * Handles errors gracefully without disrupting user experience, with fallback mechanisms and recovery
 */

import { Logger } from '@/shared/logger';
import { FactCheckRequest, FactCheckResponse } from '@/shared/types';

interface ErrorContext {
  component: string;
  operation: string;
  requestId?: string;
  userId?: string;
  metadata?: Record<string, any>;
}

interface ErrorRecoveryStrategy {
  type: 'retry' | 'fallback' | 'cache' | 'partial' | 'skip';
  maxAttempts?: number;
  backoffMs?: number;
  fallbackData?: any;
  fallbackMessage?: string;
}

interface RecoveryResult {
  success: boolean;
  data?: any;
  strategy: string;
  attemptsUsed: number;
  error?: Error;
  fallbackUsed: boolean;
}

interface ErrorReport {
  id: string;
  timestamp: Date;
  error: Error;
  context: ErrorContext;
  severity: 'low' | 'medium' | 'high' | 'critical';
  userImpact: 'none' | 'minor' | 'moderate' | 'severe';
  recoveryStrategy: ErrorRecoveryStrategy;
  recoveryResult?: RecoveryResult;
  userNotified: boolean;
  resolved: boolean;
}

interface FallbackConfig {
  enableOfflineMode: boolean;
  enableCachedResponses: boolean;
  enablePartialFunctionality: boolean;
  enableErrorNotifications: boolean;
  maxRetryAttempts: number;
  retryBackoffMs: number;
  fallbackMessages: Record<string, string>;
}

export class GracefulErrorHandler {
  private logger: Logger;
  private config: FallbackConfig;
  private errorHistory: Map<string, ErrorReport> = new Map();
  private recoveryStrategies: Map<string, ErrorRecoveryStrategy> = new Map();
  private fallbackCache: Map<string, any> = new Map();
  private circuitBreakers: Map<string, CircuitBreaker> = new Map();

  constructor(config?: Partial<FallbackConfig>) {
    this.logger = new Logger('GracefulErrorHandler');

    this.config = {
      enableOfflineMode: true,
      enableCachedResponses: true,
      enablePartialFunctionality: true,
      enableErrorNotifications: true,
      maxRetryAttempts: 3,
      retryBackoffMs: 1000,
      fallbackMessages: this.getDefaultFallbackMessages(),
      ...config
    };

    this.initializeRecoveryStrategies();
    this.initializeCircuitBreakers();
  }

  /**
   * Handle error with graceful recovery
   */
  async handleError(
    error: Error,
    context: ErrorContext,
    recoveryStrategy?: ErrorRecoveryStrategy
  ): Promise<RecoveryResult> {
    const errorId = this.generateErrorId();
    const severity = this.determineSeverity(error, context);
    const userImpact = this.determineUserImpact(error, context);

    const errorReport: ErrorReport = {
      id: errorId,
      timestamp: new Date(),
      error,
      context,
      severity,
      userImpact,
      recoveryStrategy: recoveryStrategy || this.getRecoveryStrategy(context.component, context.operation),
      userNotified: false,
      resolved: false
    };

    this.logger.error('Error occurred, attempting recovery', {
      errorId,
      component: context.component,
      operation: context.operation,
      severity,
      userImpact,
      message: error.message
    });

    try {
      // Record error
      this.errorHistory.set(errorId, errorReport);

      // Check circuit breaker
      const circuitBreakerKey = `${context.component}_${context.operation}`;
      const circuitBreaker = this.circuitBreakers.get(circuitBreakerKey);

      if (circuitBreaker && circuitBreaker.isOpen()) {
        return this.handleCircuitBreakerOpen(errorReport);
      }

      // Attempt recovery
      const recoveryResult = await this.attemptRecovery(errorReport);

      // Update error report
      errorReport.recoveryResult = recoveryResult;
      errorReport.resolved = recoveryResult.success;

      // Update circuit breaker
      if (circuitBreaker) {
        if (recoveryResult.success) {
          circuitBreaker.recordSuccess();
        } else {
          circuitBreaker.recordFailure();
        }
      }

      // Notify user if necessary
      if (this.shouldNotifyUser(errorReport)) {
        await this.notifyUser(errorReport);
        errorReport.userNotified = true;
      }

      this.logger.info('Error recovery completed', {
        errorId,
        success: recoveryResult.success,
        strategy: recoveryResult.strategy,
        attempts: recoveryResult.attemptsUsed
      });

      return recoveryResult;

    } catch (recoveryError) {
      this.logger.error('Error recovery failed', {
        errorId,
        originalError: error.message,
        recoveryError: recoveryError instanceof Error ? recoveryError.message : 'Unknown error'
      });

      return {
        success: false,
        strategy: 'none',
        attemptsUsed: 0,
        error: recoveryError instanceof Error ? recoveryError : new Error('Recovery failed'),
        fallbackUsed: false
      };
    }
  }

  /**
   * Handle specific fact-check errors with fallbacks
   */
  async handleFactCheckError(
    error: Error,
    request: FactCheckRequest,
    context: Partial<ErrorContext> = {}
  ): Promise<FactCheckResponse> {
    const fullContext: ErrorContext = {
      component: 'FactChecker',
      operation: 'fact_check',
      requestId: request.requestId,
      metadata: { sourceUrl: request.sourceUrl, textLength: request.selectedText.length },
      ...context
    };

    const recoveryResult = await this.handleError(error, fullContext);

    if (recoveryResult.success && recoveryResult.data) {
      return recoveryResult.data as FactCheckResponse;
    }

    // Return fallback response
    return this.createFallbackFactCheckResponse(request, error, recoveryResult);
  }

  /**
   * Handle API errors with intelligent fallbacks
   */
  async handleAPIError(
    error: Error,
    apiType: 'gemini' | 'search',
    operation: string,
    requestData?: any
  ): Promise<any> {
    const context: ErrorContext = {
      component: 'APIClient',
      operation: `${apiType}_${operation}`,
      metadata: { apiType, requestData }
    };

    // Special handling for rate limiting
    if (this.isRateLimitError(error)) {
      return this.handleRateLimitError(error, context, requestData);
    }

    // Special handling for quota exceeded
    if (this.isQuotaExceededError(error)) {
      return this.handleQuotaExceededError(error, context, requestData);
    }

    // General API error handling
    const recoveryResult = await this.handleError(error, context);

    if (recoveryResult.success) {
      return recoveryResult.data;
    }

    // Return appropriate fallback based on API type
    return this.createAPIFallbackResponse(apiType, operation, error);
  }

  /**
   * Handle UI component errors
   */
  async handleUIError(
    error: Error,
    component: string,
    operation: string,
    metadata?: any
  ): Promise<void> {
    const context: ErrorContext = {
      component: `UI_${component}`,
      operation,
      metadata
    };

    const recoveryResult = await this.handleError(error, context, {
      type: 'partial',
      fallbackMessage: 'Some features may be temporarily unavailable'
    });

    if (!recoveryResult.success) {
      // Attempt to maintain minimal UI functionality
      await this.enableMinimalUI(component);
    }
  }

  /**
   * Create fallback responses for different error scenarios
   */
  createOfflineResponse(request: FactCheckRequest): FactCheckResponse {
    return {
      requestId: request.requestId,
      verificationStatus: 'offline',
      timestamp: new Date(),
      isBreakingNews: false,
      message: this.config.fallbackMessages.offline,
      fallback: true,
      offlineMode: true
    };
  }

  /**
   * Get error statistics
   */
  getErrorStatistics(): {
    totalErrors: number;
    errorsByComponent: Record<string, number>;
    errorsBySeverity: Record<string, number>;
    recoverySuccessRate: number;
    mostCommonErrors: Array<{ error: string; count: number }>;
  } {
    const errors = Array.from(this.errorHistory.values());

    const errorsByComponent: Record<string, number> = {};
    const errorsBySeverity: Record<string, number> = {};
    const errorCounts: Map<string, number> = new Map();

    let successfulRecoveries = 0;

    errors.forEach(error => {
      // Count by component
      errorsByComponent[error.context.component] = (errorsByComponent[error.context.component] || 0) + 1;

      // Count by severity
      errorsBySeverity[error.severity] = (errorsBySeverity[error.severity] || 0) + 1;

      // Count by error message
      const errorKey = error.error.message;
      errorCounts.set(errorKey, (errorCounts.get(errorKey) || 0) + 1);

      // Count successful recoveries
      if (error.recoveryResult?.success) {
        successfulRecoveries++;
      }
    });

    const mostCommonErrors = Array.from(errorCounts.entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([error, count]) => ({ error, count }));

    return {
      totalErrors: errors.length,
      errorsByComponent,
      errorsBySeverity,
      recoverySuccessRate: errors.length > 0 ? (successfulRecoveries / errors.length) * 100 : 0,
      mostCommonErrors
    };
  }

  // Private methods

  private initializeRecoveryStrategies(): void {
    // API-related strategies
    this.recoveryStrategies.set('APIClient_gemini', {
      type: 'retry',
      maxAttempts: 3,
      backoffMs: 2000
    });

    this.recoveryStrategies.set('APIClient_search', {
      type: 'retry',
      maxAttempts: 2,
      backoffMs: 1000
    });

    // UI component strategies
    this.recoveryStrategies.set('UI_FloatingCard', {
      type: 'partial',
      fallbackMessage: 'Card functionality temporarily limited'
    });

    this.recoveryStrategies.set('UI_SettingsPanel', {
      type: 'fallback',
      fallbackData: { message: 'Settings temporarily unavailable' }
    });

    // Fact checking strategies
    this.recoveryStrategies.set('FactChecker_fact_check', {
      type: 'cache',
      maxAttempts: 2,
      backoffMs: 1500
    });
  }

  private initializeCircuitBreakers(): void {
    this.circuitBreakers.set('APIClient_gemini', new CircuitBreaker({
      failureThreshold: 5,
      timeout: 60000
    }));

    this.circuitBreakers.set('APIClient_search', new CircuitBreaker({
      failureThreshold: 3,
      timeout: 30000
    }));
  }

  private getRecoveryStrategy(component: string, operation: string): ErrorRecoveryStrategy {
    const key = `${component}_${operation}`;
    return this.recoveryStrategies.get(key) || {
      type: 'retry',
      maxAttempts: this.config.maxRetryAttempts,
      backoffMs: this.config.retryBackoffMs
    };
  }

  private async attemptRecovery(errorReport: ErrorReport): Promise<RecoveryResult> {
    const strategy = errorReport.recoveryStrategy;
    let attemptsUsed = 0;

    switch (strategy.type) {
      case 'retry':
        return this.attemptRetryRecovery(errorReport);

      case 'fallback':
        return this.attemptFallbackRecovery(errorReport);

      case 'cache':
        return this.attemptCacheRecovery(errorReport);

      case 'partial':
        return this.attemptPartialRecovery(errorReport);

      case 'skip':
        return {
          success: true,
          strategy: 'skip',
          attemptsUsed: 0,
          fallbackUsed: false
        };

      default:
        return {
          success: false,
          strategy: 'unknown',
          attemptsUsed: 0,
          error: new Error('Unknown recovery strategy'),
          fallbackUsed: false
        };
    }
  }

  private async attemptRetryRecovery(errorReport: ErrorReport): Promise<RecoveryResult> {
    const strategy = errorReport.recoveryStrategy;
    const maxAttempts = strategy.maxAttempts || this.config.maxRetryAttempts;
    const backoffMs = strategy.backoffMs || this.config.retryBackoffMs;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // Wait before retry (exponential backoff)
        if (attempt > 1) {
          await this.delay(backoffMs * Math.pow(2, attempt - 2));
        }

        // Attempt to re-execute the original operation
        const result = await this.retryOriginalOperation(errorReport);

        return {
          success: true,
          data: result,
          strategy: 'retry',
          attemptsUsed: attempt,
          fallbackUsed: false
        };

      } catch (retryError) {
        this.logger.debug(`Retry attempt ${attempt} failed`, {
          errorId: errorReport.id,
          error: retryError instanceof Error ? retryError.message : 'Unknown error'
        });

        if (attempt === maxAttempts) {
          return {
            success: false,
            strategy: 'retry',
            attemptsUsed: attempt,
            error: retryError instanceof Error ? retryError : new Error('Retry failed'),
            fallbackUsed: false
          };
        }
      }
    }

    return {
      success: false,
      strategy: 'retry',
      attemptsUsed: maxAttempts,
      error: new Error('All retry attempts failed'),
      fallbackUsed: false
    };
  }

  private async attemptFallbackRecovery(errorReport: ErrorReport): Promise<RecoveryResult> {
    try {
      const fallbackData = this.generateFallbackData(errorReport);

      return {
        success: true,
        data: fallbackData,
        strategy: 'fallback',
        attemptsUsed: 1,
        fallbackUsed: true
      };
    } catch (error) {
      return {
        success: false,
        strategy: 'fallback',
        attemptsUsed: 1,
        error: error instanceof Error ? error : new Error('Fallback generation failed'),
        fallbackUsed: false
      };
    }
  }

  private async attemptCacheRecovery(errorReport: ErrorReport): Promise<RecoveryResult> {
    try {
      const cacheKey = this.generateCacheKey(errorReport.context);
      const cachedData = this.fallbackCache.get(cacheKey);

      if (cachedData) {
        return {
          success: true,
          data: cachedData,
          strategy: 'cache',
          attemptsUsed: 1,
          fallbackUsed: true
        };
      }

      // If no cache available, try retry once
      return this.attemptRetryRecovery({
        ...errorReport,
        recoveryStrategy: { type: 'retry', maxAttempts: 1 }
      });

    } catch (error) {
      return {
        success: false,
        strategy: 'cache',
        attemptsUsed: 1,
        error: error instanceof Error ? error : new Error('Cache recovery failed'),
        fallbackUsed: false
      };
    }
  }

  private async attemptPartialRecovery(errorReport: ErrorReport): Promise<RecoveryResult> {
    try {
      // Enable partial functionality
      const partialResult = await this.enablePartialFunctionality(errorReport);

      return {
        success: true,
        data: partialResult,
        strategy: 'partial',
        attemptsUsed: 1,
        fallbackUsed: true
      };
    } catch (error) {
      return {
        success: false,
        strategy: 'partial',
        attemptsUsed: 1,
        error: error instanceof Error ? error : new Error('Partial recovery failed'),
        fallbackUsed: false
      };
    }
  }

  private async handleCircuitBreakerOpen(errorReport: ErrorReport): Promise<RecoveryResult> {
    this.logger.warn('Circuit breaker is open, using fallback', {
      component: errorReport.context.component,
      operation: errorReport.context.operation
    });

    return {
      success: true,
      data: this.generateFallbackData(errorReport),
      strategy: 'circuit_breaker_fallback',
      attemptsUsed: 0,
      fallbackUsed: true
    };
  }

  private async handleRateLimitError(error: Error, context: ErrorContext, requestData?: any): Promise<any> {
    this.logger.warn('Rate limit error detected, implementing backoff', {
      component: context.component,
      operation: context.operation
    });

    // Implement exponential backoff
    const retryAfter = this.extractRetryAfterFromError(error);
    await this.delay(retryAfter || 5000);

    // Try to use cached response if available
    const cacheKey = this.generateCacheKey(context);
    const cachedResponse = this.fallbackCache.get(cacheKey);

    if (cachedResponse) {
      return cachedResponse;
    }

    // Return rate limit fallback
    return this.createRateLimitFallbackResponse(context);
  }

  private async handleQuotaExceededError(error: Error, context: ErrorContext, requestData?: any): Promise<any> {
    this.logger.error('Quota exceeded, switching to offline mode', {
      component: context.component,
      operation: context.operation
    });

    // Enable offline mode
    return this.createQuotaExceededFallbackResponse(context);
  }

  private createFallbackFactCheckResponse(
    request: FactCheckRequest,
    error: Error,
    recoveryResult: RecoveryResult
  ): FactCheckResponse {
    return {
      requestId: request.requestId,
      verificationStatus: 'error',
      timestamp: new Date(),
      isBreakingNews: false,
      message: this.getUserFriendlyErrorMessage(error, recoveryResult),
      fallback: true,
      error: {
        type: 'verification_failed',
        message: error.message,
        recovery: recoveryResult.strategy
      }
    };
  }

  private createAPIFallbackResponse(apiType: string, operation: string, error: Error): any {
    return {
      success: false,
      fallback: true,
      message: this.config.fallbackMessages[`${apiType}_${operation}`] ||
               this.config.fallbackMessages.api_error,
      error: error.message
    };
  }

  private createRateLimitFallbackResponse(context: ErrorContext): any {
    return {
      success: false,
      fallback: true,
      message: this.config.fallbackMessages.rate_limit,
      retryAfter: 60000 // 1 minute
    };
  }

  private createQuotaExceededFallbackResponse(context: ErrorContext): any {
    return {
      success: false,
      fallback: true,
      message: this.config.fallbackMessages.quota_exceeded,
      offlineMode: true
    };
  }

  private async enableMinimalUI(component: string): Promise<void> {
    // Implementation would enable basic UI functionality
    this.logger.info(`Enabling minimal UI for ${component}`);
  }

  private async enablePartialFunctionality(errorReport: ErrorReport): Promise<any> {
    // Implementation would enable partial functionality
    return {
      partialMode: true,
      message: errorReport.recoveryStrategy.fallbackMessage || 'Limited functionality available'
    };
  }

  private async retryOriginalOperation(errorReport: ErrorReport): Promise<any> {
    // This would re-execute the original operation that failed
    // Implementation depends on the specific operation
    throw new Error('Retry not implemented for this operation');
  }

  private generateFallbackData(errorReport: ErrorReport): any {
    if (errorReport.recoveryStrategy.fallbackData) {
      return errorReport.recoveryStrategy.fallbackData;
    }

    // Generate context-appropriate fallback data
    switch (errorReport.context.component) {
      case 'FactChecker':
        return {
          verificationStatus: 'fallback',
          message: this.config.fallbackMessages.fact_check_failed
        };
      default:
        return {
          fallback: true,
          message: this.config.fallbackMessages.general_error
        };
    }
  }

  private generateCacheKey(context: ErrorContext): string {
    return `${context.component}_${context.operation}_${context.requestId || 'unknown'}`;
  }

  private generateErrorId(): string {
    return `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private determineSeverity(error: Error, context: ErrorContext): 'low' | 'medium' | 'high' | 'critical' {
    // Network errors in fact-checking are high severity
    if (context.component === 'FactChecker' && this.isNetworkError(error)) {
      return 'high';
    }

    // UI errors are generally low severity
    if (context.component.startsWith('UI_')) {
      return 'low';
    }

    // API quota exceeded is critical
    if (this.isQuotaExceededError(error)) {
      return 'critical';
    }

    // Rate limiting is medium severity
    if (this.isRateLimitError(error)) {
      return 'medium';
    }

    return 'medium';
  }

  private determineUserImpact(error: Error, context: ErrorContext): 'none' | 'minor' | 'moderate' | 'severe' {
    const severity = this.determineSeverity(error, context);

    switch (severity) {
      case 'critical':
        return 'severe';
      case 'high':
        return 'moderate';
      case 'medium':
        return 'minor';
      case 'low':
        return 'none';
    }
  }

  private shouldNotifyUser(errorReport: ErrorReport): boolean {
    return this.config.enableErrorNotifications &&
           errorReport.userImpact !== 'none' &&
           !errorReport.recoveryResult?.success;
  }

  private async notifyUser(errorReport: ErrorReport): Promise<void> {
    const message = this.getUserFriendlyErrorMessage(errorReport.error, errorReport.recoveryResult);

    // Implementation would show user notification
    this.logger.info('User notified of error', {
      errorId: errorReport.id,
      message
    });
  }

  private getUserFriendlyErrorMessage(error: Error, recoveryResult?: RecoveryResult): string {
    if (this.isNetworkError(error)) {
      return this.config.fallbackMessages.network_error;
    }

    if (this.isRateLimitError(error)) {
      return this.config.fallbackMessages.rate_limit;
    }

    if (this.isQuotaExceededError(error)) {
      return this.config.fallbackMessages.quota_exceeded;
    }

    return this.config.fallbackMessages.general_error;
  }

  private isNetworkError(error: Error): boolean {
    return error.message.includes('network') ||
           error.message.includes('fetch') ||
           error.message.includes('timeout');
  }

  private isRateLimitError(error: Error): boolean {
    return error.message.includes('rate limit') ||
           error.message.includes('429');
  }

  private isQuotaExceededError(error: Error): boolean {
    return error.message.includes('quota exceeded') ||
           error.message.includes('quota exhausted');
  }

  private extractRetryAfterFromError(error: Error): number | null {
    // Extract retry-after value from error message or headers
    const match = error.message.match(/retry after (\d+)/i);
    return match ? parseInt(match[1]) * 1000 : null;
  }

  private getDefaultFallbackMessages(): Record<string, string> {
    return {
      general_error: 'Something went wrong. Please try again.',
      network_error: 'Network connection issue. Please check your internet connection.',
      rate_limit: 'Too many requests. Please wait a moment before trying again.',
      quota_exceeded: 'Daily usage limit reached. Service will resume tomorrow.',
      fact_check_failed: 'Unable to verify this claim right now. Please try again later.',
      api_error: 'Service temporarily unavailable. Please try again.',
      offline: 'You appear to be offline. Some features may not be available.'
    };
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Circuit Breaker for preventing cascading failures
 */
class CircuitBreaker {
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  private failureCount = 0;
  private lastFailureTime = 0;
  private successCount = 0;

  constructor(
    private config: {
      failureThreshold: number;
      timeout: number;
      successThreshold?: number;
    }
  ) {}

  isOpen(): boolean {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime >= this.config.timeout) {
        this.state = 'half-open';
        this.successCount = 0;
        return false;
      }
      return true;
    }
    return false;
  }

  recordSuccess(): void {
    this.failureCount = 0;

    if (this.state === 'half-open') {
      this.successCount++;
      if (this.successCount >= (this.config.successThreshold || 2)) {
        this.state = 'closed';
      }
    }
  }

  recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.config.failureThreshold) {
      this.state = 'open';
    }
  }

  getState(): string {
    return this.state;
  }
}

// Export singleton instance
export const gracefulErrorHandler = new GracefulErrorHandler();