/**
 * Rate limiting and quota management for TruthTab API
 * Manages Google API quotas and prevents quota exceeded errors
 */

import { RateLimitError, QuotaExceededError } from './errors';
import { Logger } from './logging';

export interface QuotaLimits {
  requestsPerMinute: number;
  requestsPerDay: number;
  tokensPerMinute?: number;
  tokensPerDay?: number;
}

export interface QuotaUsage {
  requestsThisMinute: number;
  requestsToday: number;
  tokensThisMinute: number;
  tokensToday: number;
  lastRequestTime: number;
  dailyResetTime: number;
}

export interface RateLimitResult {
  allowed: boolean;
  reason?: string;
  retryAfter?: number;
  quotaUsage: QuotaUsage;
}

/**
 * In-memory quota tracker for serverless environments
 * Note: In production, this should be replaced with Redis or similar persistent storage
 */
class QuotaTracker {
  private usage: Map<string, QuotaUsage> = new Map();
  private logger: Logger;

  constructor() {
    this.logger = new Logger('QuotaTracker');
  }

  private getCurrentMinute(): number {
    return Math.floor(Date.now() / 60000);
  }

  private getTodayTimestamp(): number {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return today.getTime();
  }

  private getUsage(service: string): QuotaUsage {
    const existing = this.usage.get(service);
    const currentMinute = this.getCurrentMinute();
    const today = this.getTodayTimestamp();

    if (!existing) {
      return {
        requestsThisMinute: 0,
        requestsToday: 0,
        tokensThisMinute: 0,
        tokensToday: 0,
        lastRequestTime: 0,
        dailyResetTime: today
      };
    }

    // Reset minute counters if we're in a new minute
    const lastMinute = Math.floor(existing.lastRequestTime / 60000);
    if (currentMinute !== lastMinute) {
      existing.requestsThisMinute = 0;
      existing.tokensThisMinute = 0;
    }

    // Reset daily counters if it's a new day
    if (today !== existing.dailyResetTime) {
      existing.requestsToday = 0;
      existing.tokensToday = 0;
      existing.dailyResetTime = today;
    }

    return existing;
  }

  checkQuota(service: string, limits: QuotaLimits, tokensRequested: number = 0): RateLimitResult {
    const usage = this.getUsage(service);

    // Check requests per minute
    if (usage.requestsThisMinute >= limits.requestsPerMinute) {
      const retryAfter = 60 - (Date.now() % 60000) / 1000;
      return {
        allowed: false,
        reason: 'Requests per minute limit exceeded',
        retryAfter: Math.ceil(retryAfter),
        quotaUsage: usage
      };
    }

    // Check requests per day
    if (usage.requestsToday >= limits.requestsPerDay) {
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const retryAfter = Math.ceil((tomorrow.getTime() - now.getTime()) / 1000);

      return {
        allowed: false,
        reason: 'Daily request limit exceeded',
        retryAfter,
        quotaUsage: usage
      };
    }

    // Check tokens per minute (if applicable)
    if (limits.tokensPerMinute && (usage.tokensThisMinute + tokensRequested) > limits.tokensPerMinute) {
      const retryAfter = 60 - (Date.now() % 60000) / 1000;
      return {
        allowed: false,
        reason: 'Tokens per minute limit exceeded',
        retryAfter: Math.ceil(retryAfter),
        quotaUsage: usage
      };
    }

    // Check tokens per day (if applicable)
    if (limits.tokensPerDay && (usage.tokensToday + tokensRequested) > limits.tokensPerDay) {
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const retryAfter = Math.ceil((tomorrow.getTime() - now.getTime()) / 1000);

      return {
        allowed: false,
        reason: 'Daily token limit exceeded',
        retryAfter,
        quotaUsage: usage
      };
    }

    return {
      allowed: true,
      quotaUsage: usage
    };
  }

  recordUsage(service: string, tokensUsed: number = 0): void {
    const usage = this.getUsage(service);

    usage.requestsThisMinute++;
    usage.requestsToday++;
    usage.tokensThisMinute += tokensUsed;
    usage.tokensToday += tokensUsed;
    usage.lastRequestTime = Date.now();

    this.usage.set(service, usage);

    this.logger.debug(`Quota usage recorded for ${service}`, {
      service,
      requestsThisMinute: usage.requestsThisMinute,
      requestsToday: usage.requestsToday,
      tokensThisMinute: usage.tokensThisMinute,
      tokensToday: usage.tokensToday
    });
  }

  getUsageStats(service: string): QuotaUsage {
    return this.getUsage(service);
  }
}

/**
 * Rate limiter for Google APIs
 */
export class RateLimiter {
  private static instance: RateLimiter;
  private quotaTracker: QuotaTracker;
  private logger: Logger;

  // Google API quota limits
  private static readonly QUOTA_LIMITS = {
    gemini: {
      requestsPerMinute: 1500,
      requestsPerDay: 50000, // Conservative estimate for free tier
      tokensPerMinute: 1000000,
      tokensPerDay: 50000000 // Conservative estimate
    },
    search: {
      requestsPerMinute: 100, // To stay well under daily limit
      requestsPerDay: 100, // Free tier limit
      tokensPerMinute: undefined,
      tokensPerDay: undefined
    }
  };

  private constructor() {
    this.quotaTracker = new QuotaTracker();
    this.logger = new Logger('RateLimiter');
  }

