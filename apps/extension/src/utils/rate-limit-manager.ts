/**
 * Rate Limit Manager
 * Manages API quotas, rate limiting, and cost control for Google Gemini and Search APIs
 */

import { Logger } from '@/shared/logger';

interface RateLimitResult {
  allowed: boolean;
  remainingRequests: number;
  resetTime: number;
  message: string;
  retryAfter?: number;
  quotaExceeded?: boolean;
}

interface RequestCounter {
  minute: number;
  hour: number;
  day: number;
  requests: number;
  tokens: number;
  cost: number;
  lastRequest: number;
}

interface QuotaStatus {
  budget: {
    used: number;
    limit: number;
    percentage: number;
    resetTime: number;
  };
  geminiApi: {
    requestsThisMinute: number;
    requestsThisHour: number;
    requestsThisDay: number;
    tokensThisMonth: number;
    limit: ApiLimits;
    percentage: number;
  };
  searchApi: {
    requestsThisMinute: number;
    requestsThisHour: number;
    requestsThisDay: number;
    limit: ApiLimits;
    percentage: number;
  };
}

interface ApiLimits {
  requestsPerMinute: number;
  requestsPerHour: number;
  requestsPerDay: number;
  tokensPerMonth?: number;
  costPerRequest?: number;
  costPerToken?: number;
}

interface CostAlert {
  type: 'warning' | 'critical' | 'exceeded';
  percentage: number;
  currentCost: number;
  limit: number;
  timestamp: Date;
  apiType: 'gemini' | 'search' | 'total';
}

interface UsageReport {
  period: 'day' | 'week' | 'month';
  startDate: Date;
  endDate: Date;
  apiUsage: {
    gemini: ApiUsageStats;
    search: ApiUsageStats;
  };
  totalCost: number;
  projectedCost: number;
  efficiency: {
    cacheHitRate: number;
    averageTokensPerRequest: number;
    costPerSuccessfulVerification: number;
  };
  recommendations: string[];
}

interface ApiUsageStats {
  requests: number;
  tokens?: number;
  cost: number;
  errors: number;
  averageResponseTime: number;
  peakRequestsPerMinute: number;
}

export class RateLimitManager {
  private logger: Logger;

  // API Limits Configuration
  private readonly API_LIMITS: Record<string, ApiLimits> = {
    gemini: {
      requestsPerMinute: 1500,
      requestsPerHour: 90000,
      requestsPerDay: 1500000,
      tokensPerMonth: 2000000, // 2M tokens per month
      costPerToken: 0.002 / 1000, // $0.002 per 1K tokens
      costPerRequest: 0.01 // Estimated base cost
    },
    search: {
      requestsPerMinute: 1000,
      requestsPerHour: 50000,
      requestsPerDay: 1000000,
      costPerRequest: 0.01 // $0.01 per search query
    }
  };

  private readonly BUDGET_LIMITS = {
    daily: 50, // $50 per day
    monthly: 1000, // $1000 per month
    warningThresholds: [0.7, 0.85, 0.95] // 70%, 85%, 95%
  };

  // In-memory tracking
  private requestCounters: Map<string, RequestCounter> = new Map();
  private costTracker: CostTracker;
  private quotaWarningsSent: Set<string> = new Set();
  private alertCallbacks: ((alert: CostAlert) => void)[] = [];

  // Persistent storage interface
  private storage: QuotaStorage;

  constructor() {
    this.logger = new Logger('RateLimitManager');
    this.costTracker = new CostTracker();
    this.storage = new QuotaStorage();

    this.startQuotaMonitoring();
    this.loadPersistedData();
  }

