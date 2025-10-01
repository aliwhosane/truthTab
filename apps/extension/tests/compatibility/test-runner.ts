/**
 * Compatibility Test Runner for TruthTab
 * Executes cross-website compatibility tests and generates reports
 */

import { Logger } from '@/shared/logger';
import { compatibilityTester, CompatibilityTestResult, CompatibilityTestSite } from './compatibility-tester';
import { websiteProfiler, WebsiteProfile } from '@/utils/website-profiler';

export interface TestRunConfig {
  sites: string[]; // Domains to test
  maxConcurrent: number;
  timeout: number; // ms
  retryFailed: boolean;
  generateReport: boolean;
  includeProfiling: boolean;
}

export interface TestRunResult {
  config: TestRunConfig;
  startTime: Date;
  endTime: Date;
  duration: number;
  totalSites: number;
  passedSites: number;
  failedSites: number;
  averageScore: number;
  results: CompatibilityTestResult[];
  profiles: WebsiteProfile[];
  summary: TestSummary;
}

export interface TestSummary {
  byType: Record<string, { passed: number; failed: number; score: number }>;
  byCMS: Record<string, { passed: number; failed: number; score: number }>;
  byFramework: Record<string, { passed: number; failed: number; score: number }>;
  commonIssues: Array<{ issue: string; count: number; sites: string[] }>;
  recommendations: string[];
}

export class CompatibilityTestRunner {
  private logger: Logger;

  // Extended test sites for comprehensive coverage
  private readonly MAJOR_NEWS_SITES = [
    'cnn.com',
    'bbc.com',
    'nytimes.com',
    'reuters.com',
    'washingtonpost.com',
    'theguardian.com',
    'apnews.com',
    'npr.org',
    'wsj.com',
    'usatoday.com',
    'latimes.com',
    'bloomberg.com',
    'forbes.com',
    'techcrunch.com',
    'aljazeera.com',
    'dw.com',
    'france24.com',
    'rt.com',
    'chinadaily.com.cn',
    'japantimes.co.jp',
    'timesofindia.indiatimes.com',
    'globo.com',
    'lemonde.fr',
    'spiegel.de',
    'corriere.it'
  ];

  private readonly CMS_TEST_SITES = [
    'wordpress.com',
    'drupal-example.org',
    'joomla-example.com',
    'ghost.io',
    'contentful.com',
    'strapi.io',
    'wix.com',
    'squarespace.com',
    'webflow.io',
    'notion.site',
    'sites.google.com',
    'shopify.com',
    'medium.com',
    'substack.com'
  ];

  private readonly SPA_TEST_SITES = [
    'twitter.com',
    'facebook.com',
    'linkedin.com',
    'reddit.com',
    'youtube.com'
  ];

  constructor() {
    this.logger = new Logger('CompatibilityTestRunner');
  }

  /**
   * Run compatibility tests on major news websites
   */
  async runNewsCompatibilityTests(config: Partial<TestRunConfig> = {}): Promise<TestRunResult> {
    const finalConfig: TestRunConfig = {
      sites: this.MAJOR_NEWS_SITES,
      maxConcurrent: 3,
      timeout: 30000,
      retryFailed: true,
      generateReport: true,
      includeProfiling: true,
      ...config
    };

    return this.runTests(finalConfig);
  }

  /**
   * Run compatibility tests on CMS platforms
   */
  async runCMSCompatibilityTests(config: Partial<TestRunConfig> = {}): Promise<TestRunResult> {
    const finalConfig: TestRunConfig = {
      sites: this.CMS_TEST_SITES,
      maxConcurrent: 2,
      timeout: 20000,
      retryFailed: true,
      generateReport: true,
      includeProfiling: true,
      ...config
    };

    return this.runTests(finalConfig);
  }

  /**
   * Run compatibility tests on SPA websites
   */
  async runSPACompatibilityTests(config: Partial<TestRunConfig> = {}): Promise<TestRunResult> {
    const finalConfig: TestRunConfig = {
      sites: this.SPA_TEST_SITES,
      maxConcurrent: 2,
      timeout: 25000,
      retryFailed: true,
      generateReport: true,
      includeProfiling: true,
      ...config
    };

    return this.runTests(finalConfig);
  }

  /**
   * Run comprehensive compatibility tests across all categories
   */
  async runFullCompatibilityTests(): Promise<TestRunResult> {
    const allSites = [
      ...this.MAJOR_NEWS_SITES,
      ...this.CMS_TEST_SITES,
      ...this.SPA_TEST_SITES
    ];

    const config: TestRunConfig = {
      sites: allSites,
      maxConcurrent: 3,
      timeout: 30000,
      retryFailed: true,
      generateReport: true,
      includeProfiling: true
    };

    return this.runTests(config);
  }