  static getInstance(): RateLimiter {
    if (!RateLimiter.instance) {
      RateLimiter.instance = new RateLimiter();
    }
    return RateLimiter.instance;
  }

  /**
   * Check if Gemini API request is allowed
   */
  async checkGeminiQuota(estimatedTokens: number = 1000): Promise<void> {
    const limits = RateLimiter.QUOTA_LIMITS.gemini;
    const result = this.quotaTracker.checkQuota('gemini', limits, estimatedTokens);

    if (!result.allowed) {
      this.logger.rateLimited('gemini', result.reason || 'quota_exceeded', {
        retryAfter: result.retryAfter,
        usage: result.quotaUsage
      });

      if (result.reason?.includes('per minute')) {
        throw new RateLimitError(
          `Gemini API rate limit exceeded: ${result.reason}. Retry after ${result.retryAfter} seconds.`,
          { retryAfter: result.retryAfter, service: 'gemini' }
        );
      } else {
        throw new QuotaExceededError(
          `Gemini API quota exceeded: ${result.reason}. Retry after ${result.retryAfter} seconds.`,
          { retryAfter: result.retryAfter, service: 'gemini' }
        );
      }
    }

    this.logger.quotaUsage('gemini', result.quotaUsage.requestsToday, limits.requestsPerDay, {
      requestsThisMinute: result.quotaUsage.requestsThisMinute,
      tokensToday: result.quotaUsage.tokensToday
    });
  }

  /**
   * Record Gemini API usage
   */
  recordGeminiUsage(tokensUsed: number): void {
    this.quotaTracker.recordUsage('gemini', tokensUsed);
  }

  /**
   * Check if Search API request is allowed
   */
  async checkSearchQuota(): Promise<void> {
    const limits = RateLimiter.QUOTA_LIMITS.search;
    const result = this.quotaTracker.checkQuota('search', limits);

    if (!result.allowed) {
      this.logger.rateLimited('search', result.reason || 'quota_exceeded', {
        retryAfter: result.retryAfter,
        usage: result.quotaUsage
      });

      if (result.reason?.includes('per minute')) {
        throw new RateLimitError(
          `Search API rate limit exceeded: ${result.reason}. Retry after ${result.retryAfter} seconds.`,
          { retryAfter: result.retryAfter, service: 'search' }
        );
      } else {
        throw new QuotaExceededError(
          `Search API quota exceeded: ${result.reason}. Retry after ${result.retryAfter} seconds.`,
          { retryAfter: result.retryAfter, service: 'search' }
        );
      }
    }

    this.logger.quotaUsage('search', result.quotaUsage.requestsToday, limits.requestsPerDay, {
      requestsThisMinute: result.quotaUsage.requestsThisMinute
    });
  }

  /**
   * Record Search API usage
   */
  recordSearchUsage(): void {
    this.quotaTracker.recordUsage('search', 0);
  }

  /**
   * Get current quota usage statistics
   */
  getQuotaStats(): {
    gemini: QuotaUsage;
    search: QuotaUsage;
  } {
    return {
      gemini: this.quotaTracker.getUsageStats('gemini'),
      search: this.quotaTracker.getUsageStats('search')
    };
  }

  /**
   * Check if we're approaching quota limits (80% threshold)
   */
  isApproachingLimits(): {
    gemini: boolean;
    search: boolean;
  } {
    const stats = this.getQuotaStats();
    const limits = RateLimiter.QUOTA_LIMITS;

    const geminiDailyUsage = (stats.gemini.requestsToday / limits.gemini.requestsPerDay) * 100;
    const searchDailyUsage = (stats.search.requestsToday / limits.search.requestsPerDay) * 100;

    return {
      gemini: geminiDailyUsage > 80,
      search: searchDailyUsage > 80
    };
  }
}

/**
 * Circuit breaker for handling consecutive API failures
 */
export class CircuitBreaker {
  private failures: Map<string, number> = new Map();
  private lastFailureTime: Map<string, number> = new Map();
  private readonly maxFailures: number = 5;
  private readonly timeoutDuration: number = 300000; // 5 minutes

  private logger: Logger;

  constructor() {
    this.logger = new Logger('CircuitBreaker');
  }

  isOpen(service: string): boolean {
    const failures = this.failures.get(service) || 0;
    const lastFailure = this.lastFailureTime.get(service) || 0;

    if (failures >= this.maxFailures) {
      const timeSinceFailure = Date.now() - lastFailure;
      if (timeSinceFailure < this.timeoutDuration) {
        return true; // Circuit is open
      } else {
        // Reset after timeout
        this.reset(service);
        return false;
      }
    }

    return false;
  }

  recordFailure(service: string): void {
    const failures = (this.failures.get(service) || 0) + 1;
    this.failures.set(service, failures);
    this.lastFailureTime.set(service, Date.now());

    this.logger.warn(`Circuit breaker recorded failure for ${service}`, {
      service,
      failures,
      threshold: this.maxFailures
    });

    if (failures >= this.maxFailures) {
      this.logger.error(`Circuit breaker opened for ${service}`, {
        service,
        timeoutDuration: this.timeoutDuration
      });
    }
  }

  recordSuccess(service: string): void {
    this.reset(service);
  }

  private reset(service: string): void {
    this.failures.delete(service);
    this.lastFailureTime.delete(service);
  }
}