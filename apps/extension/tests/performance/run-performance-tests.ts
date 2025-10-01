#!/usr/bin/env ts-node

/**
 * Performance Test Runner for TruthTab Extension
 * Executes the comprehensive performance test suite and generates reports
 */

import PerformanceTestSuite from './performance-test-suite';
import * as fs from 'fs';
import * as path from 'path';

interface TestRunConfig {
  outputDir: string;
  generateHtmlReport: boolean;
  generateJsonReport: boolean;
  verbose: boolean;
  memoryLimitMB: number;
  responseTimeTargetMs: number;
  concurrentUsers: number;
}

class PerformanceTestRunner {
  private config: TestRunConfig;

  constructor(config: Partial<TestRunConfig> = {}) {
    this.config = {
      outputDir: './test-results',
      generateHtmlReport: true,
      generateJsonReport: true,
      verbose: true,
      memoryLimitMB: 25,
      responseTimeTargetMs: 5000,
      concurrentUsers: 100,
      ...config
    };
  }

  async run(): Promise<void> {
    console.log('🚀 TruthTab Performance Test Suite');
    console.log('📅 Started:', new Date().toISOString());
    console.log('⚙️  Configuration:', JSON.stringify(this.config, null, 2));

    try {
      // Ensure output directory exists
      this.ensureOutputDirectory();

      // Initialize and run performance test suite
      const testSuite = new PerformanceTestSuite({
        memoryLimitMB: this.config.memoryLimitMB,
        responseTimeTargetMs: this.config.responseTimeTargetMs,
        concurrentUsers: this.config.concurrentUsers,
        testDurationMs: 60000,
        errorRateThreshold: 0.05,
        cacheHitRateThreshold: 0.7
      });

      const report = await testSuite.executeTestSuite();

      // Print console report
      if (this.config.verbose) {
        testSuite.printReport(report);
      }

      // Generate file reports
      await this.generateReports(report);

      // Exit with appropriate code
      process.exit(report.overallPassed ? 0 : 1);

    } catch (error) {
      console.error('❌ Performance test execution failed:', error);
      process.exit(1);
    }
  }

  private ensureOutputDirectory(): void {
    if (!fs.existsSync(this.config.outputDir)) {
      fs.mkdirSync(this.config.outputDir, { recursive: true });
    }
  }

  private async generateReports(report: any): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

    // Generate JSON report
    if (this.config.generateJsonReport) {
      const jsonReportPath = path.join(this.config.outputDir, `performance-report-${timestamp}.json`);
      fs.writeFileSync(jsonReportPath, JSON.stringify(report, null, 2));
      console.log(`📄 JSON report generated: ${jsonReportPath}`);
    }

    // Generate HTML report
    if (this.config.generateHtmlReport) {
      const htmlReportPath = path.join(this.config.outputDir, `performance-report-${timestamp}.html`);
      const htmlContent = this.generateHtmlReport(report, timestamp);
      fs.writeFileSync(htmlReportPath, htmlContent);
      console.log(`📄 HTML report generated: ${htmlReportPath}`);
    }

