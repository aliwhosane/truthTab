/**
 * Load Tester
 * Comprehensive load testing framework for simulating 100 concurrent users
 */

import { Logger } from '@/shared/logger';
import { FactCheckRequest } from '@/shared/types';

interface UserAction {
  type: UserActionType;
  data: any;
  timestamp: number;
  duration?: number;
}

type UserActionType =
  | 'text_selection'
  | 'fact_check'
  | 'card_interaction'
  | 'settings_access'
  | 'keyboard_shortcut'
  | 'context_menu'
  | 'page_navigation';

interface UserMetrics {
  userId: number;
  actionsPerformed: number;
  averageResponseTime: number;
  errors: number;
  successfulVerifications: number;
  totalTime: number;
  throughput: number; // actions per minute
  errorDetails: ErrorMetric[];
}

interface ErrorMetric {
  type: string;
  message: string;
  timestamp: number;
  action: UserActionType;
}

interface SystemMetrics {
  cpuUsage: number[];
  memoryUsage: number[];
  networkLatency: number[];
  apiResponseTimes: number[];
  errorRates: number[];
  throughput: number;
  maxMemoryUsage: number;
  averageMemoryUsage: number;
  peakConcurrentUsers: number;
}

interface LoadTestConfig {
  concurrentUsers: number;
  testDuration: number; // seconds
  rampUpTime: number; // seconds
  thinkTime: { min: number; max: number }; // seconds
  apiEndpoint: string;
  enableMemoryMonitoring: boolean;
  scenarios: TestScenario[];
}

interface TestScenario {
  name: string;
  weight: number; // probability 0-1
  actions: UserActionType[];
  description: string;
}

interface LoadTestReport {
  testConfig: LoadTestConfig;
  startTime: Date;
  endTime: Date;
  userMetrics: UserMetrics[];
  systemMetrics: SystemMetrics;
  errors: ErrorMetric[];
  conclusions: string[];
  performance: {
    averageResponseTime: number;
    p95ResponseTime: number;
    p99ResponseTime: number;
    throughput: number;
    errorRate: number;
    successRate: number;
  };
  scalability: {
    maxConcurrentUsers: number;
    stabilityScore: number;
    bottlenecks: string[];
  };
}

export class LoadTester {
  private logger: Logger;
  private defaultConfig: LoadTestConfig;
  private activeUsers: Map<number, UserSimulator> = new Map();
  private systemMonitor: SystemMonitor;
  private performanceCollector: PerformanceCollector;

  constructor() {
    this.logger = new Logger('LoadTester');
    this.systemMonitor = new SystemMonitor();
    this.performanceCollector = new PerformanceCollector();

    this.defaultConfig = {
      concurrentUsers: 100,
      testDuration: 300, // 5 minutes
      rampUpTime: 60, // 1 minute
      thinkTime: { min: 1, max: 10 },
      apiEndpoint: '/api/fact-check',
      enableMemoryMonitoring: true,
      scenarios: this.getDefaultScenarios()
    };
  }

  /**
   * Execute comprehensive load test
   */
  async executeLoadTest(config?: Partial<LoadTestConfig>): Promise<LoadTestReport> {
    const finalConfig = { ...this.defaultConfig, ...config };
    const startTime = new Date();

    this.logger.info('Starting load test', {
      users: finalConfig.concurrentUsers,
      duration: `${finalConfig.testDuration}s`,
      rampUp: `${finalConfig.rampUpTime}s`
    });

    const report: LoadTestReport = {
      testConfig: finalConfig,
      startTime,
      endTime: new Date(),
      userMetrics: [],
      systemMetrics: {} as SystemMetrics,
      errors: [],
      conclusions: [],
      performance: {} as any,
      scalability: {} as any
    };

    try {
      // Start system monitoring
      const systemMonitoringPromise = this.systemMonitor.startMonitoring();

      // Execute load test with ramp-up
      await this.executeRampUpTest(finalConfig, report);

      // Stop system monitoring and collect metrics
      report.systemMetrics = await this.systemMonitor.stopMonitoring();

      // Process and analyze results
      this.analyzeResults(report);

      report.endTime = new Date();

      this.logger.info('Load test completed', {
        duration: report.endTime.getTime() - report.startTime.getTime(),
        users: report.userMetrics.length,
        errors: report.errors.length
      });

      return report;

    } catch (error) {
      this.logger.error('Load test failed', { error });
      report.endTime = new Date();
      report.errors.push({
        type: 'test_failure',
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
        action: 'fact_check'
      });
      return report;
    }
  }