  /**
   * Execute compatibility tests with given configuration
   */
  private async runTests(config: TestRunConfig): Promise<TestRunResult> {
    const startTime = new Date();
    this.logger.info(`Starting compatibility tests for ${config.sites.length} sites`);

    const results: CompatibilityTestResult[] = [];
    const profiles: WebsiteProfile[] = [];
    const batches = this.createBatches(config.sites, config.maxConcurrent);

    for (const batch of batches) {
      const batchPromises = batch.map(domain => this.testSiteWithRetry(domain, config));
      const batchResults = await Promise.allSettled(batchPromises);

      for (let i = 0; i < batchResults.length; i++) {
        const result = batchResults[i];
        if (result.status === 'fulfilled' && result.value) {
          results.push(result.value.testResult);
          if (result.value.profile) {
            profiles.push(result.value.profile);
          }
        } else {
          this.logger.error(`Failed to test ${batch[i]}:`, result.status === 'rejected' ? result.reason : 'Unknown error');
        }
      }

      // Small delay between batches to avoid overwhelming sites
      if (batches.indexOf(batch) < batches.length - 1) {
        await this.delay(1000);
      }
    }

    const endTime = new Date();
    const duration = endTime.getTime() - startTime.getTime();

    const testResult: TestRunResult = {
      config,
      startTime,
      endTime,
      duration,
      totalSites: config.sites.length,
      passedSites: results.filter(r => r.passed).length,
      failedSites: results.filter(r => !r.passed).length,
      averageScore: results.length > 0 ? results.reduce((sum, r) => sum + r.score, 0) / results.length : 0,
      results,
      profiles,
      summary: this.generateSummary(results, profiles)
    };

    if (config.generateReport) {
      await this.generateHTMLReport(testResult);
      await this.saveResultsToStorage(testResult);
    }

    this.logger.info(`Compatibility testing completed: ${testResult.passedSites}/${testResult.totalSites} sites passed (${testResult.averageScore.toFixed(1)}% average score)`);

    return testResult;
  }