    // Generate latest symlinks
    this.createLatestSymlinks(timestamp);
  }

  private createLatestSymlinks(timestamp: string): void {
    try {
      const latestJsonPath = path.join(this.config.outputDir, 'latest-performance-report.json');
      const latestHtmlPath = path.join(this.config.outputDir, 'latest-performance-report.html');

      const jsonReportPath = `performance-report-${timestamp}.json`;
      const htmlReportPath = `performance-report-${timestamp}.html`;

      // Remove existing symlinks
      if (fs.existsSync(latestJsonPath)) fs.unlinkSync(latestJsonPath);
      if (fs.existsSync(latestHtmlPath)) fs.unlinkSync(latestHtmlPath);

      // Create new symlinks
      fs.symlinkSync(jsonReportPath, latestJsonPath);
      fs.symlinkSync(htmlReportPath, latestHtmlPath);

      console.log(`🔗 Latest report symlinks created`);
    } catch (error) {
      console.warn('Warning: Could not create latest symlinks:', error);
    }
  }

  private generateHtmlReport(report: any, timestamp: string): string {
    const statusIcon = report.overallPassed ? '✅' : '❌';
    const statusClass = report.overallPassed ? 'passed' : 'failed';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>TruthTab Performance Test Report - ${timestamp}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            margin: 0;
            padding: 20px;
            background: #f5f5f5;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            padding: 30px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid #eee;
        }
        .header h1 {
            color: #333;
            margin: 0 0 10px 0;
        }
        .header .timestamp {
            color: #666;
            font-size: 14px;
        }
        .status {
            text-align: center;
            padding: 20px;
            border-radius: 8px;
            margin-bottom: 30px;
            font-size: 18px;
            font-weight: bold;
        }
        .status.passed {
            background: #d4edda;
            color: #155724;
            border: 1px solid #c3e6cb;
        }
        .status.failed {
            background: #f8d7da;
            color: #721c24;
            border: 1px solid #f5c6cb;
        }
        .summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .summary-card {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 8px;
            border: 1px solid #dee2e6;
        }
        .summary-card h3 {
            margin: 0 0 10px 0;
            color: #495057;
            font-size: 16px;
        }
        .summary-card .value {
            font-size: 24px;
            font-weight: bold;
            color: #212529;
        }
        .summary-card .unit {
            font-size: 14px;
            color: #6c757d;
        }
        .test-results {
            margin-bottom: 30px;
        }
        .test-results h2 {
            color: #333;
            border-bottom: 2px solid #007bff;
            padding-bottom: 10px;
        }
        .test-item {
            background: #f8f9fa;
            margin-bottom: 10px;
            border-radius: 6px;
            overflow: hidden;
            border: 1px solid #dee2e6;
        }
        .test-header {
            padding: 15px 20px;
            background: white;
            border-bottom: 1px solid #dee2e6;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .test-header.passed {
            border-left: 4px solid #28a745;
        }
        .test-header.failed {
            border-left: 4px solid #dc3545;
        }
        .test-name {
            font-weight: bold;
            color: #333;
        }
        .test-status {
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 12px;
            font-weight: bold;
        }
        .test-status.passed {
            background: #d4edda;
            color: #155724;
        }
        .test-status.failed {
            background: #f8d7da;
            color: #721c24;
        }
        .test-details {
            padding: 15px 20px;
            background: #f8f9fa;
        }
        .test-metrics {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 15px;
            margin-bottom: 15px;
        }
        .metric {
            text-align: center;
        }
        .metric .label {
            font-size: 12px;
            color: #6c757d;
            margin-bottom: 5px;
        }
        .metric .value {
            font-size: 16px;
            font-weight: bold;
            color: #212529;
        }
        .recommendations {
            margin-top: 30px;
        }
        .recommendations h2 {
            color: #333;
            border-bottom: 2px solid #ffc107;
            padding-bottom: 10px;
        }
        .recommendations ul {
            list-style: none;
            padding: 0;
        }
        .recommendations li {
            background: #fff3cd;
            margin-bottom: 10px;
            padding: 15px;
            border-radius: 6px;
            border-left: 4px solid #ffc107;
        }
        .footer {
            text-align: center;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 2px solid #eee;
            color: #666;
            font-size: 14px;
        }
        @media (max-width: 768px) {
            .container {
                padding: 15px;
            }
            .summary {
                grid-template-columns: 1fr;
            }
            .test-header {
                flex-direction: column;
                align-items: flex-start;
                gap: 10px;
            }
            .test-metrics {
                grid-template-columns: repeat(2, 1fr);
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎯 TruthTab Performance Test Report</h1>
            <div class="timestamp">Generated: ${new Date(timestamp).toLocaleString()}</div>
        </div>

        <div class="status ${statusClass}">
            ${statusIcon} ${report.overallPassed ? 'ALL TESTS PASSED' : 'TESTS FAILED'}
            (${report.passedTests}/${report.totalTests} passed)
        </div>

        <div class="summary">
            <div class="summary-card">
                <h3>Execution Time</h3>
                <div class="value">${(report.executionTime / 1000).toFixed(2)}</div>
                <div class="unit">seconds</div>
            </div>
            <div class="summary-card">
                <h3>System Stability</h3>
                <div class="value">${(report.summary.systemStability * 100).toFixed(1)}</div>
                <div class="unit">%</div>
            </div>
            <div class="summary-card">
                <h3>Max Memory Usage</h3>
                <div class="value">${report.summary.maxMemoryUsage.toFixed(1)}</div>
                <div class="unit">MB</div>
            </div>
            <div class="summary-card">
                <h3>Avg Response Time</h3>
                <div class="value">${report.summary.averageResponseTime.toFixed(0)}</div>
                <div class="unit">ms</div>
            </div>
            <div class="summary-card">
                <h3>Error Rate</h3>
                <div class="value">${(report.summary.overallErrorRate * 100).toFixed(2)}</div>
                <div class="unit">%</div>
            </div>
        </div>

        <div class="test-results">
            <h2>📋 Test Results</h2>
            ${report.results.map((result: any, index: number) => `
                <div class="test-item">
                    <div class="test-header ${result.passed ? 'passed' : 'failed'}">
                        <div class="test-name">${index + 1}. ${result.testName}</div>
                        <div class="test-status ${result.passed ? 'passed' : 'failed'}">
                            ${result.passed ? '✅ PASSED' : '❌ FAILED'}
                        </div>
                    </div>
                    <div class="test-details">
                        <div class="test-metrics">
                            <div class="metric">
                                <div class="label">Duration</div>
                                <div class="value">${result.duration.toFixed(0)}ms</div>
                            </div>
                            <div class="metric">
                                <div class="label">Response Time</div>
                                <div class="value">${result.metrics.responseTime.toFixed(0)}ms</div>
                            </div>
                            <div class="metric">
                                <div class="label">Memory</div>
                                <div class="value">${result.metrics.memoryUsage.toFixed(1)}MB</div>
                            </div>
                            <div class="metric">
                                <div class="label">Error Rate</div>
                                <div class="value">${(result.metrics.errorRate * 100).toFixed(1)}%</div>
                            </div>
                            <div class="metric">
                                <div class="label">Throughput</div>
                                <div class="value">${result.metrics.throughput.toFixed(1)}/s</div>
                            </div>
                        </div>
                        <div><strong>Details:</strong> ${result.details}</div>
                        ${result.recommendations && result.recommendations.length > 0 ? `
                            <div style="margin-top: 10px;"><strong>Recommendations:</strong> ${result.recommendations.join(', ')}</div>
                        ` : ''}
                    </div>
                </div>
            `).join('')}
        </div>

        ${report.recommendations && report.recommendations.length > 0 ? `
            <div class="recommendations">
                <h2>💡 Recommendations</h2>
                <ul>
                    ${report.recommendations.map((rec: string) => `<li>${rec}</li>`).join('')}
                </ul>
            </div>
        ` : ''}

        <div class="footer">
            <p>TruthTab Performance Test Suite | Story 4.2: Performance Optimization and Load Testing</p>
            <p>Target: &lt;25MB memory, &lt;5s response time, 100 concurrent users</p>
        </div>
    </div>
</body>
</html>`;
  }
}

// Run if executed directly
if (require.main === module) {
  const args = process.argv.slice(2);
  const config: Partial<TestRunConfig> = {};

  // Parse command line arguments
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace('--', '');
    const value = args[i + 1];

    switch (key) {
      case 'output-dir':
        config.outputDir = value;
        break;
      case 'memory-limit':
        config.memoryLimitMB = parseInt(value);
        break;
      case 'response-time-target':
        config.responseTimeTargetMs = parseInt(value);
        break;
      case 'concurrent-users':
        config.concurrentUsers = parseInt(value);
        break;
      case 'no-html':
        config.generateHtmlReport = false;
        break;
      case 'no-json':
        config.generateJsonReport = false;
        break;
      case 'quiet':
        config.verbose = false;
        break;
    }
  }

  console.log('\n🎯 Starting TruthTab Performance Test Suite...\n');

  const runner = new PerformanceTestRunner(config);
  runner.run().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export default PerformanceTestRunner;