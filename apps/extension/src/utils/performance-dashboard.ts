export interface PerformanceDashboardConfig {
  refreshInterval: number;
  historyRetentionDays: number;
  alertThresholds: {
    responseTime: number;
    memoryUsage: number;
    errorRate: number;
    apiQuotaUsage: number;
  };
  enableRealTimeAlerts: boolean;
  enableDataExport: boolean;
}

export interface DashboardMetrics {
  responseTime: {
    current: number;
    average24h: number;
    p95: number;
    trend: 'improving' | 'degrading' | 'stable';
  };
  memoryUsage: {
    current: number;
    peak24h: number;
    leaksDetected: number;
    cleanupActions: number;
  };
  apiQuota: {
    geminiUsage: number;
    searchUsage: number;
    dailyBudgetUsed: number;
    costProjection: number;
  };
  errorMetrics: {
    errorRate: number;
    recoveryRate: number;
    circuitBreakerTrips: number;
    userImpactScore: number;
  };
  userExperience: {
    satisfactionScore: number;
    bounceRate: number;
    averageSessionDuration: number;
    featureUsageRate: number;
  };
  systemHealth: {
    overallScore: number;
    componentStatus: Record<string, 'healthy' | 'warning' | 'critical'>;
    lastHealthCheck: Date;
  };
}

export interface PerformanceAlert {
  id: string;
  timestamp: Date;
  severity: 'info' | 'warning' | 'critical';
  metric: string;
  threshold: number;
  actualValue: number;
  message: string;
  actionRequired: boolean;
  resolved: boolean;
}

export interface DashboardVisualization {
  type: 'line' | 'bar' | 'gauge' | 'heatmap' | 'scatter';
  title: string;
  data: any[];
  config: Record<string, any>;
  timeRange: string;
  refreshRate: number;
}

export class PerformanceDashboard {
  private config: PerformanceDashboardConfig;
  private metrics: DashboardMetrics | null = null;
  private alerts: PerformanceAlert[] = [];
  private metricsHistory: Array<{ timestamp: Date; metrics: DashboardMetrics }> = [];
  private refreshTimer: NodeJS.Timeout | null = null;
  private eventListeners: Array<{ event: string; callback: Function }> = [];

  private readonly defaultConfig: PerformanceDashboardConfig = {
    refreshInterval: 30000,
    historyRetentionDays: 7,
    alertThresholds: {
      responseTime: 5000,
      memoryUsage: 25 * 1024 * 1024,
      errorRate: 0.05,
      apiQuotaUsage: 0.8
    },
    enableRealTimeAlerts: true,
    enableDataExport: true
  };

  constructor(config?: Partial<PerformanceDashboardConfig>) {
    this.config = { ...this.defaultConfig, ...config };
    this.initializeDashboard();
  }

  private async initializeDashboard(): Promise<void> {
    await this.loadHistoricalData();
    await this.startRealTimeMonitoring();
    this.setupEventListeners();
  }