  /**
   * Test a single site with retry logic
   */
  private async testSiteWithRetry(domain: string, config: TestRunConfig): Promise<{
    testResult: CompatibilityTestResult;
    profile?: WebsiteProfile;
  } | null> {
    const maxRetries = config.retryFailed ? 2 : 0;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        this.logger.debug(`Testing ${domain} (attempt ${attempt + 1}/${maxRetries + 1})`);

        // Create a mock site for testing (in real implementation, this would navigate to the actual site)
        const mockSite: CompatibilityTestSite = {
          domain,
          url: `https://${domain}`,
          name: this.getDomainDisplayName(domain),
          type: this.categorizeByDomain(domain),
          expectedSelectors: this.getExpectedSelectors(domain),
          spa: this.isSPADomain(domain),
          csp: this.getExpectedCSP(domain),
          paywall: this.hasPaywall(domain),
          encoding: 'utf-8',
          language: 'en'
        };

        // Run the compatibility test
        const testResult = await Promise.race([
          compatibilityTester.testSite(mockSite),
          this.timeoutPromise(config.timeout)
        ]);

        // Profile the website if enabled
        let profile: WebsiteProfile | undefined;
        if (config.includeProfiling) {
          try {
            // In real implementation, this would profile the actual site
            profile = await this.mockWebsiteProfile(domain);
          } catch (profileError) {
            this.logger.warn(`Failed to profile ${domain}:`, { error: profileError });
          }
        }

        return { testResult, profile };

      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        this.logger.warn(`Attempt ${attempt + 1} failed for ${domain}:`, { error: lastError.message });

        if (attempt < maxRetries) {
          await this.delay(1000 * (attempt + 1)); // Exponential backoff
        }
      }
    }

    this.logger.error(`All attempts failed for ${domain}:`, { error: lastError?.message });
    return null;
  }

  /**
   * Generate test summary with insights and recommendations
   */
  private generateSummary(results: CompatibilityTestResult[], profiles: WebsiteProfile[]): TestSummary {
    const summary: TestSummary = {
      byType: {},
      byCMS: {},
      byFramework: {},
      commonIssues: [],
      recommendations: []
    };

    // Group by website type
    for (const result of results) {
      const type = result.site.type;
      if (!summary.byType[type]) {
        summary.byType[type] = { passed: 0, failed: 0, score: 0 };
      }
      if (result.passed) {
        summary.byType[type].passed++;
      } else {
        summary.byType[type].failed++;
      }
      summary.byType[type].score += result.score;
    }

    // Average scores by type
    for (const type in summary.byType) {
      const total = summary.byType[type].passed + summary.byType[type].failed;
      if (total > 0) {
        summary.byType[type].score = summary.byType[type].score / total;
      }
    }

    // Group by CMS from profiles
    for (const profile of profiles) {
      const cms = profile.cms || 'None';
      const result = results.find(r => r.site.domain === profile.domain);
      if (result) {
        if (!summary.byCMS[cms]) {
          summary.byCMS[cms] = { passed: 0, failed: 0, score: 0 };
        }
        if (result.passed) {
          summary.byCMS[cms].passed++;
        } else {
          summary.byCMS[cms].failed++;
        }
        summary.byCMS[cms].score += result.score;
      }
    }

    // Average scores by CMS
    for (const cms in summary.byCMS) {
      const total = summary.byCMS[cms].passed + summary.byCMS[cms].failed;
      if (total > 0) {
        summary.byCMS[cms].score = summary.byCMS[cms].score / total;
      }
    }

    // Group by framework
    for (const profile of profiles) {
      const framework = profile.framework.name || 'None';
      const result = results.find(r => r.site.domain === profile.domain);
      if (result) {
        if (!summary.byFramework[framework]) {
          summary.byFramework[framework] = { passed: 0, failed: 0, score: 0 };
        }
        if (result.passed) {
          summary.byFramework[framework].passed++;
        } else {
          summary.byFramework[framework].failed++;
        }
        summary.byFramework[framework].score += result.score;
      }
    }

    // Average scores by framework
    for (const framework in summary.byFramework) {
      const total = summary.byFramework[framework].passed + summary.byFramework[framework].failed;
      if (total > 0) {
        summary.byFramework[framework].score = summary.byFramework[framework].score / total;
      }
    }

    // Analyze common issues
    const issueMap = new Map<string, { count: number; sites: string[] }>();
    for (const result of results) {
      for (const issue of result.issues) {
        const key = `${issue.category}: ${issue.description}`;
        if (!issueMap.has(key)) {
          issueMap.set(key, { count: 0, sites: [] });
        }
        const entry = issueMap.get(key)!;
        entry.count++;
        entry.sites.push(result.site.domain);
      }
    }

    summary.commonIssues = Array.from(issueMap.entries())
      .map(([issue, data]) => ({ issue, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Top 10 most common issues

    // Generate recommendations
    summary.recommendations = this.generateRecommendations(summary, results, profiles);

    return summary;
  }

  /**
   * Generate recommendations based on test results
   */
  private generateRecommendations(summary: TestSummary, results: CompatibilityTestResult[], profiles: WebsiteProfile[]): string[] {
    const recommendations: string[] = [];

    // Check for widespread issues
    const totalTests = results.length;
    const criticalIssues = summary.commonIssues.filter(issue =>
      issue.issue.includes('critical') && issue.count / totalTests > 0.2
    );

    if (criticalIssues.length > 0) {
      recommendations.push('Address critical compatibility issues that affect 20%+ of tested sites');
    }

    // Framework-specific recommendations
    for (const [framework, stats] of Object.entries(summary.byFramework)) {
      if (framework !== 'None' && stats.score < 70) {
        recommendations.push(`Improve compatibility with ${framework} framework (current score: ${stats.score.toFixed(1)})`);
      }
    }

    // CMS-specific recommendations
    for (const [cms, stats] of Object.entries(summary.byCMS)) {
      if (cms !== 'None' && stats.score < 70) {
        recommendations.push(`Enhance support for ${cms} CMS (current score: ${stats.score.toFixed(1)})`);
      }
    }

    // SPA-specific recommendations
    const spaResults = results.filter(r => r.site.spa);
    const spaScore = spaResults.length > 0 ? spaResults.reduce((sum, r) => sum + r.score, 0) / spaResults.length : 0;
    if (spaScore < 75) {
      recommendations.push('Improve Single Page Application (SPA) compatibility');
    }

    // CSP-specific recommendations
    const strictCSPResults = results.filter(r => r.site.csp === 'strict');
    const strictCSPScore = strictCSPResults.length > 0 ? strictCSPResults.reduce((sum, r) => sum + r.score, 0) / strictCSPResults.length : 0;
    if (strictCSPScore < 60) {
      recommendations.push('Implement better Content Security Policy (CSP) compliance');
    }

    // Performance recommendations
    const performanceIssues = results.filter(r =>
      r.issues.some(issue => issue.category === 'performance')
    ).length;
    if (performanceIssues / totalTests > 0.3) {
      recommendations.push('Optimize extension performance to reduce impact on page loading');
    }

    return recommendations;
  }

  /**
   * Generate HTML report
   */
  private async generateHTMLReport(result: TestRunResult): Promise<void> {
    const html = `
<!DOCTYPE html>
<html>
<head>
    <title>TruthTab Compatibility Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f5f5f5; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 20px; }
        .stat-card { background: white; border: 1px solid #ddd; padding: 15px; border-radius: 8px; text-align: center; }
        .stat-value { font-size: 24px; font-weight: bold; color: #333; }
        .stat-label { color: #666; font-size: 14px; }
        .passed { color: #28a745; }
        .failed { color: #dc3545; }
        .results-table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        .results-table th, .results-table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        .results-table th { background: #f8f9fa; }
        .score-high { color: #28a745; }
        .score-medium { color: #ffc107; }
        .score-low { color: #dc3545; }
        .recommendations { background: #e7f3ff; padding: 15px; border-radius: 8px; margin-top: 20px; }
        .chart { margin: 20px 0; }
    </style>
</head>
<body>
    <div class="header">
        <h1>TruthTab Compatibility Test Report</h1>
        <p>Generated on ${result.endTime.toLocaleString()}</p>
        <p>Test Duration: ${(result.duration / 1000).toFixed(1)} seconds</p>
    </div>

    <div class="summary">
        <div class="stat-card">
            <div class="stat-value">${result.totalSites}</div>
            <div class="stat-label">Total Sites Tested</div>
        </div>
        <div class="stat-card">
            <div class="stat-value passed">${result.passedSites}</div>
            <div class="stat-label">Sites Passed</div>
        </div>
        <div class="stat-card">
            <div class="stat-value failed">${result.failedSites}</div>
            <div class="stat-label">Sites Failed</div>
        </div>
        <div class="stat-card">
            <div class="stat-value">${result.averageScore.toFixed(1)}%</div>
            <div class="stat-label">Average Score</div>
        </div>
    </div>

    <h2>Test Results by Site</h2>
    <table class="results-table">
        <thead>
            <tr>
                <th>Site</th>
                <th>Type</th>
                <th>Status</th>
                <th>Score</th>
                <th>Issues</th>
                <th>SPA</th>
                <th>CSP</th>
            </tr>
        </thead>
        <tbody>
            ${result.results.map(r => `
                <tr>
                    <td>${r.site.domain}</td>
                    <td>${r.site.type}</td>
                    <td class="${r.passed ? 'passed' : 'failed'}">${r.passed ? 'PASSED' : 'FAILED'}</td>
                    <td class="${r.score >= 80 ? 'score-high' : r.score >= 60 ? 'score-medium' : 'score-low'}">${r.score.toFixed(1)}%</td>
                    <td>${r.issues.length}</td>
                    <td>${r.site.spa ? 'Yes' : 'No'}</td>
                    <td>${r.site.csp}</td>
                </tr>
            `).join('')}
        </tbody>
    </table>

    <h2>Summary by Category</h2>
    <div class="chart">
        <h3>By Website Type</h3>
        ${Object.entries(result.summary.byType).map(([type, stats]) => `
            <p><strong>${type}</strong>: ${stats.passed} passed, ${stats.failed} failed (${stats.score.toFixed(1)}% avg score)</p>
        `).join('')}
    </div>

    <h2>Common Issues</h2>
    <ul>
        ${result.summary.commonIssues.slice(0, 5).map(issue => `
            <li><strong>${issue.issue}</strong> - affects ${issue.count} sites: ${issue.sites.join(', ')}</li>
        `).join('')}
    </ul>

    <div class="recommendations">
        <h2>Recommendations</h2>
        <ul>
            ${result.summary.recommendations.map(rec => `<li>${rec}</li>`).join('')}
        </ul>
    </div>
</body>
</html>
    `;

    // In a real implementation, this would save the HTML file
    this.logger.info('HTML report generated (would be saved to file in production)');
  }

  /**
   * Save results to Chrome storage
   */
  private async saveResultsToStorage(result: TestRunResult): Promise<void> {
    try {
      await chrome.storage.local.set({
        'truthtab_compatibility_test_results': {
          ...result,
          // Remove large data to fit storage limits
          results: result.results.map(r => ({
            site: r.site,
            passed: r.passed,
            score: r.score,
            issueCount: r.issues.length,
            timestamp: r.timestamp
          }))
        }
      });
      this.logger.info('Test results saved to storage');
    } catch (error) {
      this.logger.error('Failed to save test results:', { error });
    }
  }

  // Helper methods for mock data generation

  private createBatches<T>(items: T[], batchSize: number): T[][] {
    const batches: T[][] = [];
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    return batches;
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private async timeoutPromise<T>(ms: number): Promise<T> {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Test timeout')), ms);
    });
  }

  private getDomainDisplayName(domain: string): string {
    const names: Record<string, string> = {
      'cnn.com': 'CNN',
      'bbc.com': 'BBC News',
      'nytimes.com': 'The New York Times',
      'reuters.com': 'Reuters',
      'washingtonpost.com': 'The Washington Post',
      'theguardian.com': 'The Guardian',
      'apnews.com': 'Associated Press',
      'npr.org': 'NPR',
      'wsj.com': 'Wall Street Journal',
      'usatoday.com': 'USA Today'
    };
    return names[domain] || domain;
  }

  private categorizeByDomain(domain: string): CompatibilityTestSite['type'] {
    if (this.MAJOR_NEWS_SITES.includes(domain)) return 'news';
    if (this.CMS_TEST_SITES.includes(domain)) return 'cms';
    if (this.SPA_TEST_SITES.includes(domain)) return 'social';
    return 'other';
  }

  private getExpectedSelectors(domain: string): string[] {
    const selectors: Record<string, string[]> = {
      'cnn.com': ['.article__content', '.l-container'],
      'bbc.com': ['[data-component="text-block"]', '.story-body'],
      'nytimes.com': ['.StoryBodyCompanionColumn', 'section[name="articleBody"]'],
      'reuters.com': ['.ArticleBodyWrapper', '.StandardArticleBody_body']
    };
    return selectors[domain] || ['article', 'main', '.content'];
  }

  private isSPADomain(domain: string): boolean {
    return this.SPA_TEST_SITES.includes(domain) ||
           ['medium.com', 'twitter.com', 'linkedin.com'].includes(domain);
  }

  private getExpectedCSP(domain: string): CompatibilityTestSite['csp'] {
    const strictCSP = ['nytimes.com', 'washingtonpost.com', 'wsj.com', 'twitter.com'];
    if (strictCSP.includes(domain)) return 'strict';
    return 'moderate';
  }

  private hasPaywall(domain: string): boolean {
    const paywallSites = ['nytimes.com', 'washingtonpost.com', 'wsj.com', 'bloomberg.com'];
    return paywallSites.includes(domain);
  }

  private async mockWebsiteProfile(domain: string): Promise<WebsiteProfile> {
    // This would be replaced with actual profiling in production
    return {
      domain,
      url: `https://${domain}`,
      type: this.categorizeByDomain(domain),
      framework: { name: null, version: null, confidence: 0, indicators: [] },
      cms: domain.includes('wordpress') ? 'WordPress' : null,
      isResponsive: true,
      isSPA: this.isSPADomain(domain),
      hasPaywall: this.hasPaywall(domain),
      cspPolicy: this.getExpectedCSP(domain),
      encoding: 'utf-8',
      language: 'en',
      contentSelectors: this.getExpectedSelectors(domain),
      performance: {
        pageLoadTime: Math.random() * 3000 + 1000,
        domReadyTime: Math.random() * 1000 + 500,
        resourceCount: Math.floor(Math.random() * 50) + 10,
        totalPageSize: Math.random() * 5000000 + 1000000,
        hasLazyLoading: Math.random() > 0.5,
        hasServiceWorker: Math.random() > 0.7
      },
      accessibility: {
        hasAriaLabels: Math.random() > 0.3,
        hasSemanticHTML: Math.random() > 0.2,
        hasSkipLinks: Math.random() > 0.8,
        colorContrast: 'good',
        keyboardNavigable: Math.random() > 0.4
      },
      compatibility: {
        textSelectionWorks: true,
        allowsInjection: true,
        supportsContextMenu: true,
        handlesKeyboardEvents: true,
        allowsExternalCSS: this.getExpectedCSP(domain) !== 'strict',
        allowsExternalJS: this.getExpectedCSP(domain) !== 'strict',
        hasConflictingExtensions: false
      },
      lastProfiled: new Date()
    };
  }
}

// Export singleton instance
export const compatibilityTestRunner = new CompatibilityTestRunner();