  /**
   * Check rate limit for API request
   */
  async checkRateLimit(apiType: 'gemini' | 'search', userId?: string): Promise<RateLimitResult> {
    const key = `${apiType}_${userId || 'global'}`;
    const counter = this.getOrCreateCounter(key);
    const limits = this.API_LIMITS[apiType];

    try {
      // Update time windows
      this.updateTimeWindows(counter);

      // Check minute limit
      if (counter.requests >= limits.requestsPerMinute) {
        return this.createRateLimitResult(false, limits.requestsPerMinute, counter, 'Minute limit exceeded');
      }

      // Check hour limit
      const hourlyRequests = await this.getHourlyRequestCount(apiType, userId);
      if (hourlyRequests >= limits.requestsPerHour) {
        return this.createRateLimitResult(false, limits.requestsPerHour, counter, 'Hourly limit exceeded');
      }

      // Check daily limit
      const dailyRequests = await this.getDailyRequestCount(apiType, userId);
      if (dailyRequests >= limits.requestsPerDay) {
        return this.createRateLimitResult(false, limits.requestsPerDay, counter, 'Daily limit exceeded');
      }

      // Check budget limits
      const budgetCheck = await this.checkBudgetLimits();
      if (!budgetCheck.allowed) {
        return {
          ...budgetCheck,
          quotaExceeded: true
        };
      }

      // Check token limits for Gemini
      if (apiType === 'gemini') {
        const tokenCheck = await this.checkTokenLimits();
        if (!tokenCheck.allowed) {
          return tokenCheck;
        }
      }

      // Request is allowed
      counter.requests++;
      counter.lastRequest = Date.now();

      return this.createRateLimitResult(true, limits.requestsPerMinute - counter.requests, counter, 'Request allowed');

    } catch (error) {
      this.logger.error('Rate limit check failed', { error, apiType, userId });
      return {
        allowed: false,
        remainingRequests: 0,
        resetTime: Date.now() + 60000,
        message: 'Rate limit check failed'
      };
    }
  }

  /**
   * Record API usage after request completion
   */
  async recordAPIUsage(
    apiType: 'gemini' | 'search',
    tokensUsed: number,
    successful: boolean,
    responseTime: number,
    userId?: string
  ): Promise<void> {
    try {
      const cost = this.calculateCost(apiType, tokensUsed);
      const key = `${apiType}_${userId || 'global'}`;
      const counter = this.getOrCreateCounter(key);

      // Update counter
      counter.tokens += tokensUsed;
      counter.cost += cost;

      // Record in cost tracker
      await this.costTracker.recordUsage({
        apiType,
        tokens: tokensUsed,
        cost,
        successful,
        responseTime,
        timestamp: Date.now(),
        userId
      });

      // Persist usage data
      await this.storage.recordUsage(apiType, {
        tokens: tokensUsed,
        cost,
        successful,
        responseTime,
        timestamp: Date.now()
      });

      // Check for quota warnings
      await this.checkQuotaWarnings();

      this.logger.debug('API usage recorded', {
        apiType,
        tokensUsed,
        cost: cost.toFixed(4),
        successful
      });

    } catch (error) {
      this.logger.error('Failed to record API usage', { error, apiType });
    }
  }

  /**
   * Get current quota status
   */
  async getQuotaStatus(): Promise<QuotaStatus> {
    try {
      const [todayCost, monthlyCost, monthlyTokens] = await Promise.all([
        this.costTracker.getTodaysCost(),
        this.costTracker.getMonthlyCost(),
        this.costTracker.getMonthlyTokens()
      ]);

      const geminiUsage = this.getCurrentUsage('gemini');
      const searchUsage = this.getCurrentUsage('search');

      return {
        budget: {
          used: todayCost,
          limit: this.BUDGET_LIMITS.daily,
          percentage: (todayCost / this.BUDGET_LIMITS.daily) * 100,
          resetTime: this.getNextDayTimestamp()
        },
        geminiApi: {
          requestsThisMinute: geminiUsage.requests,
          requestsThisHour: await this.getHourlyRequestCount('gemini'),
          requestsThisDay: await this.getDailyRequestCount('gemini'),
          tokensThisMonth: monthlyTokens.gemini || 0,
          limit: this.API_LIMITS.gemini,
          percentage: (geminiUsage.requests / this.API_LIMITS.gemini.requestsPerMinute) * 100
        },
        searchApi: {
          requestsThisMinute: searchUsage.requests,
          requestsThisHour: await this.getHourlyRequestCount('search'),
          requestsThisDay: await this.getDailyRequestCount('search'),
          limit: this.API_LIMITS.search,
          percentage: (searchUsage.requests / this.API_LIMITS.search.requestsPerMinute) * 100
        }
      };

    } catch (error) {
      this.logger.error('Failed to get quota status', { error });
      throw error;
    }
  }