  async getCurrentMetrics(): Promise<DashboardMetrics> {
    const responseTimeOptimizer = (window as any).truthTabPerformance?.responseTimeOptimizer;
    const memoryProfiler = (window as any).truthTabPerformance?.memoryProfiler;
    const rateLimitManager = (window as any).truthTabPerformance?.rateLimitManager;
    const errorHandler = (window as any).truthTabPerformance?.gracefulErrorHandler;

    const responseTimeMetrics = responseTimeOptimizer ?
      await responseTimeOptimizer.getPerformanceMetrics() : this.getDefaultResponseTimeMetrics();

    const memoryMetrics = memoryProfiler ?
      memoryProfiler.getCurrentMemoryUsage() : this.getDefaultMemoryMetrics();

    const quotaMetrics = rateLimitManager ?
      await rateLimitManager.getQuotaStatus() : this.getDefaultQuotaMetrics();

    const errorMetrics = errorHandler ?
      errorHandler.getErrorStatistics() : this.getDefaultErrorMetrics();

    const userExperienceMetrics = await this.calculateUserExperienceMetrics();
    const systemHealthMetrics = await this.calculateSystemHealthMetrics();

    this.metrics = {
      responseTime: {
        current: responseTimeMetrics.averageResponseTime || 0,
        average24h: this.calculateAverage24h('responseTime'),
        p95: responseTimeMetrics.p95ResponseTime || 0,
        trend: this.calculateTrend('responseTime')
      },
      memoryUsage: {
        current: memoryMetrics.usedJSHeapSize || 0,
        peak24h: this.calculatePeak24h('memoryUsage'),
        leaksDetected: memoryMetrics.leaksDetected || 0,
        cleanupActions: memoryMetrics.cleanupActions || 0
      },
      apiQuota: {
        geminiUsage: quotaMetrics.gemini?.usage || 0,
        searchUsage: quotaMetrics.search?.usage || 0,
        dailyBudgetUsed: quotaMetrics.dailyBudgetUsed || 0,
        costProjection: quotaMetrics.costProjection || 0
      },
      errorMetrics: {
        errorRate: errorMetrics.errorRate || 0,
        recoveryRate: errorMetrics.recoveryRate || 0,
        circuitBreakerTrips: errorMetrics.circuitBreakerTrips || 0,
        userImpactScore: errorMetrics.userImpactScore || 0
      },
      userExperience: userExperienceMetrics,
      systemHealth: systemHealthMetrics
    };

    await this.checkAlertThresholds(this.metrics);
    this.storeMetricsHistory(this.metrics);

    return this.metrics;
  }

  private getDefaultResponseTimeMetrics() {
    return { averageResponseTime: 0, p95ResponseTime: 0, cacheHitRate: 0 };
  }

  private getDefaultMemoryMetrics() {
    return { usedJSHeapSize: 0, leaksDetected: 0, cleanupActions: 0 };
  }

  private getDefaultQuotaMetrics() {
    return {
      gemini: { usage: 0 },
      search: { usage: 0 },
      dailyBudgetUsed: 0,
      costProjection: 0
    };
  }

  private getDefaultErrorMetrics() {
    return {
      errorRate: 0,
      recoveryRate: 0,
      circuitBreakerTrips: 0,
      userImpactScore: 0
    };
  }

  private async calculateUserExperienceMetrics() {
    const sessionData = await this.getSessionData();
    const usageData = await this.getUsageData();

    return {
      satisfactionScore: this.calculateSatisfactionScore(sessionData),
      bounceRate: this.calculateBounceRate(sessionData),
      averageSessionDuration: this.calculateAverageSessionDuration(sessionData),
      featureUsageRate: this.calculateFeatureUsageRate(usageData)
    };
  }

  private async calculateSystemHealthMetrics() {
    const componentStatuses = {
      'response-optimizer': await this.checkComponentHealth('response-optimizer'),
      'memory-profiler': await this.checkComponentHealth('memory-profiler'),
      'rate-limiter': await this.checkComponentHealth('rate-limiter'),
      'error-handler': await this.checkComponentHealth('error-handler'),
      'cache-system': await this.checkComponentHealth('cache-system')
    };

    const healthyComponents = Object.values(componentStatuses).filter(status => status === 'healthy').length;
    const totalComponents = Object.keys(componentStatuses).length;
    const overallScore = (healthyComponents / totalComponents) * 100;

    return {
      overallScore,
      componentStatus: componentStatuses,
      lastHealthCheck: new Date()
    };
  }

