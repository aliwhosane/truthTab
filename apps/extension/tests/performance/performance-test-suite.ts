/**
 * Comprehensive Performance Testing Suite for TruthTab Extension
 * Tests all performance-critical components and validates Story 4.2 acceptance criteria
 */

import { MemoryProfiler } from '../../src/utils/memory-profiler';
import { ResponseTimeOptimizer } from '../../src/utils/response-time-optimizer';
import { RateLimitManager } from '../../src/utils/rate-limit-manager';
import { GracefulErrorHandler } from '../../src/utils/graceful-error-handler';
import { PerformanceDashboard } from '../../src/utils/performance-dashboard';
import { LoadTester } from '../load/load-tester';

export interface PerformanceTestConfig {
  memoryLimitMB: number;
  responseTimeTargetMs: number;
  concurrentUsers: number;
  testDurationMs: number;
  errorRateThreshold: number;
  cacheHitRateThreshold: number;
}

export interface PerformanceTestResult {
  testName: string;
  passed: boolean;
  duration: number;
  metrics: {
    responseTime: number;
    memoryUsage: number;
    errorRate: number;
    cacheHitRate: number;
    throughput: number;
  };
  details: string;
  recommendations?: string[];
}

export interface PerformanceTestSuiteReport {
  overallPassed: boolean;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  executionTime: number;
  results: PerformanceTestResult[];
  summary: {
    maxMemoryUsage: number;
    averageResponseTime: number;
    overallErrorRate: number;
    systemStability: number;
  };
  recommendations: string[];
}

export class PerformanceTestSuite {
  private config: PerformanceTestConfig;
  private memoryProfiler: MemoryProfiler;
  private responseOptimizer: ResponseTimeOptimizer;
  private rateLimitManager: RateLimitManager;
  private errorHandler: GracefulErrorHandler;
  private dashboard: PerformanceDashboard;
  private loadTester: LoadTester;

  private readonly defaultConfig: PerformanceTestConfig = {
    memoryLimitMB: 25,
    responseTimeTargetMs: 5000,
    concurrentUsers: 100,
    testDurationMs: 60000, // 1 minute
    errorRateThreshold: 0.05, // 5%
    cacheHitRateThreshold: 0.7 // 70%
  };

  constructor(config?: Partial<PerformanceTestConfig>) {
    this.config = { ...this.defaultConfig, ...config };
    this.initializeComponents();
  }

  private initializeComponents(): void {
    this.memoryProfiler = new MemoryProfiler();
    this.responseOptimizer = new ResponseTimeOptimizer();
    this.rateLimitManager = new RateLimitManager();
    this.errorHandler = new GracefulErrorHandler();
    this.dashboard = new PerformanceDashboard();
    this.loadTester = new LoadTester();
  }

  /**
   * Execute the complete performance test suite
   */
  async executeTestSuite(): Promise<PerformanceTestSuiteReport> {
    const startTime = performance.now();
    const results: PerformanceTestResult[] = [];

    console.log('🚀 Starting Performance Test Suite for TruthTab Extension');
    console.log('📋 Testing Story 4.2 acceptance criteria...\n');

    // Test 1: Memory Usage Compliance
    results.push(await this.testMemoryUsageCompliance());

    // Test 2: Response Time Optimization
    results.push(await this.testResponseTimeOptimization());

    // Test 3: Caching Effectiveness
    results.push(await this.testCachingEffectiveness());

    // Test 4: Load Testing with Concurrent Users
    results.push(await this.testConcurrentUserLoad());

    // Test 5: Rate Limiting and Quota Management
    results.push(await this.testRateLimitingQuotaManagement());

    // Test 6: Error Handling and Recovery
    results.push(await this.testErrorHandlingRecovery());

    // Test 7: Performance Dashboard Functionality
    results.push(await this.testPerformanceDashboard());

    // Test 8: Component Integration Performance
    results.push(await this.testComponentIntegrationPerformance());

    // Test 9: Memory Leak Detection
    results.push(await this.testMemoryLeakDetection());

    // Test 10: Stress Testing
    results.push(await this.testStressConditions());

    const executionTime = performance.now() - startTime;

    return this.generateReport(results, executionTime);
  }