  /**
   * Generate usage report
   */
  async generateUsageReport(period: 'day' | 'week' | 'month' = 'day'): Promise<UsageReport> {
    try {
      const [startDate, endDate] = this.getReportPeriod(period);
      const [geminiStats, searchStats] = await Promise.all([
        this.costTracker.getUsageStats('gemini', startDate, endDate),
        this.costTracker.getUsageStats('search', startDate, endDate)
      ]);

      const totalCost = geminiStats.cost + searchStats.cost;
      const projectedCost = this.calculateProjectedCost(totalCost, period);

      const efficiency = await this.calculateEfficiencyMetrics(startDate, endDate);

      return {
        period,
        startDate,
        endDate,
        apiUsage: {
          gemini: geminiStats,
          search: searchStats
        },
        totalCost,
        projectedCost,
        efficiency,
        recommendations: this.generateCostOptimizationRecommendations(geminiStats, searchStats, efficiency)
      };

    } catch (error) {
      this.logger.error('Failed to generate usage report', { error });
      throw error;
    }
  }

  /**
   * Set alert callback for quota warnings
   */
  addAlertCallback(callback: (alert: CostAlert) => void): void {
    this.alertCallbacks.push(callback);
  }

  /**
   * Reset quotas (for testing purposes)
   */
  async resetQuotas(): Promise<void> {
    this.requestCounters.clear();
    this.quotaWarningsSent.clear();
    await this.storage.clearUsageData();
    this.logger.info('Quotas reset');
  }

  /**
   * Get usage statistics
   */
  async getUsageStatistics(): Promise<{
    requestCounts: Record<string, number>;
    costBreakdown: Record<string, number>;
    efficiency: any;
  }> {
    const requestCounts: Record<string, number> = {};
    const costBreakdown: Record<string, number> = {};

    for (const [key, counter] of this.requestCounters.entries()) {
      requestCounts[key] = counter.requests;
      costBreakdown[key] = counter.cost;
    }

    const efficiency = await this.calculateEfficiencyMetrics(
      new Date(Date.now() - 24 * 60 * 60 * 1000), // 24 hours ago
      new Date()
    );

    return {
      requestCounts,
      costBreakdown,
      efficiency
    };
  }

  // Private methods

  private getOrCreateCounter(key: string): RequestCounter {
    let counter = this.requestCounters.get(key);
    if (!counter) {
      const now = Date.now();
      counter = {
        minute: Math.floor(now / 60000),
        hour: Math.floor(now / 3600000),
        day: Math.floor(now / 86400000),
        requests: 0,
        tokens: 0,
        cost: 0,
        lastRequest: 0
      };
      this.requestCounters.set(key, counter);
    }
    return counter;
  }

  private updateTimeWindows(counter: RequestCounter): void {
    const now = Date.now();
    const currentMinute = Math.floor(now / 60000);
    const currentHour = Math.floor(now / 3600000);
    const currentDay = Math.floor(now / 86400000);

    // Reset counters if time window changed
    if (counter.minute !== currentMinute) {
      counter.minute = currentMinute;
      counter.requests = 0;
      counter.tokens = 0;
      counter.cost = 0;
    }

    if (counter.hour !== currentHour) {
      counter.hour = currentHour;
    }

    if (counter.day !== currentDay) {
      counter.day = currentDay;
    }
  }

  private createRateLimitResult(
    allowed: boolean,
    remaining: number,
    counter: RequestCounter,
    message: string
  ): RateLimitResult {
    const nextMinute = (counter.minute + 1) * 60000;

    return {
      allowed,
      remainingRequests: Math.max(0, remaining),
      resetTime: nextMinute,
      message,
      retryAfter: allowed ? undefined : Math.max(1, Math.ceil((nextMinute - Date.now()) / 1000))
    };
  }

