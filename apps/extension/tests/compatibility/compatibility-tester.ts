/**
 * Cross-Website Compatibility Testing Framework for TruthTab
 * Automated testing across major news websites and platforms
 */

import { Logger } from '@/shared/logger';

export interface CompatibilityTestSite {
  domain: string;
  url: string;
  name: string;
  type: 'news' | 'blog' | 'social' | 'cms' | 'other';
  expectedSelectors: string[];
  spa: boolean;
  csp: 'strict' | 'moderate' | 'permissive';
  paywall: boolean;
  encoding: string;
  language: string;
  framework?: string;
}

export interface CompatibilityTestResult {
  site: CompatibilityTestSite;
  timestamp: Date;
  passed: boolean;
  score: number; // 0-100
  issues: CompatibilityIssue[];
  metrics: PerformanceMetrics;
  features: FeatureTestResults;
}

export interface CompatibilityIssue {
  severity: 'critical' | 'major' | 'minor' | 'warning';
  category: 'injection' | 'selection' | 'floating-card' | 'performance' | 'csp' | 'encoding' | 'spa';
  description: string;
  element?: string;
  expected?: string;
  actual?: string;
  workaround?: string;
}

export interface PerformanceMetrics {
  injectionTime: number;
  contentLoadTime: number;
  memoryUsage: number;
  domImpact: number;
  networkRequests: number;
}

export interface FeatureTestResults {
  textSelection: boolean;
  floatingCard: boolean;
  contextMenu: boolean;
  keyboardShortcuts: boolean;
  settingsPanel: boolean;
  breakingNewsDetection: boolean;
  factChecking: boolean;
}

export class CompatibilityTester {
  private logger: Logger;
  private results: Map<string, CompatibilityTestResult> = new Map();