  /**
   * Test 1: Memory Usage Compliance (Story 4.2 requirement: under 25MB per tab)
   */
  private async testMemoryUsageCompliance(): Promise<PerformanceTestResult> {
    const testName = 'Memory Usage Compliance';
    const startTime = performance.now();

    try {
      // Initialize memory profiler and simulate typical usage
      await this.memoryProfiler.startProfiling();

      // Simulate 10 fact-check operations
      for (let i = 0; i < 10; i++) {
        await this.simulateFactCheckOperation();
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      const memoryUsage = this.memoryProfiler.getCurrentMemoryUsage();
      const memoryUsageMB = memoryUsage.usedJSHeapSize / (1024 * 1024);

      const passed = memoryUsageMB <= this.config.memoryLimitMB;
      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: 0,
          memoryUsage: memoryUsageMB,
          errorRate: 0,
          cacheHitRate: 0,
          throughput: 10 / (duration / 1000)
        },
        details: `Memory usage: ${memoryUsageMB.toFixed(2)}MB (limit: ${this.config.memoryLimitMB}MB)`,
        recommendations: passed ? [] : [
          'Optimize memory usage by implementing more aggressive garbage collection',
          'Review component lifecycle management',
          'Implement memory leak detection and prevention'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix memory profiling implementation']
      };
    }
  }