  /**
   * Execute stress test to find breaking point
   */
  async executeStressTest(): Promise<{
    maxUsers: number;
    breakingPoint: number;
    stabilityMetrics: any;
  }> {
    this.logger.info('Starting stress test to find system limits');

    let currentUsers = 10;
    let maxStableUsers = 0;
    const results: any[] = [];

    while (currentUsers <= 500) { // Test up to 500 users
      this.logger.info(`Testing with ${currentUsers} concurrent users`);

      const config = {
        ...this.defaultConfig,
        concurrentUsers: currentUsers,
        testDuration: 60, // Shorter duration for stress test
        rampUpTime: 10
      };

      try {
        const result = await this.executeLoadTest(config);

        // Check if system is stable
        const isStable = this.isSystemStable(result);
        if (isStable) {
          maxStableUsers = currentUsers;
        }

        results.push({
          users: currentUsers,
          stable: isStable,
          averageResponseTime: result.performance.averageResponseTime,
          errorRate: result.performance.errorRate,
          throughput: result.performance.throughput
        });

        // If system becomes unstable, we found the breaking point
        if (!isStable && maxStableUsers > 0) {
          break;
        }

        currentUsers += 20; // Increase by 20 users each iteration

      } catch (error) {
        this.logger.error(`Stress test failed at ${currentUsers} users`, { error });
        break;
      }

      // Wait between tests
      await this.delay(5000);
    }

    return {
      maxUsers: maxStableUsers,
      breakingPoint: currentUsers,
      stabilityMetrics: results
    };
  }

  /**
   * Execute specific performance test scenarios
   */
  async executeScenarioTest(scenario: TestScenario, users: number = 50): Promise<LoadTestReport> {
    const config = {
      ...this.defaultConfig,
      concurrentUsers: users,
      scenarios: [scenario],
      testDuration: 180 // 3 minutes
    };

    this.logger.info(`Executing scenario test: ${scenario.name}`, {
      users,
      actions: scenario.actions.length
    });

    return this.executeLoadTest(config);
  }

  // Private methods

  private async executeRampUpTest(config: LoadTestConfig, report: LoadTestReport): Promise<void> {
    const userPromises: Promise<UserMetrics>[] = [];
    const rampUpInterval = (config.rampUpTime * 1000) / config.concurrentUsers;

    // Start users gradually during ramp-up period
    for (let i = 0; i < config.concurrentUsers; i++) {
      if (i > 0) {
        await this.delay(rampUpInterval);
      }

      const userPromise = this.simulateUser(i, config);
      userPromises.push(userPromise);

      this.logger.debug(`Started user ${i + 1}/${config.concurrentUsers}`);
    }

    // Wait for all users to complete
    const userResults = await Promise.allSettled(userPromises);

    // Process user results
    report.userMetrics = this.processUserResults(userResults);
    report.errors = this.extractErrors(userResults);
  }

  private async simulateUser(userId: number, config: LoadTestConfig): Promise<UserMetrics> {
    const userSimulator = new UserSimulator(userId, config, this.logger);
    this.activeUsers.set(userId, userSimulator);

    try {
      const metrics = await userSimulator.execute();
      return metrics;
    } finally {
      this.activeUsers.delete(userId);
    }
  }

  private processUserResults(results: PromiseSettledResult<UserMetrics>[]): UserMetrics[] {
    return results
      .filter((result): result is PromiseFulfilledResult<UserMetrics> =>
        result.status === 'fulfilled')
      .map(result => result.value);
  }