  private async checkComponentHealth(component: string): Promise<'healthy' | 'warning' | 'critical'> {
    try {
      switch (component) {
        case 'response-optimizer':
          const responseTime = this.metrics?.responseTime.current || 0;
          return responseTime < this.config.alertThresholds.responseTime ? 'healthy' : 'warning';

        case 'memory-profiler':
          const memoryUsage = this.metrics?.memoryUsage.current || 0;
          return memoryUsage < this.config.alertThresholds.memoryUsage ? 'healthy' : 'warning';

        case 'rate-limiter':
          const quotaUsage = this.metrics?.apiQuota.dailyBudgetUsed || 0;
          return quotaUsage < this.config.alertThresholds.apiQuotaUsage ? 'healthy' : 'warning';

        case 'error-handler':
          const errorRate = this.metrics?.errorMetrics.errorRate || 0;
          return errorRate < this.config.alertThresholds.errorRate ? 'healthy' : 'critical';

        default:
          return 'healthy';
      }
    } catch (error) {
      return 'critical';
    }
  }

  private calculateAverage24h(metric: string): number {
    const last24h = this.metricsHistory.filter(
      entry => Date.now() - entry.timestamp.getTime() < 24 * 60 * 60 * 1000
    );

    if (last24h.length === 0) return 0;

    const sum = last24h.reduce((acc, entry) => {
      switch (metric) {
        case 'responseTime':
          return acc + entry.metrics.responseTime.current;
        case 'memoryUsage':
          return acc + entry.metrics.memoryUsage.current;
        default:
          return acc;
      }
    }, 0);

    return sum / last24h.length;
  }

  private calculatePeak24h(metric: string): number {
    const last24h = this.metricsHistory.filter(
      entry => Date.now() - entry.timestamp.getTime() < 24 * 60 * 60 * 1000
    );

    if (last24h.length === 0) return 0;

    return Math.max(...last24h.map(entry => {
      switch (metric) {
        case 'memoryUsage':
          return entry.metrics.memoryUsage.current;
        default:
          return 0;
      }
    }));
  }

  private calculateTrend(metric: string): 'improving' | 'degrading' | 'stable' {
    const recentEntries = this.metricsHistory.slice(-10);
    if (recentEntries.length < 5) return 'stable';

    const firstHalf = recentEntries.slice(0, Math.floor(recentEntries.length / 2));
    const secondHalf = recentEntries.slice(Math.floor(recentEntries.length / 2));

    const firstHalfAvg = firstHalf.reduce((acc, entry) => {
      switch (metric) {
        case 'responseTime':
          return acc + entry.metrics.responseTime.current;
        default:
          return acc;
      }
    }, 0) / firstHalf.length;

    const secondHalfAvg = secondHalf.reduce((acc, entry) => {
      switch (metric) {
        case 'responseTime':
          return acc + entry.metrics.responseTime.current;
        default:
          return acc;
      }
    }, 0) / secondHalf.length;

    const threshold = firstHalfAvg * 0.1;

    if (secondHalfAvg < firstHalfAvg - threshold) return 'improving';
    if (secondHalfAvg > firstHalfAvg + threshold) return 'degrading';
    return 'stable';
  }

  private async checkAlertThresholds(metrics: DashboardMetrics): Promise<void> {
    if (!this.config.enableRealTimeAlerts) return;

    const checks = [
      {
        metric: 'responseTime',
        value: metrics.responseTime.current,
        threshold: this.config.alertThresholds.responseTime,
        message: `Response time ${metrics.responseTime.current}ms exceeds threshold`
      },
      {
        metric: 'memoryUsage',
        value: metrics.memoryUsage.current,
        threshold: this.config.alertThresholds.memoryUsage,
        message: `Memory usage ${(metrics.memoryUsage.current / 1024 / 1024).toFixed(1)}MB exceeds threshold`
      },
      {
        metric: 'errorRate',
        value: metrics.errorMetrics.errorRate,
        threshold: this.config.alertThresholds.errorRate,
        message: `Error rate ${(metrics.errorMetrics.errorRate * 100).toFixed(1)}% exceeds threshold`
      },
      {
        metric: 'apiQuotaUsage',
        value: metrics.apiQuota.dailyBudgetUsed,
        threshold: this.config.alertThresholds.apiQuotaUsage,
        message: `API quota usage ${(metrics.apiQuota.dailyBudgetUsed * 100).toFixed(1)}% exceeds threshold`
      }
    ];

    for (const check of checks) {
      if (check.value > check.threshold) {
        await this.createAlert({
          metric: check.metric,
          threshold: check.threshold,
          actualValue: check.value,
          message: check.message,
          severity: this.determineSeverity(check.value, check.threshold),
          actionRequired: true
        });
      }
    }
  }