  /**
   * Test 2: Response Time Optimization (Story 4.2 requirement: 3-5 second target)
   */
  private async testResponseTimeOptimization(): Promise<PerformanceTestResult> {
    const testName = 'Response Time Optimization';
    const startTime = performance.now();

    try {
      const responseTimes: number[] = [];

      // Test 20 fact-check requests
      for (let i = 0; i < 20; i++) {
        const requestStart = performance.now();

        const mockRequest = {
          selectedText: `Test claim ${i}: This is a factual statement about current events.`,
          sourceUrl: `https://example.com/article-${i}`,
          timestamp: Date.now()
        };

        await this.responseOptimizer.optimizeFactCheckRequest(mockRequest);

        const responseTime = performance.now() - requestStart;
        responseTimes.push(responseTime);
      }

      const averageResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      const maxResponseTime = Math.max(...responseTimes);

      const passed = averageResponseTime <= this.config.responseTimeTargetMs &&
                    maxResponseTime <= this.config.responseTimeTargetMs * 1.5;

      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: averageResponseTime,
          memoryUsage: 0,
          errorRate: 0,
          cacheHitRate: 0,
          throughput: responseTimes.length / (duration / 1000)
        },
        details: `Average response time: ${averageResponseTime.toFixed(0)}ms, Max: ${maxResponseTime.toFixed(0)}ms (target: ${this.config.responseTimeTargetMs}ms)`,
        recommendations: passed ? [] : [
          'Optimize API call parallelization',
          'Implement more aggressive caching strategies',
          'Review algorithm complexity in fact-checking pipeline'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix response time optimization implementation']
      };
    }
  }

  /**
   * Test 3: Caching Effectiveness
   */
  private async testCachingEffectiveness(): Promise<PerformanceTestResult> {
    const testName = 'Caching Effectiveness';
    const startTime = performance.now();

    try {
      const testClaims = [
        'The sky is blue',
        'Water boils at 100 degrees Celsius',
        'The Earth orbits the Sun',
        'The sky is blue', // Repeat for cache hit
        'Water boils at 100 degrees Celsius' // Repeat for cache hit
      ];

      let cacheHits = 0;
      const responseTimes: number[] = [];

      for (const claim of testClaims) {
        const requestStart = performance.now();

        const mockRequest = {
          selectedText: claim,
          sourceUrl: 'https://example.com/test',
          timestamp: Date.now()
        };

        const result = await this.responseOptimizer.optimizeFactCheckRequest(mockRequest);

        const responseTime = performance.now() - requestStart;
        responseTimes.push(responseTime);

        // Check if this was a cache hit (faster response time indicates caching)
        if (responseTime < 50) { // Assume cache hits are under 50ms
          cacheHits++;
        }
      }

      const cacheHitRate = cacheHits / testClaims.length;
      const averageResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;

      const passed = cacheHitRate >= this.config.cacheHitRateThreshold;
      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: averageResponseTime,
          memoryUsage: 0,
          errorRate: 0,
          cacheHitRate,
          throughput: testClaims.length / (duration / 1000)
        },
        details: `Cache hit rate: ${(cacheHitRate * 100).toFixed(1)}% (target: ${(this.config.cacheHitRateThreshold * 100).toFixed(1)}%)`,
        recommendations: passed ? [] : [
          'Improve cache key generation strategy',
          'Optimize cache TTL settings',
          'Implement smarter cache eviction policies'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix caching implementation']
      };
    }
  }

  /**
   * Test 4: Load Testing with Concurrent Users (Story 4.2 requirement: 100 concurrent users)
   */
  private async testConcurrentUserLoad(): Promise<PerformanceTestResult> {
    const testName = 'Concurrent User Load Testing';
    const startTime = performance.now();

    try {
      const loadTestReport = await this.loadTester.executeLoadTest({
        concurrentUsers: this.config.concurrentUsers,
        testDurationMs: this.config.testDurationMs / 2, // Shorter for test suite
        requestsPerUser: 5
      });

      const averageResponseTime = loadTestReport.performanceMetrics.averageResponseTime;
      const errorRate = loadTestReport.performanceMetrics.errorRate;
      const systemStability = loadTestReport.performanceMetrics.systemStability;

      const passed = averageResponseTime <= this.config.responseTimeTargetMs &&
                    errorRate <= this.config.errorRateThreshold &&
                    systemStability > 0.9;

      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: averageResponseTime,
          memoryUsage: 0,
          errorRate,
          cacheHitRate: 0,
          throughput: loadTestReport.performanceMetrics.requestsPerSecond
        },
        details: `${this.config.concurrentUsers} users: Avg response ${averageResponseTime.toFixed(0)}ms, Error rate ${(errorRate * 100).toFixed(2)}%, Stability ${(systemStability * 100).toFixed(1)}%`,
        recommendations: passed ? [] : [
          'Optimize server-side processing',
          'Implement better load balancing',
          'Review resource allocation strategies'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix load testing implementation']
      };
    }
  }

  /**
   * Test 5: Rate Limiting and Quota Management
   */
  private async testRateLimitingQuotaManagement(): Promise<PerformanceTestResult> {
    const testName = 'Rate Limiting and Quota Management';
    const startTime = performance.now();

    try {
      let rateLimitViolations = 0;
      let totalRequests = 0;

      // Test rapid requests to trigger rate limiting
      for (let i = 0; i < 100; i++) {
        const result = await this.rateLimitManager.checkRateLimit('gemini');
        totalRequests++;

        if (!result.allowed) {
          rateLimitViolations++;
        }

        // Simulate some delay between requests
        if (i % 10 === 0) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }

      const quotaStatus = await this.rateLimitManager.getQuotaStatus();
      const budgetCompliance = quotaStatus.dailyBudgetUsed < 0.9; // Under 90% budget usage

      const passed = rateLimitViolations > 0 && budgetCompliance; // Rate limiting should kick in
      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: 0,
          memoryUsage: 0,
          errorRate: rateLimitViolations / totalRequests,
          cacheHitRate: 0,
          throughput: totalRequests / (duration / 1000)
        },
        details: `Rate limit violations: ${rateLimitViolations}/${totalRequests}, Budget used: ${(quotaStatus.dailyBudgetUsed * 100).toFixed(1)}%`,
        recommendations: passed ? [] : [
          'Adjust rate limiting thresholds',
          'Implement smarter budget allocation',
          'Add user-specific quota management'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix rate limiting implementation']
      };
    }
  }

  /**
   * Test 6: Error Handling and Recovery
   */
  private async testErrorHandlingRecovery(): Promise<PerformanceTestResult> {
    const testName = 'Error Handling and Recovery';
    const startTime = performance.now();

    try {
      let successfulRecoveries = 0;
      let totalErrors = 0;

      // Simulate various error conditions
      const errorScenarios = [
        new Error('Network timeout'),
        new Error('API quota exceeded'),
        new Error('Invalid response format'),
        new Error('Service unavailable'),
        new Error('Rate limit exceeded')
      ];

      for (const error of errorScenarios) {
        totalErrors++;

        const recoveryResult = await this.errorHandler.handleError(error, {
          component: 'PerformanceTest',
          operation: 'error_simulation',
          timestamp: new Date()
        });

        if (recoveryResult.recoverySuccessful) {
          successfulRecoveries++;
        }
      }

      const recoveryRate = successfulRecoveries / totalErrors;
      const passed = recoveryRate >= 0.8; // 80% recovery rate target

      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: 0,
          memoryUsage: 0,
          errorRate: 1 - recoveryRate,
          cacheHitRate: 0,
          throughput: totalErrors / (duration / 1000)
        },
        details: `Recovery rate: ${(recoveryRate * 100).toFixed(1)}% (${successfulRecoveries}/${totalErrors} errors recovered)`,
        recommendations: passed ? [] : [
          'Improve error detection mechanisms',
          'Add more fallback strategies',
          'Implement better circuit breaker logic'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix error handling implementation']
      };
    }
  }

  /**
   * Test 7: Performance Dashboard Functionality
   */
  private async testPerformanceDashboard(): Promise<PerformanceTestResult> {
    const testName = 'Performance Dashboard Functionality';
    const startTime = performance.now();

    try {
      // Test dashboard metrics collection
      const metrics = await this.dashboard.getCurrentMetrics();

      // Test visualization data generation
      const visualizations = await this.dashboard.getVisualizationData('1h');

      // Test data export
      const exportData = await this.dashboard.exportPerformanceData('json');

      // Test alert system
      const alerts = this.dashboard.getAlerts();

      const metricsValid = metrics && typeof metrics.systemHealth.overallScore === 'number';
      const visualizationsValid = visualizations && visualizations.length > 0;
      const exportValid = exportData && exportData.length > 0;

      const passed = metricsValid && visualizationsValid && exportValid;
      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: duration,
          memoryUsage: 0,
          errorRate: 0,
          cacheHitRate: 0,
          throughput: 4 / (duration / 1000) // 4 operations tested
        },
        details: `Dashboard metrics: ${metricsValid ? '✓' : '✗'}, Visualizations: ${visualizationsValid ? '✓' : '✗'}, Export: ${exportValid ? '✓' : '✗'}, Alerts: ${alerts.length}`,
        recommendations: passed ? [] : [
          'Fix dashboard metrics collection',
          'Improve visualization data processing',
          'Enhance alert system functionality'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix performance dashboard implementation']
      };
    }
  }

  /**
   * Test 8: Component Integration Performance
   */
  private async testComponentIntegrationPerformance(): Promise<PerformanceTestResult> {
    const testName = 'Component Integration Performance';
    const startTime = performance.now();

    try {
      // Test integrated workflow: selection -> validation -> fact-check -> display
      const integrationTests = 5;
      const responseTimes: number[] = [];
      let errors = 0;

      for (let i = 0; i < integrationTests; i++) {
        const testStart = performance.now();

        try {
          // Simulate complete workflow
          const mockRequest = {
            selectedText: `Integration test claim ${i}: Testing end-to-end performance.`,
            sourceUrl: `https://example.com/integration-${i}`,
            timestamp: Date.now()
          };

          // Check rate limit
          const rateLimitResult = await this.rateLimitManager.checkRateLimit('gemini');
          if (!rateLimitResult.allowed) continue;

          // Optimize request
          await this.responseOptimizer.optimizeFactCheckRequest(mockRequest);

          // Update metrics
          await this.dashboard.getCurrentMetrics();

          const testTime = performance.now() - testStart;
          responseTimes.push(testTime);
        } catch (error) {
          errors++;
        }
      }

      const averageResponseTime = responseTimes.length > 0
        ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
        : 0;

      const errorRate = errors / integrationTests;
      const passed = averageResponseTime <= this.config.responseTimeTargetMs * 1.2 && errorRate <= 0.1;

      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: averageResponseTime,
          memoryUsage: 0,
          errorRate,
          cacheHitRate: 0,
          throughput: integrationTests / (duration / 1000)
        },
        details: `Integration workflow: ${averageResponseTime.toFixed(0)}ms avg, ${(errorRate * 100).toFixed(1)}% error rate`,
        recommendations: passed ? [] : [
          'Optimize component communication',
          'Reduce integration overhead',
          'Improve error handling across components'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix component integration']
      };
    }
  }

  /**
   * Test 9: Memory Leak Detection
   */
  private async testMemoryLeakDetection(): Promise<PerformanceTestResult> {
    const testName = 'Memory Leak Detection';
    const startTime = performance.now();

    try {
      const initialMemory = this.memoryProfiler.getCurrentMemoryUsage();
      const memoryReadings: number[] = [];

      // Perform multiple operations and track memory
      for (let i = 0; i < 50; i++) {
        await this.simulateFactCheckOperation();

        if (i % 10 === 0) {
          const currentMemory = this.memoryProfiler.getCurrentMemoryUsage();
          memoryReadings.push(currentMemory.usedJSHeapSize);

          // Force garbage collection if possible
          if (global.gc) {
            global.gc();
          }
        }
      }

      const finalMemory = this.memoryProfiler.getCurrentMemoryUsage();
      const memoryGrowth = finalMemory.usedJSHeapSize - initialMemory.usedJSHeapSize;
      const memoryGrowthMB = memoryGrowth / (1024 * 1024);

      // Check for consistent memory growth (potential leak)
      const memoryTrend = this.calculateMemoryTrend(memoryReadings);
      const leaksDetected = finalMemory.leaksDetected || 0;

      const passed = memoryGrowthMB < 5 && leaksDetected === 0 && memoryTrend < 0.1;
      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: 0,
          memoryUsage: memoryGrowthMB,
          errorRate: 0,
          cacheHitRate: 0,
          throughput: 50 / (duration / 1000)
        },
        details: `Memory growth: ${memoryGrowthMB.toFixed(2)}MB, Leaks detected: ${leaksDetected}, Trend: ${memoryTrend.toFixed(3)}`,
        recommendations: passed ? [] : [
          'Investigate memory leak sources',
          'Implement more aggressive cleanup',
          'Review event listener management'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix memory leak detection']
      };
    }
  }

  /**
   * Test 10: Stress Testing
   */
  private async testStressConditions(): Promise<PerformanceTestResult> {
    const testName = 'Stress Testing';
    const startTime = performance.now();

    try {
      // Rapid fire requests to stress test the system
      const stressRequests = 200;
      const promises: Promise<any>[] = [];
      let errors = 0;

      for (let i = 0; i < stressRequests; i++) {
        const promise = this.simulateFactCheckOperation().catch(() => {
          errors++;
        });
        promises.push(promise);

        // Add some requests without delay to create stress
        if (i % 20 !== 0) {
          await new Promise(resolve => setTimeout(resolve, 1));
        }
      }

      await Promise.allSettled(promises);

      const finalMemory = this.memoryProfiler.getCurrentMemoryUsage();
      const memoryUsageMB = finalMemory.usedJSHeapSize / (1024 * 1024);
      const errorRate = errors / stressRequests;

      const passed = memoryUsageMB <= this.config.memoryLimitMB * 1.5 && errorRate <= 0.2;
      const duration = performance.now() - startTime;

      return {
        testName,
        passed,
        duration,
        metrics: {
          responseTime: duration / stressRequests,
          memoryUsage: memoryUsageMB,
          errorRate,
          cacheHitRate: 0,
          throughput: stressRequests / (duration / 1000)
        },
        details: `${stressRequests} stress requests: ${memoryUsageMB.toFixed(1)}MB memory, ${(errorRate * 100).toFixed(1)}% error rate`,
        recommendations: passed ? [] : [
          'Implement better stress handling',
          'Add circuit breakers for high load',
          'Improve resource management under stress'
        ]
      };
    } catch (error) {
      return {
        testName,
        passed: false,
        duration: performance.now() - startTime,
        metrics: { responseTime: 0, memoryUsage: 0, errorRate: 1, cacheHitRate: 0, throughput: 0 },
        details: `Test failed with error: ${error}`,
        recommendations: ['Fix stress testing implementation']
      };
    }
  }

  /**
   * Generate comprehensive test report
   */
  private generateReport(results: PerformanceTestResult[], executionTime: number): PerformanceTestSuiteReport {
    const passedTests = results.filter(r => r.passed).length;
    const failedTests = results.filter(r => !r.passed).length;
    const overallPassed = failedTests === 0;

    const maxMemoryUsage = Math.max(...results.map(r => r.metrics.memoryUsage).filter(m => m > 0));
    const averageResponseTime = results
      .map(r => r.metrics.responseTime)
      .filter(rt => rt > 0)
      .reduce((a, b, _, arr) => a + b / arr.length, 0);

    const overallErrorRate = results
      .map(r => r.metrics.errorRate)
      .reduce((a, b, _, arr) => a + b / arr.length, 0);

    const systemStability = passedTests / results.length;

    const recommendations: string[] = [];

    // Compile recommendations
    results.forEach(result => {
      if (result.recommendations) {
        recommendations.push(...result.recommendations);
      }
    });

    // Add overall recommendations
    if (!overallPassed) {
      recommendations.push('Review failed test cases and implement fixes');
    }
    if (maxMemoryUsage > this.config.memoryLimitMB * 0.8) {
      recommendations.push('Monitor memory usage closely in production');
    }
    if (averageResponseTime > this.config.responseTimeTargetMs * 0.8) {
      recommendations.push('Consider further response time optimizations');
    }

    return {
      overallPassed,
      totalTests: results.length,
      passedTests,
      failedTests,
      executionTime,
      results,
      summary: {
        maxMemoryUsage,
        averageResponseTime,
        overallErrorRate,
        systemStability
      },
      recommendations: [...new Set(recommendations)] // Remove duplicates
    };
  }

  /**
   * Helper method to simulate a fact-check operation
   */
  private async simulateFactCheckOperation(): Promise<void> {
    const mockRequest = {
      selectedText: 'Test claim for performance measurement.',
      sourceUrl: 'https://example.com/test',
      timestamp: Date.now()
    };

    return this.responseOptimizer.optimizeFactCheckRequest(mockRequest);
  }

  /**
   * Calculate memory usage trend
   */
  private calculateMemoryTrend(readings: number[]): number {
    if (readings.length < 2) return 0;

    let totalGrowth = 0;
    for (let i = 1; i < readings.length; i++) {
      totalGrowth += (readings[i] - readings[i-1]) / readings[i-1];
    }

    return totalGrowth / (readings.length - 1);
  }

  /**
   * Print detailed test report
   */
  printReport(report: PerformanceTestSuiteReport): void {
    console.log('\n' + '='.repeat(80));
    console.log('🎯 TRUTHTAB PERFORMANCE TEST SUITE REPORT');
    console.log('='.repeat(80));

    console.log(`\n📊 OVERALL RESULTS:`);
    console.log(`   Status: ${report.overallPassed ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`   Tests: ${report.passedTests}/${report.totalTests} passed`);
    console.log(`   Execution Time: ${(report.executionTime / 1000).toFixed(2)}s`);
    console.log(`   System Stability: ${(report.summary.systemStability * 100).toFixed(1)}%`);

    console.log(`\n📈 PERFORMANCE SUMMARY:`);
    console.log(`   Max Memory Usage: ${report.summary.maxMemoryUsage.toFixed(2)}MB (limit: ${this.config.memoryLimitMB}MB)`);
    console.log(`   Average Response Time: ${report.summary.averageResponseTime.toFixed(0)}ms (target: ${this.config.responseTimeTargetMs}ms)`);
    console.log(`   Overall Error Rate: ${(report.summary.overallErrorRate * 100).toFixed(2)}%`);

    console.log(`\n📋 DETAILED TEST RESULTS:`);
    report.results.forEach((result, index) => {
      const status = result.passed ? '✅' : '❌';
      console.log(`   ${index + 1}. ${status} ${result.testName}`);
      console.log(`      Duration: ${result.duration.toFixed(0)}ms`);
      console.log(`      Details: ${result.details}`);
      if (!result.passed && result.recommendations && result.recommendations.length > 0) {
        console.log(`      Recommendations: ${result.recommendations.join(', ')}`);
      }
    });

    if (report.recommendations.length > 0) {
      console.log(`\n💡 RECOMMENDATIONS:`);
      report.recommendations.forEach((rec, index) => {
        console.log(`   ${index + 1}. ${rec}`);
      });
    }

    console.log('\n' + '='.repeat(80));
    console.log(report.overallPassed ?
      '🎉 All performance requirements met! Ready for production.' :
      '⚠️  Performance issues detected. Review recommendations before deployment.');
    console.log('='.repeat(80) + '\n');
  }
}

// Export for use in other test files
export default PerformanceTestSuite;