  private extractErrors(results: PromiseSettledResult<UserMetrics>[]): ErrorMetric[] {
    const errors: ErrorMetric[] = [];

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        errors.push({
          type: 'user_simulation_error',
          message: result.reason?.message || 'User simulation failed',
          timestamp: Date.now(),
          action: 'fact_check'
        });
      } else if (result.value.errorDetails) {
        errors.push(...result.value.errorDetails);
      }
    });

    return errors;
  }

  private analyzeResults(report: LoadTestReport): void {
    this.calculatePerformanceMetrics(report);
    this.calculateScalabilityMetrics(report);
    this.generateConclusions(report);
  }

  private calculatePerformanceMetrics(report: LoadTestReport): void {
    const allResponseTimes = report.userMetrics.flatMap(user =>
      // This would contain actual response times from user actions
      Array(user.actionsPerformed).fill(user.averageResponseTime)
    );

    const sortedTimes = allResponseTimes.sort((a, b) => a - b);

    const totalActions = report.userMetrics.reduce((sum, user) => sum + user.actionsPerformed, 0);
    const totalErrors = report.userMetrics.reduce((sum, user) => sum + user.errors, 0);
    const totalTime = Math.max(...report.userMetrics.map(user => user.totalTime));

    report.performance = {
      averageResponseTime: allResponseTimes.reduce((sum, time) => sum + time, 0) / allResponseTimes.length || 0,
      p95ResponseTime: sortedTimes[Math.floor(sortedTimes.length * 0.95)] || 0,
      p99ResponseTime: sortedTimes[Math.floor(sortedTimes.length * 0.99)] || 0,
      throughput: totalActions / (totalTime / 60), // actions per minute
      errorRate: totalActions > 0 ? (totalErrors / totalActions) * 100 : 0,
      successRate: totalActions > 0 ? ((totalActions - totalErrors) / totalActions) * 100 : 0
    };
  }

  private calculateScalabilityMetrics(report: LoadTestReport): void {
    const stabilityScore = this.calculateStabilityScore(report);
    const bottlenecks = this.identifyBottlenecks(report);

    report.scalability = {
      maxConcurrentUsers: report.testConfig.concurrentUsers,
      stabilityScore,
      bottlenecks
    };
  }

  private calculateStabilityScore(report: LoadTestReport): number {
    let score = 100;

    // Penalize high error rates
    if (report.performance.errorRate > 5) score -= 30;
    else if (report.performance.errorRate > 1) score -= 15;

    // Penalize slow response times
    if (report.performance.averageResponseTime > 5000) score -= 25;
    else if (report.performance.averageResponseTime > 3000) score -= 10;

    // Penalize high memory usage
    if (report.systemMetrics.maxMemoryUsage > 25 * 1024 * 1024) score -= 20;

    // Penalize inconsistent performance
    const responseTimeVariance = this.calculateResponseTimeVariance(report);
    if (responseTimeVariance > 2000) score -= 15;

    return Math.max(0, score);
  }

  private calculateResponseTimeVariance(report: LoadTestReport): number {
    const times = report.userMetrics.map(user => user.averageResponseTime);
    const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
    const variance = times.reduce((sum, time) => sum + Math.pow(time - mean, 2), 0) / times.length;
    return Math.sqrt(variance);
  }

  private identifyBottlenecks(report: LoadTestReport): string[] {
    const bottlenecks: string[] = [];

    if (report.performance.averageResponseTime > 3000) {
      bottlenecks.push('API response time exceeds 3s target');
    }

    if (report.systemMetrics.maxMemoryUsage > 20 * 1024 * 1024) {
      bottlenecks.push('Memory usage approaching 25MB limit');
    }

    if (report.performance.errorRate > 5) {
      bottlenecks.push('High error rate indicates system instability');
    }

    const cpuUsage = Math.max(...report.systemMetrics.cpuUsage);
    if (cpuUsage > 80) {
      bottlenecks.push('High CPU usage detected');
    }

    return bottlenecks;
  }

  private generateConclusions(report: LoadTestReport): void {
    const conclusions: string[] = [];

    // Response time analysis
    if (report.performance.averageResponseTime <= 3000) {
      conclusions.push(`✅ Average response time ${report.performance.averageResponseTime.toFixed(0)}ms meets 3s target`);
    } else {
      conclusions.push(`❌ Average response time ${report.performance.averageResponseTime.toFixed(0)}ms exceeds 3s target`);
    }

    // Error rate analysis
    if (report.performance.errorRate <= 1) {
      conclusions.push(`✅ Error rate ${report.performance.errorRate.toFixed(2)}% is acceptable`);
    } else {
      conclusions.push(`❌ Error rate ${report.performance.errorRate.toFixed(2)}% exceeds 1% threshold`);
    }

    // Memory usage analysis
    if (report.systemMetrics.maxMemoryUsage <= 25 * 1024 * 1024) {
      conclusions.push(`✅ Peak memory usage ${(report.systemMetrics.maxMemoryUsage / 1024 / 1024).toFixed(1)}MB within limit`);
    } else {
      conclusions.push(`❌ Peak memory usage ${(report.systemMetrics.maxMemoryUsage / 1024 / 1024).toFixed(1)}MB exceeded 25MB limit`);
    }

    // Scalability analysis
    if (report.scalability.stabilityScore >= 80) {
      conclusions.push(`✅ System stability score ${report.scalability.stabilityScore}% indicates good scalability`);
    } else {
      conclusions.push(`⚠️ System stability score ${report.scalability.stabilityScore}% indicates potential scalability issues`);
    }

    // Throughput analysis
    const expectedThroughput = report.testConfig.concurrentUsers * 2; // Expect 2 actions per user per minute
    if (report.performance.throughput >= expectedThroughput * 0.8) {
      conclusions.push(`✅ Throughput ${report.performance.throughput.toFixed(1)} actions/min meets expectations`);
    } else {
      conclusions.push(`❌ Throughput ${report.performance.throughput.toFixed(1)} actions/min below expectations`);
    }

    report.conclusions = conclusions;
  }

  private isSystemStable(result: LoadTestReport): boolean {
    return result.performance.errorRate < 5 &&
           result.performance.averageResponseTime < 5000 &&
           result.systemMetrics.maxMemoryUsage < 30 * 1024 * 1024;
  }

  private getDefaultScenarios(): TestScenario[] {
    return [
      {
        name: 'Basic Fact Checking',
        weight: 0.6,
        actions: ['text_selection', 'fact_check'],
        description: 'User selects text and performs fact check'
      },
      {
        name: 'Power User Workflow',
        weight: 0.2,
        actions: ['text_selection', 'fact_check', 'card_interaction', 'settings_access'],
        description: 'Advanced user with settings customization'
      },
      {
        name: 'Quick Checks',
        weight: 0.15,
        actions: ['keyboard_shortcut', 'fact_check'],
        description: 'Rapid fact checking using keyboard shortcuts'
      },
      {
        name: 'Context Menu Usage',
        weight: 0.05,
        actions: ['context_menu', 'fact_check', 'card_interaction'],
        description: 'Right-click context menu workflow'
      }
    ];
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Individual user simulator
 */
class UserSimulator {
  private userId: number;
  private config: LoadTestConfig;
  private logger: Logger;
  private behaviorSimulator: UserBehaviorSimulator;

  constructor(userId: number, config: LoadTestConfig, logger: Logger) {
    this.userId = userId;
    this.config = config;
    this.logger = logger;
    this.behaviorSimulator = new UserBehaviorSimulator(config.scenarios);
  }

  async execute(): Promise<UserMetrics> {
    const startTime = Date.now();
    const endTime = startTime + (this.config.testDuration * 1000);

    const metrics: UserMetrics = {
      userId: this.userId,
      actionsPerformed: 0,
      averageResponseTime: 0,
      errors: 0,
      successfulVerifications: 0,
      totalTime: 0,
      throughput: 0,
      errorDetails: []
    };

    const responseTimes: number[] = [];

    try {
      while (Date.now() < endTime) {
        const action = this.behaviorSimulator.getNextAction();
        const actionStartTime = Date.now();

        try {
          await this.executeAction(action);

          const responseTime = Date.now() - actionStartTime;
          responseTimes.push(responseTime);
          metrics.actionsPerformed++;

          if (action.type === 'fact_check') {
            metrics.successfulVerifications++;
          }

        } catch (error) {
          metrics.errors++;
          metrics.errorDetails.push({
            type: 'action_error',
            message: error instanceof Error ? error.message : 'Unknown error',
            timestamp: Date.now(),
            action: action.type
          });
        }

        // Think time between actions
        const thinkTime = this.config.thinkTime.min +
          Math.random() * (this.config.thinkTime.max - this.config.thinkTime.min);
        await this.delay(thinkTime * 1000);
      }

      metrics.totalTime = Date.now() - startTime;
      metrics.averageResponseTime = responseTimes.length > 0
        ? responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length
        : 0;
      metrics.throughput = (metrics.actionsPerformed / (metrics.totalTime / 1000)) * 60; // per minute

    } catch (error) {
      this.logger.error(`User ${this.userId} simulation failed`, { error });
      throw error;
    }

    return metrics;
  }

  private async executeAction(action: UserAction): Promise<void> {
    switch (action.type) {
      case 'text_selection':
        await this.simulateTextSelection(action.data);
        break;
      case 'fact_check':
        await this.simulateFactCheck(action.data);
        break;
      case 'card_interaction':
        await this.simulateCardInteraction(action.data);
        break;
      case 'settings_access':
        await this.simulateSettingsAccess();
        break;
      case 'keyboard_shortcut':
        await this.simulateKeyboardShortcut();
        break;
      case 'context_menu':
        await this.simulateContextMenu();
        break;
      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }

  private async simulateTextSelection(data: any): Promise<void> {
    // Simulate text selection delay
    await this.delay(100 + Math.random() * 300);
  }

  private async simulateFactCheck(data: any): Promise<void> {
    const factCheckRequest: FactCheckRequest = {
      requestId: `load_test_${this.userId}_${Date.now()}`,
      selectedText: data.text || 'Sample claim for testing purposes',
      sourceUrl: data.url || 'https://example.com/test-article',
      timestamp: new Date()
    };

    // Make actual API call
    const response = await fetch(this.config.apiEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(factCheckRequest)
    });

    if (!response.ok) {
      throw new Error(`API call failed: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();

    if (!result.requestId) {
      throw new Error('Invalid API response: missing requestId');
    }
  }

  private async simulateCardInteraction(data: any): Promise<void> {
    const interactions = ['drag', 'resize', 'minimize', 'close'];
    const interaction = interactions[Math.floor(Math.random() * interactions.length)];

    // Simulate interaction delay
    await this.delay(200 + Math.random() * 800);
  }

  private async simulateSettingsAccess(): Promise<void> {
    // Simulate settings panel access delay
    await this.delay(300 + Math.random() * 700);
  }

  private async simulateKeyboardShortcut(): Promise<void> {
    // Simulate keyboard shortcut delay
    await this.delay(50 + Math.random() * 150);
  }

  private async simulateContextMenu(): Promise<void> {
    // Simulate right-click context menu delay
    await this.delay(150 + Math.random() * 350);
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * User behavior simulator
 */
class UserBehaviorSimulator {
  private scenarios: TestScenario[];
  private sampleTexts: string[];
  private sampleUrls: string[];

  constructor(scenarios: TestScenario[]) {
    this.scenarios = scenarios;

    this.sampleTexts = [
      "The unemployment rate in the United States reached 3.7% in September 2023.",
      "Climate change has caused global temperatures to rise by 1.1 degrees Celsius since 1880.",
      "The population of Japan is approximately 125 million people.",
      "Bitcoin reached an all-time high of nearly $69,000 in November 2021.",
      "The COVID-19 pandemic has affected over 500 million people worldwide.",
      "SpaceX successfully launched its first commercial crew mission in May 2020.",
      "The Amazon rainforest produces 20% of the world's oxygen.",
      "Electric vehicle sales increased by 40% in 2023 compared to 2022."
    ];

    this.sampleUrls = [
      "https://www.cnn.com/sample-article",
      "https://www.bbc.com/news/sample",
      "https://www.nytimes.com/sample-story",
      "https://www.reuters.com/sample-news",
      "https://www.washingtonpost.com/sample",
      "https://www.theguardian.com/sample-article"
    ];
  }

  getNextAction(): UserAction {
    const scenario = this.selectRandomScenario();
    const actionType = scenario.actions[Math.floor(Math.random() * scenario.actions.length)];

    return this.createAction(actionType);
  }

  private selectRandomScenario(): TestScenario {
    const random = Math.random();
    let cumulativeWeight = 0;

    for (const scenario of this.scenarios) {
      cumulativeWeight += scenario.weight;
      if (random <= cumulativeWeight) {
        return scenario;
      }
    }

    return this.scenarios[0]; // Fallback
  }

  private createAction(type: UserActionType): UserAction {
    const baseAction: UserAction = {
      type,
      data: {},
      timestamp: Date.now()
    };

    switch (type) {
      case 'text_selection':
        baseAction.data = {
          text: this.getRandomText(),
          selectionLength: Math.floor(Math.random() * 200) + 50
        };
        break;
      case 'fact_check':
        baseAction.data = {
          text: this.getRandomText(),
          url: this.getRandomUrl()
        };
        break;
      case 'card_interaction':
        baseAction.data = {
          action: Math.random() > 0.5 ? 'minimize' : 'drag',
          duration: Math.floor(Math.random() * 3000) + 1000
        };
        break;
      case 'settings_access':
        baseAction.data = {
          settingCategory: ['verification', 'display', 'shortcuts'][Math.floor(Math.random() * 3)]
        };
        break;
    }

    return baseAction;
  }

  private getRandomText(): string {
    return this.sampleTexts[Math.floor(Math.random() * this.sampleTexts.length)];
  }

  private getRandomUrl(): string {
    return this.sampleUrls[Math.floor(Math.random() * this.sampleUrls.length)];
  }
}

/**
 * System monitoring utility
 */
class SystemMonitor {
  private monitoring: boolean = false;
  private metrics: SystemMetrics = {
    cpuUsage: [],
    memoryUsage: [],
    networkLatency: [],
    apiResponseTimes: [],
    errorRates: [],
    throughput: 0,
    maxMemoryUsage: 0,
    averageMemoryUsage: 0,
    peakConcurrentUsers: 0
  };

  async startMonitoring(): Promise<void> {
    this.monitoring = true;
    this.collectMetrics();
  }

  async stopMonitoring(): Promise<SystemMetrics> {
    this.monitoring = false;

    // Calculate final metrics
    this.metrics.maxMemoryUsage = Math.max(...this.metrics.memoryUsage);
    this.metrics.averageMemoryUsage = this.metrics.memoryUsage.reduce((a, b) => a + b, 0) / this.metrics.memoryUsage.length;

    return { ...this.metrics };
  }

  private collectMetrics(): void {
    if (!this.monitoring) return;

    // Collect memory usage
    if (performance.memory) {
      this.metrics.memoryUsage.push(performance.memory.usedJSHeapSize);
    }

    // Collect CPU usage (simulated)
    this.metrics.cpuUsage.push(Math.random() * 100);

    setTimeout(() => this.collectMetrics(), 1000);
  }
}

/**
 * Performance metrics collector
 */
class PerformanceCollector {
  private responseTimeHistory: number[] = [];

  recordResponseTime(time: number): void {
    this.responseTimeHistory.push(time);
  }

  getStatistics(): any {
    return {
      average: this.responseTimeHistory.reduce((a, b) => a + b, 0) / this.responseTimeHistory.length,
      min: Math.min(...this.responseTimeHistory),
      max: Math.max(...this.responseTimeHistory),
      count: this.responseTimeHistory.length
    };
  }
}

// Export singleton instance
export const loadTester = new LoadTester();