  private determineSeverity(value: number, threshold: number): 'info' | 'warning' | 'critical' {
    const ratio = value / threshold;
    if (ratio >= 2) return 'critical';
    if (ratio >= 1.5) return 'warning';
    return 'info';
  }

  private async createAlert(alertData: {
    metric: string;
    threshold: number;
    actualValue: number;
    message: string;
    severity: 'info' | 'warning' | 'critical';
    actionRequired: boolean;
  }): Promise<void> {
    const alert: PerformanceAlert = {
      id: this.generateAlertId(),
      timestamp: new Date(),
      ...alertData,
      resolved: false
    };

    this.alerts.unshift(alert);
    this.alerts = this.alerts.slice(0, 100);

    this.triggerEvent('alert-created', alert);

    if (alert.severity === 'critical') {
      await this.sendCriticalAlert(alert);
    }
  }

  async getVisualizationData(timeRange: string = '24h'): Promise<DashboardVisualization[]> {
    const filteredHistory = this.filterHistoryByTimeRange(timeRange);

    return [
      {
        type: 'line',
        title: 'Response Time Trend',
        data: filteredHistory.map(entry => ({
          timestamp: entry.timestamp,
          value: entry.metrics.responseTime.current
        })),
        config: { yAxisLabel: 'Response Time (ms)', color: '#3B82F6' },
        timeRange,
        refreshRate: this.config.refreshInterval
      },
      {
        type: 'gauge',
        title: 'Memory Usage',
        data: [{
          current: this.metrics?.memoryUsage.current || 0,
          max: this.config.alertThresholds.memoryUsage,
          percentage: ((this.metrics?.memoryUsage.current || 0) / this.config.alertThresholds.memoryUsage) * 100
        }],
        config: { unit: 'MB', color: '#10B981' },
        timeRange: 'current',
        refreshRate: this.config.refreshInterval
      },
      {
        type: 'bar',
        title: 'API Quota Usage',
        data: [
          { name: 'Gemini API', usage: this.metrics?.apiQuota.geminiUsage || 0 },
          { name: 'Search API', usage: this.metrics?.apiQuota.searchUsage || 0 }
        ],
        config: { yAxisLabel: 'Usage %', colors: ['#8B5CF6', '#F59E0B'] },
        timeRange: 'daily',
        refreshRate: this.config.refreshInterval
      },
      {
        type: 'heatmap',
        title: 'System Health',
        data: Object.entries(this.metrics?.systemHealth.componentStatus || {}).map(([component, status]) => ({
          component,
          status,
          value: status === 'healthy' ? 1 : status === 'warning' ? 0.5 : 0
        })),
        config: { colorScale: ['#EF4444', '#F59E0B', '#10B981'] },
        timeRange: 'current',
        refreshRate: this.config.refreshInterval
      }
    ];
  }

  async exportPerformanceData(format: 'json' | 'csv' = 'json'): Promise<string> {
    if (!this.config.enableDataExport) {
      throw new Error('Data export is disabled in configuration');
    }

    const exportData = {
      generatedAt: new Date(),
      timeRange: `${this.config.historyRetentionDays} days`,
      currentMetrics: this.metrics,
      historicalMetrics: this.metricsHistory,
      alerts: this.alerts,
      configuration: this.config
    };

    if (format === 'csv') {
      return this.convertToCSV(exportData);
    }

    return JSON.stringify(exportData, null, 2);
  }