  private async checkBudgetLimits(): Promise<RateLimitResult> {
    const todayCost = await this.costTracker.getTodaysCost();

    if (todayCost >= this.BUDGET_LIMITS.daily) {
      return {
        allowed: false,
        remainingRequests: 0,
        resetTime: this.getNextDayTimestamp(),
        message: `Daily budget limit of $${this.BUDGET_LIMITS.daily} reached`,
        quotaExceeded: true
      };
    }

    return {
      allowed: true,
      remainingRequests: 0,
      resetTime: 0,
      message: 'Budget check passed'
    };
  }

  private async checkTokenLimits(): Promise<RateLimitResult> {
    const monthlyTokens = await this.costTracker.getMonthlyTokens();
    const geminiTokens = monthlyTokens.gemini || 0;
    const limit = this.API_LIMITS.gemini.tokensPerMonth || 2000000;

    if (geminiTokens >= limit) {
      return {
        allowed: false,
        remainingRequests: 0,
        resetTime: this.getNextMonthTimestamp(),
        message: `Monthly token limit of ${limit} reached`,
        quotaExceeded: true
      };
    }

    return {
      allowed: true,
      remainingRequests: 0,
      resetTime: 0,
      message: 'Token limit check passed'
    };
  }

  private calculateCost(apiType: 'gemini' | 'search', tokensUsed: number): number {
    const limits = this.API_LIMITS[apiType];

    if (apiType === 'gemini') {
      return (tokensUsed * (limits.costPerToken || 0)) + (limits.costPerRequest || 0);
    } else {
      return limits.costPerRequest || 0.01;
    }
  }

  private getCurrentUsage(apiType: string): { requests: number; tokens: number; cost: number } {
    const usage = { requests: 0, tokens: 0, cost: 0 };

    for (const [key, counter] of this.requestCounters.entries()) {
      if (key.startsWith(apiType)) {
        usage.requests += counter.requests;
        usage.tokens += counter.tokens;
        usage.cost += counter.cost;
      }
    }

    return usage;
  }

  private async getHourlyRequestCount(apiType: string, userId?: string): Promise<number> {
    return this.storage.getHourlyRequestCount(apiType, userId);
  }

  private async getDailyRequestCount(apiType: string, userId?: string): Promise<number> {
    return this.storage.getDailyRequestCount(apiType, userId);
  }

  private async checkQuotaWarnings(): Promise<void> {
    const status = await this.getQuotaStatus();

    // Check daily budget warnings
    for (const threshold of this.BUDGET_LIMITS.warningThresholds) {
      const warningKey = `budget_${threshold}`;

      if (status.budget.percentage >= threshold * 100 && !this.quotaWarningsSent.has(warningKey)) {
        const alert: CostAlert = {
          type: threshold >= 0.95 ? 'critical' : 'warning',
          percentage: status.budget.percentage,
          currentCost: status.budget.used,
          limit: status.budget.limit,
          timestamp: new Date(),
          apiType: 'total'
        };

        await this.sendAlert(alert);
        this.quotaWarningsSent.add(warningKey);
      }
    }

    // Check API-specific warnings
    this.checkAPIWarnings('gemini', status.geminiApi.percentage);
    this.checkAPIWarnings('search', status.searchApi.percentage);
  }

  private checkAPIWarnings(apiType: 'gemini' | 'search', percentage: number): void {
    const threshold = 80; // 80% of API limit
    const warningKey = `${apiType}_${threshold}`;

    if (percentage >= threshold && !this.quotaWarningsSent.has(warningKey)) {
      const alert: CostAlert = {
        type: percentage >= 95 ? 'critical' : 'warning',
        percentage,
        currentCost: 0, // Would need to calculate API-specific cost
        limit: 0,
        timestamp: new Date(),
        apiType
      };

      this.sendAlert(alert);
      this.quotaWarningsSent.add(warningKey);
    }
  }