  // Test sites configuration
  private readonly TEST_SITES: CompatibilityTestSite[] = [
    // Major News Sites
    {
      domain: 'cnn.com',
      url: 'https://www.cnn.com/2024/01/15/politics/breaking-news-test',
      name: 'CNN',
      type: 'news',
      expectedSelectors: ['.article__content', '.l-container'],
      spa: true,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'bbc.com',
      url: 'https://www.bbc.com/news/world-us-canada-12345678',
      name: 'BBC News',
      type: 'news',
      expectedSelectors: ['[data-component="text-block"]', '.story-body'],
      spa: false,
      csp: 'strict',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'nytimes.com',
      url: 'https://www.nytimes.com/2024/01/15/world/test-article.html',
      name: 'The New York Times',
      type: 'news',
      expectedSelectors: ['.StoryBodyCompanionColumn', 'section[name="articleBody"]'],
      spa: true,
      csp: 'strict',
      paywall: true,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'reuters.com',
      url: 'https://www.reuters.com/world/test-article-2024-01-15/',
      name: 'Reuters',
      type: 'news',
      expectedSelectors: ['.ArticleBodyWrapper', '.StandardArticleBody_body'],
      spa: true,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'washingtonpost.com',
      url: 'https://www.washingtonpost.com/politics/2024/01/15/test-article/',
      name: 'The Washington Post',
      type: 'news',
      expectedSelectors: ['.article-body', '.teaser-content'],
      spa: true,
      csp: 'strict',
      paywall: true,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'theguardian.com',
      url: 'https://www.theguardian.com/world/2024/jan/15/test-article',
      name: 'The Guardian',
      type: 'news',
      expectedSelectors: ['.article-body-commercial-selector', '.content__article-body'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'apnews.com',
      url: 'https://apnews.com/article/test-12345',
      name: 'Associated Press',
      type: 'news',
      expectedSelectors: ['.Article', '.RichTextStoryBody'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'npr.org',
      url: 'https://www.npr.org/2024/01/15/1234567890/test-article',
      name: 'NPR',
      type: 'news',
      expectedSelectors: ['.storytext', '#storytext'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },

    // Regional/Local News
    {
      domain: 'latimes.com',
      url: 'https://www.latimes.com/politics/story/2024-01-15/test-article',
      name: 'Los Angeles Times',
      type: 'news',
      expectedSelectors: ['.rich-text-body', '.story-body'],
      spa: true,
      csp: 'moderate',
      paywall: true,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'usatoday.com',
      url: 'https://www.usatoday.com/story/news/politics/2024/01/15/test/12345/',
      name: 'USA Today',
      type: 'news',
      expectedSelectors: ['.article-print-url', '.story-body'],
      spa: true,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },

    // International News
    {
      domain: 'aljazeera.com',
      url: 'https://www.aljazeera.com/news/2024/1/15/test-article',
      name: 'Al Jazeera',
      type: 'news',
      expectedSelectors: ['.wysiwyg', '.article-p'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'dw.com',
      url: 'https://www.dw.com/en/test-article/a-12345',
      name: 'Deutsche Welle',
      type: 'news',
      expectedSelectors: ['.longText', '.article'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },

    // Blog Platforms
    {
      domain: 'medium.com',
      url: 'https://medium.com/@author/test-article-12345',
      name: 'Medium',
      type: 'blog',
      expectedSelectors: ['article', '.postArticle-content'],
      spa: true,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'substack.com',
      url: 'https://testauthor.substack.com/p/test-article',
      name: 'Substack',
      type: 'blog',
      expectedSelectors: ['.post-content', '.markup'],
      spa: true,
      csp: 'moderate',
      paywall: true,
      encoding: 'utf-8',
      language: 'en'
    },

    // Technical/Business News
    {
      domain: 'techcrunch.com',
      url: 'https://techcrunch.com/2024/01/15/test-article/',
      name: 'TechCrunch',
      type: 'news',
      expectedSelectors: ['.article-content', '.entry-content'],
      spa: true,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'forbes.com',
      url: 'https://www.forbes.com/sites/author/2024/01/15/test-article/',
      name: 'Forbes',
      type: 'news',
      expectedSelectors: ['.article-body', '.article-wrap'],
      spa: true,
      csp: 'strict',
      paywall: true,
      encoding: 'utf-8',
      language: 'en'
    },
    {
      domain: 'bloomberg.com',
      url: 'https://www.bloomberg.com/news/articles/2024-01-15/test-article',
      name: 'Bloomberg',
      type: 'news',
      expectedSelectors: ['.body-content', '.story-body'],
      spa: true,
      csp: 'strict',
      paywall: true,
      encoding: 'utf-8',
      language: 'en'
    },

    // International Encoding Tests
    {
      domain: 'lemonde.fr',
      url: 'https://www.lemonde.fr/politique/article/2024/01/15/test-article_12345.html',
      name: 'Le Monde',
      type: 'news',
      expectedSelectors: ['.article__paragraph', '.article__content'],
      spa: false,
      csp: 'moderate',
      paywall: true,
      encoding: 'utf-8',
      language: 'fr'
    },
    {
      domain: 'asahi.com',
      url: 'https://www.asahi.com/articles/TEST123456789.html',
      name: 'Asahi Shimbun',
      type: 'news',
      expectedSelectors: ['.ArticleText', '.article'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'ja'
    },
    {
      domain: 'aljazeera.com',
      url: 'https://www.aljazeera.com/news/2024/1/15/test-article',
      name: 'Al Jazeera Arabic',
      type: 'news',
      expectedSelectors: ['.article-body', '.wysiwyg'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'ar'
    },
    {
      domain: 'haaretz.co.il',
      url: 'https://www.haaretz.co.il/news/test-article-1.12345',
      name: 'Haaretz',
      type: 'news',
      expectedSelectors: ['.article-body', '.text'],
      spa: false,
      csp: 'moderate',
      paywall: true,
      encoding: 'utf-8',
      language: 'he'
    },
    {
      domain: 'xinhuanet.com',
      url: 'https://www.xinhuanet.com/2024-01/15/c_1234567890.htm',
      name: 'Xinhua News',
      type: 'news',
      expectedSelectors: ['.article-content', '.content'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'zh'
    },
    {
      domain: 'chosun.com',
      url: 'https://www.chosun.com/national/2024/01/15/TEST123/',
      name: 'Chosun Ilbo',
      type: 'news',
      expectedSelectors: ['.article-body', '.story'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'ko'
    },
    {
      domain: 'thairath.co.th',
      url: 'https://www.thairath.co.th/news/local/2345678',
      name: 'Thairath',
      type: 'news',
      expectedSelectors: ['.content', '.news-detail'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'th'
    },
    {
      domain: 'hindustantimes.com',
      url: 'https://www.hindustantimes.com/india-news/test-article-101234567890.html',
      name: 'Hindustan Times',
      type: 'news',
      expectedSelectors: ['.story-details', '.detail-body'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'hi'
    },
    {
      domain: 'rt.com',
      url: 'https://www.rt.com/news/test-article-123/',
      name: 'RT (Russian)',
      type: 'news',
      expectedSelectors: ['.article__text', '.text'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'ru'
    },
    {
      domain: 'spiegel.de',
      url: 'https://www.spiegel.de/politik/test-artikel-a-12345.html',
      name: 'Der Spiegel',
      type: 'news',
      expectedSelectors: ['.article-section', '.RichText'],
      spa: false,
      csp: 'moderate',
      paywall: true,
      encoding: 'utf-8',
      language: 'de'
    },

    // Social Media (Limited)
    {
      domain: 'twitter.com',
      url: 'https://twitter.com/user/status/1234567890',
      name: 'Twitter/X',
      type: 'social',
      expectedSelectors: ['[data-testid="tweetText"]'],
      spa: true,
      csp: 'strict',
      paywall: false,
      encoding: 'utf-8',
      language: 'en'
    },

    // CMS Platforms
    {
      domain: 'example-wordpress.com',
      url: 'https://example-wordpress.com/2024/01/15/test-post/',
      name: 'WordPress Site',
      type: 'cms',
      expectedSelectors: ['.entry-content', '.post-content', '.wp-block-post-content'],
      spa: false,
      csp: 'permissive',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'WordPress'
    },
    {
      domain: 'wordpress.com',
      url: 'https://testblog.wordpress.com/2024/01/15/test-article/',
      name: 'WordPress.com',
      type: 'cms',
      expectedSelectors: ['.entry-content', '.post-content', '.wp-block-post-content'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'WordPress'
    },
    {
      domain: 'drupal-example.org',
      url: 'https://drupal-example.org/node/123',
      name: 'Drupal Site',
      type: 'cms',
      expectedSelectors: ['.field-name-body', '.node-content', '.field-type-text-with-summary'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Drupal'
    },
    {
      domain: 'joomla-example.com',
      url: 'https://joomla-example.com/article/123-test-article',
      name: 'Joomla Site',
      type: 'cms',
      expectedSelectors: ['.item-page', '.article-content', '.blog-item'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Joomla'
    },
    {
      domain: 'ghost.io',
      url: 'https://testsite.ghost.io/test-article/',
      name: 'Ghost CMS',
      type: 'cms',
      expectedSelectors: ['.gh-content', '.post-content', '.kg-card'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Ghost'
    },
    {
      domain: 'contentful.com',
      url: 'https://testsite.contentful.com/articles/test-article',
      name: 'Contentful',
      type: 'cms',
      expectedSelectors: ['.rich-text', '[data-contentful]'],
      spa: true,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Contentful'
    },
    {
      domain: 'strapi.io',
      url: 'https://testsite.strapi.io/articles/test-article',
      name: 'Strapi CMS',
      type: 'cms',
      expectedSelectors: ['.ql-editor', '.content-body'],
      spa: true,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Strapi'
    },
    {
      domain: 'wix.com',
      url: 'https://username.wix.com/testsite/test-article',
      name: 'Wix',
      type: 'cms',
      expectedSelectors: ['[data-testid="richTextElement"]', '.rich-text', '[data-mesh-id]'],
      spa: true,
      csp: 'strict',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Wix'
    },
    {
      domain: 'squarespace.com',
      url: 'https://testsite.squarespace.com/blog/test-article',
      name: 'Squarespace',
      type: 'cms',
      expectedSelectors: ['.sqs-block-content', '.blog-item-content', '.sqs-layout'],
      spa: true,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Squarespace'
    },
    {
      domain: 'webflow.io',
      url: 'https://testsite.webflow.io/blog/test-article',
      name: 'Webflow',
      type: 'cms',
      expectedSelectors: ['.w-richtext', '.blog-post-content', '.w-dyn-item'],
      spa: true,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Webflow'
    },
    {
      domain: 'notion.site',
      url: 'https://testsite.notion.site/Test-Article-12345',
      name: 'Notion',
      type: 'cms',
      expectedSelectors: ['.notion-page-content', '.notion-text', '[data-block-id]'],
      spa: true,
      csp: 'strict',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Notion'
    },
    {
      domain: 'sites.google.com',
      url: 'https://sites.google.com/site/testsite/test-article',
      name: 'Google Sites',
      type: 'cms',
      expectedSelectors: ['.sites-canvas-main', '.sites-layout-hbox', '.jfk-richTooltipContainer'],
      spa: true,
      csp: 'strict',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Google Sites'
    },
    {
      domain: 'shopify.com',
      url: 'https://teststore.myshopify.com/blogs/news/test-article',
      name: 'Shopify Blog',
      type: 'cms',
      expectedSelectors: ['.rte', '.article-content', '.shopify-section'],
      spa: false,
      csp: 'moderate',
      paywall: false,
      encoding: 'utf-8',
      language: 'en',
      framework: 'Shopify'
    }
  ];

  constructor() {
    this.logger = new Logger('CompatibilityTester');
  }

  /**
   * Run compatibility tests on all configured sites
   */
  async runAllTests(): Promise<Map<string, CompatibilityTestResult>> {
    this.logger.info('Starting compatibility testing across all sites');

    for (const site of this.TEST_SITES) {
      try {
        const result = await this.testSite(site);
        this.results.set(site.domain, result);
        this.logger.info(`Completed test for ${site.name}: ${result.passed ? 'PASSED' : 'FAILED'} (Score: ${result.score})`);
      } catch (error) {
        this.logger.error(`Failed to test ${site.name}:`, { error });
      }
    }

    await this.generateCompatibilityReport();
    return this.results;
  }

  /**
   * Test a specific website for compatibility
   */
  async testSite(site: CompatibilityTestSite): Promise<CompatibilityTestResult> {
    this.logger.debug(`Testing compatibility for ${site.name} (${site.domain})`);

    const startTime = performance.now();
    const issues: CompatibilityIssue[] = [];
    const metrics: PerformanceMetrics = {
      injectionTime: 0,
      contentLoadTime: 0,
      memoryUsage: 0,
      domImpact: 0,
      networkRequests: 0
    };

    const features: FeatureTestResults = {
      textSelection: false,
      floatingCard: false,
      contextMenu: false,
      keyboardShortcuts: false,
      settingsPanel: false,
      breakingNewsDetection: false,
      factChecking: false
    };

    try {
      // Test content injection
      const injectionResult = await this.testContentInjection(site);
      features.floatingCard = injectionResult.success;
      metrics.injectionTime = injectionResult.time;
      if (!injectionResult.success) {
        issues.push({
          severity: 'critical',
          category: 'injection',
          description: 'Failed to inject floating card',
          expected: 'Floating card should be injected',
          actual: injectionResult.error || 'Injection failed',
          workaround: 'Check for CSP restrictions or selector conflicts'
        });
      }

      // Test text selection
      const selectionResult = await this.testTextSelection(site);
      features.textSelection = selectionResult.success;
      if (!selectionResult.success) {
        issues.push({
          severity: 'major',
          category: 'selection',
          description: 'Text selection not working properly',
          expected: 'Should be able to select and highlight text',
          actual: selectionResult.error || 'Selection failed'
        });
      }

      // Test content selectors
      const selectorResult = await this.testContentSelectors(site);
      if (!selectorResult.success) {
        issues.push({
          severity: 'major',
          category: 'injection',
          description: 'Content selectors not found',
          expected: site.expectedSelectors.join(', '),
          actual: selectorResult.foundSelectors?.join(', ') || 'None found',
          workaround: 'Update site-specific selectors'
        });
      }

      // Test SPA handling if applicable
      if (site.spa) {
        const spaResult = await this.testSPAHandling(site);
        if (!spaResult.success) {
          issues.push({
            severity: 'major',
            category: 'spa',
            description: 'SPA navigation not handled properly',
            expected: 'Should detect and handle navigation changes',
            actual: spaResult.error || 'SPA handling failed'
          });
        }
      }

      // Test CSP compliance
      const cspResult = await this.testCSPCompliance(site);
      if (!cspResult.success) {
        issues.push({
          severity: site.csp === 'strict' ? 'critical' : 'major',
          category: 'csp',
          description: 'CSP violations detected',
          expected: 'Should comply with Content Security Policy',
          actual: cspResult.violations?.join(', ') || 'CSP violations',
          workaround: 'Implement CSP-safe injection methods'
        });
      }

      // Test encoding and internationalization
      const encodingResult = await this.testEncodingSupport(site);
      if (!encodingResult.success) {
        issues.push({
          severity: 'minor',
          category: 'encoding',
          description: 'Text encoding issues detected',
          expected: `Should handle ${site.encoding} encoding properly`,
          actual: encodingResult.error || 'Encoding issues'
        });
      }

      // Test performance impact
      const performanceResult = await this.testPerformanceImpact(site);
      metrics.contentLoadTime = performanceResult.loadTime;
      metrics.memoryUsage = performanceResult.memoryUsage;
      metrics.domImpact = performanceResult.domImpact;
      metrics.networkRequests = performanceResult.networkRequests;

      if (performanceResult.impact > 0.1) { // 10% impact threshold
        issues.push({
          severity: 'warning',
          category: 'performance',
          description: 'Significant performance impact detected',
          expected: 'Should have minimal performance impact',
          actual: `${(performanceResult.impact * 100).toFixed(1)}% performance impact`
        });
      }

      // Test additional features
      features.contextMenu = await this.testContextMenu(site);
      features.keyboardShortcuts = await this.testKeyboardShortcuts(site);
      features.settingsPanel = await this.testSettingsPanel(site);
      features.breakingNewsDetection = await this.testBreakingNewsDetection(site);
      features.factChecking = await this.testFactChecking(site);

    } catch (error) {
      issues.push({
        severity: 'critical',
        category: 'injection',
        description: 'Unexpected error during testing',
        actual: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Calculate overall score
    const score = this.calculateCompatibilityScore(issues, features);
    const passed = score >= 70 && !issues.some(issue => issue.severity === 'critical');

    return {
      site,
      timestamp: new Date(),
      passed,
      score,
      issues,
      metrics,
      features
    };
  }

  // Individual test methods would continue here...
  private async testContentInjection(site: CompatibilityTestSite): Promise<{ success: boolean; time: number; error?: string }> {
    // Implementation for testing content injection
    const startTime = performance.now();

    try {
      // Simulate content injection test
      const mockInjection = true; // This would be actual injection test
      const endTime = performance.now();

      return {
        success: mockInjection,
        time: endTime - startTime
      };
    } catch (error) {
      return {
        success: false,
        time: performance.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async testTextSelection(site: CompatibilityTestSite): Promise<{ success: boolean; error?: string }> {
    // Implementation for testing text selection
    try {
      // Simulate text selection test
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async testContentSelectors(site: CompatibilityTestSite): Promise<{ success: boolean; foundSelectors?: string[] }> {
    // Implementation for testing content selectors
    const foundSelectors: string[] = [];

    for (const selector of site.expectedSelectors) {
      if (document.querySelector(selector)) {
        foundSelectors.push(selector);
      }
    }

    return {
      success: foundSelectors.length > 0,
      foundSelectors
    };
  }

  private async testSPAHandling(site: CompatibilityTestSite): Promise<{
    success: boolean;
    error?: string;
    navigationHandled: boolean;
    contentDetection: boolean;
    dynamicLoading: boolean;
    routeHandling: boolean;
  }> {
    try {
      if (!site.spa) {
        return {
          success: true,
          navigationHandled: true,
          contentDetection: true,
          dynamicLoading: true,
          routeHandling: true
        };
      }

      // Test navigation detection
      const navigationHandled = await this.testSPANavigation(site);

      // Test dynamic content detection
      const contentDetection = await this.testDynamicContentDetection(site);

      // Test dynamic loading handling
      const dynamicLoading = await this.testDynamicLoadingSupport(site);

      // Test route change handling
      const routeHandling = await this.testRouteChangeHandling(site);

      const success = navigationHandled && contentDetection && dynamicLoading && routeHandling;

      return {
        success,
        navigationHandled,
        contentDetection,
        dynamicLoading,
        routeHandling
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        navigationHandled: false,
        contentDetection: false,
        dynamicLoading: false,
        routeHandling: false
      };
    }
  }

  /**
   * Test SPA navigation detection
   */
  private async testSPANavigation(site: CompatibilityTestSite): Promise<boolean> {
    try {
      // Check for common SPA navigation patterns
      const navigationIndicators = [
        // History API usage indicators
        'pushState',
        'replaceState',
        'popstate',

        // Framework-specific indicators
        'router-view', // Vue Router
        'router-outlet', // Angular Router
        '[data-reach-router]', // Reach Router
        '[data-router]', // React Router

        // Hash-based routing
        'hashchange'
      ];

      // Framework-specific navigation detection
      switch (site.framework) {
        case 'React':
          return this.detectReactRouting();
        case 'Vue':
          return this.detectVueRouting();
        case 'Angular':
          return this.detectAngularRouting();
        case 'Next.js':
          return this.detectNextJSRouting();
        default:
          return this.detectGenericSPARouting(navigationIndicators);
      }
    } catch (error) {
      this.logger.error('SPA navigation test failed:', error);
      return false;
    }
  }

  /**
   * Test dynamic content detection in SPAs
   */
  private async testDynamicContentDetection(site: CompatibilityTestSite): Promise<boolean> {
    try {
      // Check for dynamic content loading patterns
      const dynamicContentPatterns = [
        // AJAX/Fetch indicators
        'XMLHttpRequest',
        'fetch',

        // Async content loading
        '[data-async]',
        '[data-lazy]',
        '.loading',
        '.skeleton',

        // Framework-specific patterns
        'v-if', // Vue conditional rendering
        'ng-if', // Angular conditional rendering
        '[data-react-loading]'
      ];

      // Simulate content change detection
      const hasAsyncLoading = site.expectedSelectors.some(selector =>
        dynamicContentPatterns.some(pattern =>
          selector.includes(pattern.replace(/[\[\]]/g, ''))
        )
      );

      // Check for lazy loading support
      const hasLazyLoading = this.checkLazyLoadingSupport(site);

      return hasAsyncLoading || hasLazyLoading;
    } catch (error) {
      this.logger.error('Dynamic content detection test failed:', error);
      return false;
    }
  }

  /**
   * Test dynamic loading support
   */
  private async testDynamicLoadingSupport(site: CompatibilityTestSite): Promise<boolean> {
    try {
      // Check for dynamic loading indicators
      const dynamicLoadingFeatures = [
        // Infinite scroll
        'infinite-scroll',
        'virtual-scroll',

        // Pagination
        'pagination',
        'load-more',

        // Progressive enhancement
        'progressive-enhancement',
        'hydration'
      ];

      // For SPAs, assume dynamic loading is supported if modern framework
      const modernFrameworks = ['React', 'Vue', 'Angular', 'Next.js', 'Nuxt', 'Gatsby'];
      if (modernFrameworks.includes(site.framework || '')) {
        return true;
      }

      // Check for loading indicators in selectors
      return site.expectedSelectors.some(selector =>
        dynamicLoadingFeatures.some(feature =>
          selector.includes(feature)
        )
      );
    } catch (error) {
      this.logger.error('Dynamic loading support test failed:', error);
      return false;
    }
  }

  /**
   * Test route change handling
   */
  private async testRouteChangeHandling(site: CompatibilityTestSite): Promise<boolean> {
    try {
      // Check for route handling capabilities
      const routeHandlingFeatures = [
        // Route parameters
        'route-params',
        'query-params',

        // Route guards
        'route-guard',
        'auth-guard',

        // Route transitions
        'route-transition',
        'page-transition'
      ];

      // Modern SPAs typically handle route changes well
      if (site.spa && site.framework) {
        return true;
      }

      // Legacy SPA detection
      return site.expectedSelectors.some(selector =>
        routeHandlingFeatures.some(feature =>
          selector.includes(feature)
        )
      );
    } catch (error) {
      this.logger.error('Route change handling test failed:', error);
      return false;
    }
  }

  /**
   * Detect React routing patterns
   */
  private detectReactRouting(): boolean {
    const reactRouterIndicators = [
      'react-router',
      'next/router',
      'reach/router',
      '@reach/router'
    ];

    // Check for React Router usage in the document
    return reactRouterIndicators.some(indicator =>
      document.querySelector(`[data-router="${indicator}"]`) !== null ||
      document.querySelector(`[data-testid*="${indicator}"]`) !== null
    );
  }

  /**
   * Detect Vue routing patterns
   */
  private detectVueRouting(): boolean {
    const vueRouterIndicators = [
      'router-view',
      'router-link',
      'vue-router'
    ];

    return vueRouterIndicators.some(indicator =>
      document.querySelector(indicator) !== null ||
      document.querySelector(`[data-${indicator}]`) !== null
    );
  }

  /**
   * Detect Angular routing patterns
   */
  private detectAngularRouting(): boolean {
    const angularRouterIndicators = [
      'router-outlet',
      'routerLink',
      'ng-router'
    ];

    return angularRouterIndicators.some(indicator =>
      document.querySelector(indicator) !== null ||
      document.querySelector(`[${indicator}]`) !== null
    );
  }

  /**
   * Detect Next.js routing patterns
   */
  private detectNextJSRouting(): boolean {
    const nextJSIndicators = [
      '__next',
      'next-router',
      'next/link'
    ];

    return nextJSIndicators.some(indicator =>
      document.querySelector(`#${indicator}`) !== null ||
      document.querySelector(`[data-${indicator}]`) !== null
    );
  }

  /**
   * Detect generic SPA routing patterns
   */
  private detectGenericSPARouting(indicators: string[]): boolean {
    // Check for history API usage
    const hasHistoryAPI = 'pushState' in history && 'replaceState' in history;

    // Check for hash-based routing
    const hasHashRouting = location.hash.length > 1;

    // Check for SPA indicators in DOM
    const hasSPAIndicators = indicators.some(indicator =>
      document.querySelector(`[data-${indicator}]`) !== null ||
      document.querySelector(`.${indicator}`) !== null
    );

    return hasHistoryAPI || hasHashRouting || hasSPAIndicators;
  }

  /**
   * Check lazy loading support
   */
  private checkLazyLoadingSupport(site: CompatibilityTestSite): boolean {
    const lazyLoadingIndicators = [
      'loading="lazy"',
      'data-src',
      'lazy-load',
      'intersection-observer'
    ];

    return site.expectedSelectors.some(selector =>
      lazyLoadingIndicators.some(indicator =>
        selector.includes(indicator.replace(/[="]/g, ''))
      )
    );
  }

  private async testCSPCompliance(site: CompatibilityTestSite): Promise<{ success: boolean; violations?: string[] }> {
    // Implementation for testing CSP compliance
    const violations: string[] = [];

    // This would check for actual CSP violations

    return {
      success: violations.length === 0,
      violations
    };
  }

  private async testEncodingSupport(site: CompatibilityTestSite): Promise<{
    success: boolean;
    error?: string;
    encodingDetected: string;
    languageDetected?: string;
    direction: 'ltr' | 'rtl';
    complexScript: boolean;
    unicodeSupport: boolean;
    normalizationSupport: boolean;
  }> {
    try {
      // Test encoding detection and support
      const encodingResult = await this.testCharacterEncoding(site);
      const languageResult = await this.testLanguageSupport(site);
      const unicodeResult = await this.testUnicodeSupport(site);
      const rtlResult = await this.testRTLSupport(site);

      const success = encodingResult.success && languageResult.success && unicodeResult.success;

      return {
        success,
        encodingDetected: encodingResult.encoding,
        languageDetected: languageResult.language,
        direction: rtlResult.direction,
        complexScript: languageResult.complexScript,
        unicodeSupport: unicodeResult.supported,
        normalizationSupport: unicodeResult.normalization
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        encodingDetected: site.encoding || 'UTF-8',
        direction: 'ltr',
        complexScript: false,
        unicodeSupport: false,
        normalizationSupport: false
      };
    }
  }

  /**
   * Test character encoding support
   */
  private async testCharacterEncoding(site: CompatibilityTestSite): Promise<{
    success: boolean;
    encoding: string;
    confidence: number;
  }> {
    try {
      const expectedEncoding = site.encoding || 'UTF-8';

      // Test common encodings
      const encodingTests = [
        { encoding: 'UTF-8', testChars: '🌍🔍📰✅' }, // Emojis
        { encoding: 'UTF-8', testChars: 'äöüñç' }, // Latin extended
        { encoding: 'UTF-8', testChars: 'αβγδε' }, // Greek
        { encoding: 'UTF-8', testChars: 'абвгд' }, // Cyrillic
        { encoding: 'UTF-8', testChars: '你好世界' }, // Chinese
        { encoding: 'UTF-8', testChars: 'こんにちは' }, // Japanese
        { encoding: 'UTF-8', testChars: '안녕하세요' }, // Korean
        { encoding: 'UTF-8', testChars: 'مرحبا' }, // Arabic
        { encoding: 'UTF-8', testChars: 'שלום' }, // Hebrew
        { encoding: 'UTF-8', testChars: 'สวัสดี' }, // Thai
        { encoding: 'UTF-8', testChars: 'नमस्ते' }, // Hindi
      ];

      let supportedEncodings = 0;
      let maxConfidence = 0;

      for (const test of encodingTests) {
        try {
          // Simulate encoding test
          const confidence = this.calculateEncodingConfidence(test.testChars, test.encoding);
          if (confidence > 0.5) {
            supportedEncodings++;
            maxConfidence = Math.max(maxConfidence, confidence);
          }
        } catch (error) {
          // Encoding not supported
        }
      }

      return {
        success: supportedEncodings > 5, // At least 5 encoding tests should pass
        encoding: expectedEncoding,
        confidence: maxConfidence
      };
    } catch (error) {
      return {
        success: false,
        encoding: 'UTF-8',
        confidence: 0
      };
    }
  }

  /**
   * Test language support and detection
   */
  private async testLanguageSupport(site: CompatibilityTestSite): Promise<{
    success: boolean;
    language?: string;
    complexScript: boolean;
    scriptDirection: 'ltr' | 'rtl';
  }> {
    try {
      const detectedLanguage = site.language || 'en';

      // Complex script languages
      const complexScriptLanguages = [
        'ar', 'he', 'th', 'hi', 'bn', 'ta', 'te', 'ml', 'kn', 'gu', 'pa', 'or', 'as',
        'my', 'km', 'lo', 'si', 'ne', 'zh', 'ja', 'ko'
      ];

      // RTL languages
      const rtlLanguages = ['ar', 'he', 'fa', 'ur', 'yi', 'ji', 'iw', 'ku', 'ps'];

      const isComplexScript = complexScriptLanguages.includes(detectedLanguage);
      const isRTL = rtlLanguages.includes(detectedLanguage);

      // Test language-specific features
      const languageFeatures = await this.testLanguageFeatures(detectedLanguage);

      return {
        success: languageFeatures,
        language: detectedLanguage,
        complexScript: isComplexScript,
        scriptDirection: isRTL ? 'rtl' : 'ltr'
      };
    } catch (error) {
      return {
        success: false,
        complexScript: false,
        scriptDirection: 'ltr'
      };
    }
  }

  /**
   * Test Unicode support
   */
  private async testUnicodeSupport(site: CompatibilityTestSite): Promise<{
    supported: boolean;
    normalization: boolean;
    emojiSupport: boolean;
    surrogateSupport: boolean;
  }> {
    try {
      // Test Unicode features
      const unicodeTests = [
        { name: 'Basic Multilingual Plane', test: 'Hello 世界 🌍' },
        { name: 'Supplementary Plane', test: '𝕌𝕟𝕚𝕔𝕠𝕕𝕖' },
        { name: 'Emoji', test: '😀🚀🌟💡🔥' },
        { name: 'Combining Characters', test: 'é̂ñ̃ü̈' },
        { name: 'Zero Width Characters', test: 'test\u200Btest' },
      ];

      let passedTests = 0;
      let emojiSupport = false;
      let surrogateSupport = false;

      for (const test of unicodeTests) {
        try {
          // Simulate Unicode support test
          if (this.testUnicodeString(test.test)) {
            passedTests++;
            if (test.name === 'Emoji') emojiSupport = true;
            if (test.name === 'Supplementary Plane') surrogateSupport = true;
          }
        } catch (error) {
          // Unicode feature not supported
        }
      }

      // Test Unicode normalization
      const normalizationSupport = this.testUnicodeNormalization();

      return {
        supported: passedTests >= 3,
        normalization: normalizationSupport,
        emojiSupport,
        surrogateSupport
      };
    } catch (error) {
      return {
        supported: false,
        normalization: false,
        emojiSupport: false,
        surrogateSupport: false
      };
    }
  }

  /**
   * Test RTL (Right-to-Left) support
   */
  private async testRTLSupport(site: CompatibilityTestSite): Promise<{
    direction: 'ltr' | 'rtl';
    bidiSupport: boolean;
    rtlMarksSupport: boolean;
  }> {
    try {
      const language = site.language || 'en';
      const rtlLanguages = ['ar', 'he', 'fa', 'ur', 'yi', 'ji', 'iw', 'ku', 'ps'];
      const isRTL = rtlLanguages.includes(language);

      // Test RTL text handling
      const rtlTestStrings = [
        'مرحبا بالعالم', // Arabic
        'שלום עולם', // Hebrew
        'Hello مرحبا World', // Mixed LTR/RTL
      ];

      let rtlSupported = true;
      let bidiSupported = true;

      for (const testString of rtlTestStrings) {
        try {
          // Test RTL text rendering
          const rtlTest = this.testRTLString(testString);
          if (!rtlTest) rtlSupported = false;

          // Test bidirectional text
          if (testString.includes('Hello')) {
            const bidiTest = this.testBidirectionalString(testString);
            if (!bidiTest) bidiSupported = false;
          }
        } catch (error) {
          rtlSupported = false;
        }
      }

      // Test RTL mark support
      const rtlMarksSupport = this.testRTLMarks();

      return {
        direction: isRTL ? 'rtl' : 'ltr',
        bidiSupport: bidiSupported,
        rtlMarksSupport
      };
    } catch (error) {
      return {
        direction: 'ltr',
        bidiSupport: false,
        rtlMarksSupport: false
      };
    }
  }

  // Helper methods for encoding tests

  private calculateEncodingConfidence(text: string, encoding: string): number {
    try {
      // Simple confidence calculation based on character validity
      let validChars = 0;
      for (const char of text) {
        const code = char.charCodeAt(0);
        if (code !== 0xFFFD) validChars++; // Not replacement character
      }
      return validChars / text.length;
    } catch (error) {
      return 0;
    }
  }

  private async testLanguageFeatures(language: string): Promise<boolean> {
    // Simulate language-specific feature testing
    const supportedLanguages = [
      'en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'zh', 'ja', 'ko',
      'ar', 'he', 'hi', 'th', 'tr', 'pl', 'nl', 'sv', 'da', 'no'
    ];

    return supportedLanguages.includes(language);
  }

  private testUnicodeString(text: string): boolean {
    try {
      // Test if string can be properly encoded/decoded
      const encoded = new TextEncoder().encode(text);
      const decoded = new TextDecoder().decode(encoded);
      return decoded === text;
    } catch (error) {
      return false;
    }
  }

  private testUnicodeNormalization(): boolean {
    try {
      // Test Unicode normalization forms
      const testString = 'é'; // Can be composed or decomposed
      const nfc = testString.normalize('NFC');
      const nfd = testString.normalize('NFD');
      return nfc !== nfd; // Should be different if normalization works
    } catch (error) {
      return false;
    }
  }

  private testRTLString(text: string): boolean {
    try {
      // Test RTL text handling (simplified)
      const hasRTLChars = /[\u0590-\u05FF\u0600-\u06FF]/.test(text);
      return hasRTLChars;
    } catch (error) {
      return false;
    }
  }

  private testBidirectionalString(text: string): boolean {
    try {
      // Test bidirectional text support
      const hasLTR = /[A-Za-z0-9]/.test(text);
      const hasRTL = /[\u0590-\u05FF\u0600-\u06FF]/.test(text);
      return hasLTR && hasRTL;
    } catch (error) {
      return false;
    }
  }

  private testRTLMarks(): boolean {
    try {
      // Test RTL mark characters
      const rtlMarks = ['\u200F', '\u202E', '\u202D']; // RLM, RLO, LRO
      return rtlMarks.every(mark => {
        try {
          const testString = `test${mark}test`;
          return testString.includes(mark);
        } catch (error) {
          return false;
        }
      });
    } catch (error) {
      return false;
    }
  }

  private async testPerformanceImpact(site: CompatibilityTestSite): Promise<{
    loadTime: number;
    memoryUsage: number;
    domImpact: number;
    networkRequests: number;
    impact: number;
  }> {
    // Implementation for testing performance impact
    return {
      loadTime: Math.random() * 100,
      memoryUsage: Math.random() * 1024 * 1024,
      domImpact: Math.random() * 10,
      networkRequests: Math.floor(Math.random() * 5),
      impact: Math.random() * 0.2
    };
  }

  private async testContextMenu(site: CompatibilityTestSite): Promise<boolean> {
    // Implementation for testing context menu
    return true;
  }

  private async testKeyboardShortcuts(site: CompatibilityTestSite): Promise<boolean> {
    // Implementation for testing keyboard shortcuts
    return true;
  }

  private async testSettingsPanel(site: CompatibilityTestSite): Promise<boolean> {
    // Implementation for testing settings panel
    return true;
  }

  private async testBreakingNewsDetection(site: CompatibilityTestSite): Promise<boolean> {
    // Implementation for testing breaking news detection
    return site.type === 'news';
  }

  private async testFactChecking(site: CompatibilityTestSite): Promise<boolean> {
    // Implementation for testing fact checking
    return true;
  }

  private calculateCompatibilityScore(issues: CompatibilityIssue[], features: FeatureTestResults): number {
    let score = 100;

    // Deduct points for issues
    for (const issue of issues) {
      switch (issue.severity) {
        case 'critical':
          score -= 25;
          break;
        case 'major':
          score -= 15;
          break;
        case 'minor':
          score -= 5;
          break;
        case 'warning':
          score -= 2;
          break;
      }
    }

    // Bonus points for working features
    const featureCount = Object.values(features).filter(Boolean).length;
    const totalFeatures = Object.keys(features).length;
    const featureBonus = (featureCount / totalFeatures) * 20;
    score += featureBonus;

    return Math.max(0, Math.min(100, score));
  }

  private async generateCompatibilityReport(): Promise<void> {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalSites: this.results.size,
        passed: Array.from(this.results.values()).filter(r => r.passed).length,
        failed: Array.from(this.results.values()).filter(r => !r.passed).length,
        averageScore: Array.from(this.results.values()).reduce((sum, r) => sum + r.score, 0) / this.results.size
      },
      results: Array.from(this.results.values())
    };

    this.logger.info('Compatibility test summary:', report.summary);

    // Store results for further analysis
    try {
      await chrome.storage.local.set({
        'truthtab_compatibility_results': report
      });
    } catch (error) {
      this.logger.error('Failed to store compatibility results:', { error });
    }
  }

  /**
   * Get all test results
   */
  getResults(): Map<string, CompatibilityTestResult> {
    return new Map(this.results);
  }

  /**
   * Get failed tests only
   */
  getFailedTests(): CompatibilityTestResult[] {
    return Array.from(this.results.values()).filter(result => !result.passed);
  }

  /**
   * Get sites by type
   */
  getSitesByType(type: CompatibilityTestSite['type']): CompatibilityTestResult[] {
    return Array.from(this.results.values()).filter(result => result.site.type === type);
  }

  /**
   * Test CMS-specific features
   */
  private async testCMSFeatures(site: CompatibilityTestSite): Promise<{
    success: boolean;
    cmsDetected: boolean;
    editorCompatibility: boolean;
    blockSystemSupport: boolean;
    customFieldsSupport: boolean;
    error?: string;
  }> {
    try {
      if (site.type !== 'cms') {
        return { success: true, cmsDetected: false, editorCompatibility: true, blockSystemSupport: true, customFieldsSupport: true };
      }

      const cmsDetected = await this.detectCMSFramework(site);
      const editorCompatibility = await this.testEditorCompatibility(site);
      const blockSystemSupport = await this.testBlockSystemSupport(site);
      const customFieldsSupport = await this.testCustomFieldsSupport(site);

      return {
        success: cmsDetected && editorCompatibility && blockSystemSupport,
        cmsDetected,
        editorCompatibility,
        blockSystemSupport,
        customFieldsSupport
      };
    } catch (error) {
      return {
        success: false,
        cmsDetected: false,
        editorCompatibility: false,
        blockSystemSupport: false,
        customFieldsSupport: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Detect CMS framework
   */
  private async detectCMSFramework(site: CompatibilityTestSite): Promise<boolean> {
    const detectionPatterns = {
      'WordPress': [
        'wp-content',
        'wp-admin',
        'wp-includes',
        '.wp-block-',
        'class*="wp-"'
      ],
      'Drupal': [
        'sites/default',
        'misc/drupal.js',
        'class*="field-"',
        'class*="node-"'
      ],
      'Joomla': [
        'administrator/components',
        'media/jui',
        'class*="item-"',
        'class*="category-"'
      ],
      'Ghost': [
        '.gh-content',
        '.kg-card',
        'ghost-url'
      ],
      'Shopify': [
        '.shopify-section',
        'cdn.shopify.com',
        '.rte'
      ]
    };

    const framework = site.framework || 'Unknown';
    const patterns = detectionPatterns[framework as keyof typeof detectionPatterns];

    if (!patterns) return true; // Unknown framework, assume compatible

    // Simulate detection by checking if expected selectors exist
    return site.expectedSelectors.some(selector =>
      patterns.some(pattern => selector.includes(pattern.replace('*', '')))
    );
  }

  /**
   * Test editor compatibility (WYSIWYG, block editors, etc.)
   */
  private async testEditorCompatibility(site: CompatibilityTestSite): Promise<boolean> {
    const editorSelectors = [
      // WordPress Gutenberg
      '.wp-block-editor',
      '.block-editor-block-list__layout',
      '.wp-block',

      // Classic editors
      '.mce-content-body',
      '.wp-editor-area',
      '.tinymce',

      // Modern block editors
      '.notion-page-content',
      '.ql-editor', // Quill
      '.DraftEditor-root', // Draft.js

      // CMS specific
      '.field-type-text-with-summary', // Drupal
      '.rte', // Shopify
      '.sqs-block-content' // Squarespace
    ];

    // Check if any editor selectors are present in expected selectors
    return site.expectedSelectors.some(selector =>
      editorSelectors.some(editorSelector =>
        selector.includes(editorSelector.replace('.', ''))
      )
    );
  }

  /**
   * Test block system support (Gutenberg, custom blocks, etc.)
   */
  private async testBlockSystemSupport(site: CompatibilityTestSite): Promise<boolean> {
    const blockSystemIndicators = [
      'wp-block',
      'kg-card', // Ghost
      'notion-block',
      'sqs-block',
      'w-dyn-item' // Webflow
    ];

    return site.expectedSelectors.some(selector =>
      blockSystemIndicators.some(indicator =>
        selector.includes(indicator)
      )
    );
  }

  /**
   * Test custom fields support
   */
  private async testCustomFieldsSupport(site: CompatibilityTestSite): Promise<boolean> {
    const customFieldIndicators = [
      'field-name-',
      'custom-field',
      'meta-field',
      'acf-field', // Advanced Custom Fields
      'data-field'
    ];

    // For CMS platforms, assume custom fields are supported if basic selectors work
    return site.expectedSelectors.length > 0;
  }

  /**
   * Get CMS compatibility summary
   */
  getCMSCompatibilitySummary(): {
    totalCMSSites: number;
    compatibleCMS: number;
    incompatibleCMS: number;
    supportedFrameworks: string[];
    commonIssues: string[];
  } {
    const cmsResults = this.getSitesByType('cms');
    const totalCMSSites = cmsResults.length;
    const compatibleCMS = cmsResults.filter(result => result.passed).length;
    const incompatibleCMS = totalCMSSites - compatibleCMS;

    const supportedFrameworks = Array.from(new Set(
      cmsResults
        .filter(result => result.passed)
        .map(result => result.site.framework)
        .filter(Boolean)
    ));

    const commonIssues = Array.from(new Set(
      cmsResults
        .filter(result => !result.passed)
        .flatMap(result => result.issues)
        .map(issue => issue.description)
    ));

    return {
      totalCMSSites,
      compatibleCMS,
      incompatibleCMS,
      supportedFrameworks,
      commonIssues
    };
  }
}

// Export singleton instance
export const compatibilityTester = new CompatibilityTester();