  private convertToCSV(data: any): string {
    const csvRows = ['timestamp,responseTime,memoryUsage,errorRate,apiQuotaUsage'];

    for (const entry of data.historicalMetrics) {
      csvRows.push([
        entry.timestamp.toISOString(),
        entry.metrics.responseTime.current,
        entry.metrics.memoryUsage.current,
        entry.metrics.errorMetrics.errorRate,
        entry.metrics.apiQuota.dailyBudgetUsed
      ].join(','));
    }

    return csvRows.join('\n');
  }

  private async startRealTimeMonitoring(): Promise<void> {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }

    this.refreshTimer = setInterval(async () => {
      try {
        await this.getCurrentMetrics();
        this.triggerEvent('metrics-updated', this.metrics);
      } catch (error) {
        console.error('Error updating dashboard metrics:', error);
      }
    }, this.config.refreshInterval);

    await this.getCurrentMetrics();
  }

  private async loadHistoricalData(): Promise<void> {
    try {
      const stored = localStorage.getItem('truthtab-performance-history');
      if (stored) {
        const parsed = JSON.parse(stored);
        this.metricsHistory = parsed.map((entry: any) => ({
          ...entry,
          timestamp: new Date(entry.timestamp)
        }));

        this.cleanupOldData();
      }
    } catch (error) {
      console.error('Error loading historical data:', error);
      this.metricsHistory = [];
    }
  }

  private storeMetricsHistory(metrics: DashboardMetrics): void {
    this.metricsHistory.push({
      timestamp: new Date(),
      metrics: { ...metrics }
    });

    this.cleanupOldData();

    try {
      localStorage.setItem('truthtab-performance-history', JSON.stringify(this.metricsHistory));
    } catch (error) {
      console.error('Error storing metrics history:', error);
    }
  }

  private cleanupOldData(): void {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.config.historyRetentionDays);

    this.metricsHistory = this.metricsHistory.filter(
      entry => entry.timestamp > cutoffDate
    );

    this.alerts = this.alerts.filter(
      alert => alert.timestamp > cutoffDate
    );
  }

  private filterHistoryByTimeRange(timeRange: string) {
    const now = Date.now();
    const ranges = {
      '1h': 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000
    };

    const duration = ranges[timeRange as keyof typeof ranges] || ranges['24h'];
    return this.metricsHistory.filter(
      entry => now - entry.timestamp.getTime() < duration
    );
  }

  private setupEventListeners(): void {
    this.addEventListener('performance-threshold-changed', (newThresholds) => {
      this.config.alertThresholds = { ...this.config.alertThresholds, ...newThresholds };
    });

    this.addEventListener('component-status-changed', async (componentData) => {
      if (this.metrics) {
        await this.getCurrentMetrics();
      }
    });
  }

  addEventListener(event: string, callback: Function): void {
    this.eventListeners.push({ event, callback });
  }

  removeEventListener(event: string, callback: Function): void {
    this.eventListeners = this.eventListeners.filter(
      listener => listener.event !== event || listener.callback !== callback
    );
  }

  private triggerEvent(event: string, data: any): void {
    this.eventListeners
      .filter(listener => listener.event === event)
      .forEach(listener => {
        try {
          listener.callback(data);
        } catch (error) {
          console.error(`Error in event listener for ${event}:`, error);
        }
      });
  }

  private generateAlertId(): string {
    return `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private async getSessionData() {
    return {
      totalSessions: 100,
      completedSessions: 85,
      averageDuration: 180000,
      bounces: 15
    };
  }

  private async getUsageData() {
    return {
      factChecksPerformed: 50,
      cacheHits: 30,
      userInteractions: 200
    };
  }

  private calculateSatisfactionScore(sessionData: any): number {
    return (sessionData.completedSessions / sessionData.totalSessions) * 100;
  }

  private calculateBounceRate(sessionData: any): number {
    return (sessionData.bounces / sessionData.totalSessions) * 100;
  }

  private calculateAverageSessionDuration(sessionData: any): number {
    return sessionData.averageDuration;
  }

  private calculateFeatureUsageRate(usageData: any): number {
    return (usageData.factChecksPerformed / usageData.userInteractions) * 100;
  }

  private async sendCriticalAlert(alert: PerformanceAlert): Promise<void> {
    console.error('CRITICAL PERFORMANCE ALERT:', alert);

    this.triggerEvent('critical-alert', alert);
  }

  async stop(): Promise<void> {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
    this.eventListeners = [];
  }

  getAlerts(severity?: 'info' | 'warning' | 'critical'): PerformanceAlert[] {
    if (severity) {
      return this.alerts.filter(alert => alert.severity === severity);
    }
    return [...this.alerts];
  }

  async resolveAlert(alertId: string): Promise<boolean> {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.resolved = true;
      this.triggerEvent('alert-resolved', alert);
      return true;
    }
    return false;
  }

  getSystemHealthScore(): number {
    return this.metrics?.systemHealth.overallScore || 0;
  }

  async generatePerformanceReport(): Promise<string> {
    const metrics = await this.getCurrentMetrics();
    const visualizations = await this.getVisualizationData('24h');

    return `
# TruthTab Performance Report
Generated: ${new Date().toISOString()}

## Current Performance Status
- Overall Health Score: ${metrics.systemHealth.overallScore.toFixed(1)}%
- Response Time: ${metrics.responseTime.current}ms (Target: <${this.config.alertThresholds.responseTime}ms)
- Memory Usage: ${(metrics.memoryUsage.current / 1024 / 1024).toFixed(1)}MB (Limit: ${this.config.alertThresholds.memoryUsage / 1024 / 1024}MB)
- Error Rate: ${(metrics.errorMetrics.errorRate * 100).toFixed(2)}%
- API Quota Used: ${(metrics.apiQuota.dailyBudgetUsed * 100).toFixed(1)}%

## Key Insights
- Response Time Trend: ${metrics.responseTime.trend}
- Memory Leaks Detected: ${metrics.memoryUsage.leaksDetected}
- User Satisfaction: ${metrics.userExperience.satisfactionScore.toFixed(1)}%
- System Recovery Rate: ${(metrics.errorMetrics.recoveryRate * 100).toFixed(1)}%

## Active Alerts
${this.alerts.filter(a => !a.resolved).map(alert =>
  `- [${alert.severity.toUpperCase()}] ${alert.message}`
).join('\n') || 'No active alerts'}

## Recommendations
${this.generateRecommendations(metrics)}
    `.trim();
  }

  private generateRecommendations(metrics: DashboardMetrics): string {
    const recommendations = [];

    if (metrics.responseTime.current > this.config.alertThresholds.responseTime * 0.8) {
      recommendations.push('- Consider optimizing API cache TTL or implementing more aggressive caching');
    }

    if (metrics.memoryUsage.current > this.config.alertThresholds.memoryUsage * 0.8) {
      recommendations.push('- Review memory usage patterns and implement more frequent cleanup');
    }

    if (metrics.errorMetrics.errorRate > this.config.alertThresholds.errorRate * 0.5) {
      recommendations.push('- Investigate error patterns and strengthen error handling mechanisms');
    }

    if (metrics.userExperience.satisfactionScore < 80) {
      recommendations.push('- Focus on improving user experience and reducing interaction friction');
    }

    return recommendations.length > 0 ? recommendations.join('\n') : '- System is performing well, continue monitoring';
  }
}

if (typeof window !== 'undefined') {
  window.truthTabPerformance = window.truthTabPerformance || {};
  window.truthTabPerformance.dashboard = new PerformanceDashboard();
}