  private async sendAlert(alert: CostAlert): Promise<void> {
    this.logger.warn('Quota alert triggered', {
      type: alert.type,
      percentage: alert.percentage.toFixed(1),
      apiType: alert.apiType
    });

    // Notify registered callbacks
    this.alertCallbacks.forEach(callback => {
      try {
        callback(alert);
      } catch (error) {
        this.logger.error('Alert callback failed', { error });
      }
    });
  }

  private startQuotaMonitoring(): void {
    // Reset daily counters at midnight
    setInterval(() => {
      const now = new Date();
      if (now.getHours() === 0 && now.getMinutes() === 0) {
        this.resetDailyCounters();
      }
    }, 60000); // Check every minute

    // Clear warning flags daily
    setInterval(() => {
      this.quotaWarningsSent.clear();
    }, 24 * 60 * 60 * 1000); // Every 24 hours
  }

  private resetDailyCounters(): void {
    this.logger.info('Resetting daily quota counters');
    this.quotaWarningsSent.clear();
    // Additional daily reset logic would go here
  }

  private async loadPersistedData(): Promise<void> {
    try {
      // Load any persisted quota data
      await this.storage.initialize();
    } catch (error) {
      this.logger.error('Failed to load persisted quota data', { error });
    }
  }

  private getNextDayTimestamp(): number {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    return tomorrow.getTime();
  }

  private getNextMonthTimestamp(): number {
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    nextMonth.setDate(1);
    nextMonth.setHours(0, 0, 0, 0);
    return nextMonth.getTime();
  }

  private getReportPeriod(period: 'day' | 'week' | 'month'): [Date, Date] {
    const endDate = new Date();
    const startDate = new Date();

    switch (period) {
      case 'day':
        startDate.setDate(startDate.getDate() - 1);
        break;
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(startDate.getMonth() - 1);
        break;
    }

    return [startDate, endDate];
  }

  private calculateProjectedCost(currentCost: number, period: 'day' | 'week' | 'month'): number {
    const now = new Date();
    let totalPeriodDays: number;
    let elapsedDays: number;

    switch (period) {
      case 'day':
        totalPeriodDays = 1;
        elapsedDays = (now.getHours() * 60 + now.getMinutes()) / (24 * 60);
        break;
      case 'week':
        totalPeriodDays = 7;
        elapsedDays = (now.getDay() * 24 + now.getHours()) / 24;
        break;
      case 'month':
        totalPeriodDays = 30; // Approximate
        elapsedDays = now.getDate() - 1 + (now.getHours() / 24);
        break;
    }

    return elapsedDays > 0 ? (currentCost / elapsedDays) * totalPeriodDays : currentCost;
  }

  private async calculateEfficiencyMetrics(startDate: Date, endDate: Date): Promise<any> {
    // This would calculate actual efficiency metrics based on usage data
    return {
      cacheHitRate: 0.65, // Would be calculated from actual cache data
      averageTokensPerRequest: 250,
      costPerSuccessfulVerification: 0.025
    };
  }

  private generateCostOptimizationRecommendations(
    geminiStats: ApiUsageStats,
    searchStats: ApiUsageStats,
    efficiency: any
  ): string[] {
    const recommendations: string[] = [];

    if (efficiency.cacheHitRate < 0.6) {
      recommendations.push('Improve caching strategy to reduce API calls');
    }

    if (efficiency.averageTokensPerRequest > 300) {
      recommendations.push('Optimize prompts to reduce token usage');
    }

    if (geminiStats.cost > searchStats.cost * 2) {
      recommendations.push('Consider optimizing Gemini API usage as it accounts for majority of costs');
    }

    if (efficiency.costPerSuccessfulVerification > 0.05) {
      recommendations.push('Review verification workflow to improve cost efficiency');
    }

    return recommendations;
  }
}

/**
 * Cost tracking utility
 */
class CostTracker {
  private dailyCosts: Map<string, number> = new Map();
  private monthlyCosts: Map<string, number> = new Map();
  private monthlyTokens: Map<string, { gemini: number; search: number }> = new Map();

  async recordUsage(usage: {
    apiType: string;
    tokens: number;
    cost: number;
    successful: boolean;
    responseTime: number;
    timestamp: number;
    userId?: string;
  }): Promise<void> {
    const today = this.getTodayKey();
    const month = this.getMonthKey();

    // Update daily costs
    const currentDailyCost = this.dailyCosts.get(today) || 0;
    this.dailyCosts.set(today, currentDailyCost + usage.cost);

    // Update monthly costs
    const currentMonthlyCost = this.monthlyCosts.get(month) || 0;
    this.monthlyCosts.set(month, currentMonthlyCost + usage.cost);

    // Update monthly tokens
    const currentTokens = this.monthlyTokens.get(month) || { gemini: 0, search: 0 };
    if (usage.apiType === 'gemini') {
      currentTokens.gemini += usage.tokens;
    } else {
      currentTokens.search += usage.tokens;
    }
    this.monthlyTokens.set(month, currentTokens);
  }

  async getTodaysCost(): Promise<number> {
    const today = this.getTodayKey();
    return this.dailyCosts.get(today) || 0;
  }

  async getMonthlyCost(): Promise<number> {
    const month = this.getMonthKey();
    return this.monthlyCosts.get(month) || 0;
  }

  async getMonthlyTokens(): Promise<{ gemini: number; search: number }> {
    const month = this.getMonthKey();
    return this.monthlyTokens.get(month) || { gemini: 0, search: 0 };
  }

  async getUsageStats(apiType: string, startDate: Date, endDate: Date): Promise<ApiUsageStats> {
    // This would query actual usage data from storage
    return {
      requests: 150,
      tokens: apiType === 'gemini' ? 37500 : undefined,
      cost: 1.25,
      errors: 3,
      averageResponseTime: 2500,
      peakRequestsPerMinute: 25
    };
  }

  private getTodayKey(): string {
    return new Date().toISOString().split('T')[0];
  }

  private getMonthKey(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}

/**
 * Quota storage interface
 */
class QuotaStorage {
  private storageKey = 'truthtab_quota_data';

  async initialize(): Promise<void> {
    // Initialize storage connection
  }

  async recordUsage(apiType: string, usage: any): Promise<void> {
    try {
      const data = await this.loadData();
      const today = new Date().toISOString().split('T')[0];

      if (!data[today]) {
        data[today] = { gemini: [], search: [] };
      }

      data[today][apiType].push(usage);

      await this.saveData(data);
    } catch (error) {
      console.error('Failed to record usage in storage', error);
    }
  }

  async getHourlyRequestCount(apiType: string, userId?: string): Promise<number> {
    try {
      const data = await this.loadData();
      const today = new Date().toISOString().split('T')[0];
      const currentHour = new Date().getHours();

      if (!data[today] || !data[today][apiType]) {
        return 0;
      }

      return data[today][apiType].filter((usage: any) => {
        const usageHour = new Date(usage.timestamp).getHours();
        return usageHour === currentHour;
      }).length;
    } catch (error) {
      return 0;
    }
  }

  async getDailyRequestCount(apiType: string, userId?: string): Promise<number> {
    try {
      const data = await this.loadData();
      const today = new Date().toISOString().split('T')[0];

      if (!data[today] || !data[today][apiType]) {
        return 0;
      }

      return data[today][apiType].length;
    } catch (error) {
      return 0;
    }
  }

  async clearUsageData(): Promise<void> {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        await chrome.storage.local.remove(this.storageKey);
      } else {
        localStorage.removeItem(this.storageKey);
      }
    } catch (error) {
      console.error('Failed to clear usage data', error);
    }
  }

  private async loadData(): Promise<any> {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        const result = await chrome.storage.local.get(this.storageKey);
        return result[this.storageKey] || {};
      } else {
        const data = localStorage.getItem(this.storageKey);
        return data ? JSON.parse(data) : {};
      }
    } catch (error) {
      return {};
    }
  }

  private async saveData(data: any): Promise<void> {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        await chrome.storage.local.set({ [this.storageKey]: data });
      } else {
        localStorage.setItem(this.storageKey, JSON.stringify(data));
      }
    } catch (error) {
      console.error('Failed to save quota data', error);
    }
  }
}

// Export singleton instance
export const rateLimitManager = new RateLimitManager();