import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ContentDetector } from '@/content-scripts/content-detector';
import { DOMUtils } from '@/content-scripts/dom-utils';

// Mock dependencies
vi.mock('@/shared/logger');
vi.mock('@/content-scripts/dom-utils', () => ({
  DOMUtils: {
    findMainContent: vi.fn(),
    extractPageMetadata: vi.fn(),
    analyzeContent: vi.fn(),
    detectContentRestrictions: vi.fn()
  }
}));

describe('ContentDetector', () => {
  let contentDetector: ContentDetector;

  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';
    document.head.innerHTML = '';

    // Reset window location
    Object.defineProperty(window, 'location', {
      value: {
        href: 'https://example.com/test-article',
        hostname: 'example.com',
        pathname: '/test-article',
        protocol: 'https:'
      },
      writable: true
    });

    contentDetector = new ContentDetector();

    // Reset mocks
    vi.clearAllMocks();

    // Default mock implementations
    (DOMUtils.findMainContent as any).mockReturnValue(document.createElement('main'));
    (DOMUtils.extractPageMetadata as any).mockReturnValue({
      title: 'Test Article',
      url: 'https://example.com/test-article',
      domain: 'example.com'
    });
    (DOMUtils.analyzeContent as any).mockReturnValue({
      isArticle: true,
      wordCount: 500,
      hasStructuredContent: true,
      confidence: 85,
      contentType: 'article'
    });
    (DOMUtils.detectContentRestrictions as any).mockReturnValue([]);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Content Analysis', () => {
    it('should analyze content and return detection result', () => {
      const result = contentDetector.analyzeContent();

      expect(result.isSupported).toBe(true);
      expect(result.confidence).toBe(85);
      expect(result.contentType).toBe('article');
      expect(result.hasMainContent).toBe(true);
      expect(result.wordCount).toBe(500);
    });

    it('should detect unsupported content', () => {
      (DOMUtils.analyzeContent as any).mockReturnValue({
        isArticle: false,
        wordCount: 50,
        hasStructuredContent: false,
        confidence: 20,
        contentType: 'unknown'
      });

      const result = contentDetector.analyzeContent();

      expect(result.isSupported).toBe(false);
      expect(result.confidence).toBe(20);
      expect(result.reasons).toContain('Insufficient content');
    });

    it('should handle missing main content', () => {
      (DOMUtils.findMainContent as any).mockReturnValue(null);

      const result = contentDetector.analyzeContent();

      expect(result.hasMainContent).toBe(false);
      expect(result.reasons).toContain('No main content area found');
    });

    it('should detect content restrictions', () => {
      (DOMUtils.detectContentRestrictions as any).mockReturnValue(['paywall', 'login-required']);

      const result = contentDetector.analyzeContent();

      expect(result.restrictions).toEqual(['paywall', 'login-required']);
      expect(result.reasons).toContain('Content has restrictions');
    });
  });

  describe('Site Compatibility', () => {
    it('should detect CNN content structure', () => {
      window.location.hostname = 'cnn.com';

      document.body.innerHTML = `
        <div class="article__content">
          <p>Breaking news from CNN with substantial content for analysis.</p>
          <p>More paragraphs with detailed reporting and factual information.</p>
        </div>
      `;

      const compatibility = contentDetector.checkSiteCompatibility();

      expect(compatibility.isSupported).toBe(true);
      expect(compatibility.confidence).toBe(95);
      expect(compatibility.siteName).toBe('CNN');
    });

    it('should detect BBC content structure', () => {
      window.location.hostname = 'bbc.com';

      document.body.innerHTML = `
        <div data-component="text-block">
          <p>BBC news article with comprehensive coverage.</p>
        </div>
        <div class="story-body">
          <p>Additional content in story body format.</p>
        </div>
      `;

      const compatibility = contentDetector.checkSiteCompatibility();

      expect(compatibility.isSupported).toBe(true);
      expect(compatibility.confidence).toBe(95);
      expect(compatibility.siteName).toBe('BBC');
    });

    it('should detect New York Times content', () => {
      window.location.hostname = 'nytimes.com';

      document.body.innerHTML = `
        <section name="articleBody">
          <div class="StoryBodyCompanionColumn">
            <p>New York Times article with detailed analysis.</p>
          </div>
        </section>
      `;

      const compatibility = contentDetector.checkSiteCompatibility();

      expect(compatibility.isSupported).toBe(true);
      expect(compatibility.confidence).toBe(95);
      expect(compatibility.siteName).toBe('New York Times');
    });

    it('should handle unknown sites with fallback detection', () => {
      window.location.hostname = 'unknown-news-site.com';

      document.body.innerHTML = `
        <article>
          <h1>Article Title</h1>
          <p>Article content with sufficient length for analysis.</p>
        </article>
      `;

      const compatibility = contentDetector.checkSiteCompatibility();

      expect(compatibility.isSupported).toBe(true);
      expect(compatibility.confidence).toBeGreaterThan(60);
      expect(compatibility.siteName).toBe('unknown-news-site.com');
      expect(compatibility.usedFallback).toBe(true);
    });

    it('should detect WordPress content patterns', () => {
      document.body.innerHTML = `
        <article class="post">
          <div class="entry-content">
            <p>WordPress blog post with substantial content.</p>
          </div>
        </article>
      `;

      const compatibility = contentDetector.checkSiteCompatibility();

      expect(compatibility.isSupported).toBe(true);
      expect(compatibility.patterns).toContain('WordPress');
    });

    it('should handle sites with insufficient content', () => {
      window.location.hostname = 'sparse-content.com';

      document.body.innerHTML = `
        <div>
          <p>Too little content</p>
        </div>
      `;

      (DOMUtils.analyzeContent as any).mockReturnValue({
        isArticle: false,
        wordCount: 3,
        hasStructuredContent: false,
        confidence: 15,
        contentType: 'unknown'
      });

      const compatibility = contentDetector.checkSiteCompatibility();

      expect(compatibility.isSupported).toBe(false);
      expect(compatibility.issues).toContain('Insufficient content');
    });
  });

  describe('Content Type Detection', () => {
    it('should detect news articles', () => {
      document.body.innerHTML = `
        <article>
          <h1>Breaking News: Major Event Happens</h1>
          <div class="byline">By Reporter Name</div>
          <time datetime="2023-01-01">January 1, 2023</time>
          <p>News content with factual reporting.</p>
        </article>
      `;

      const result = contentDetector.analyzeContent();

      expect(result.contentType).toBe('article');
      expect(result.isSupported).toBe(true);
    });

    it('should detect blog posts', () => {
      document.body.innerHTML = `
        <article class="post">
          <h1>My Opinion on Current Events</h1>
          <div class="meta">Posted by Author</div>
          <div class="entry-content">
            <p>Personal blog post with opinions and analysis.</p>
          </div>
        </article>
      `;

      const result = contentDetector.analyzeContent();

      expect(result.contentType).toBe('article');
      expect(result.patterns).toContain('blog');
    });

    it('should reject non-article content', () => {
      document.body.innerHTML = `
        <div class="navigation">
          <ul>
            <li><a href="/">Home</a></li>
            <li><a href="/about">About</a></li>
          </ul>
        </div>
        <div class="sidebar">
          <p>Sidebar content</p>
        </div>
      `;

      (DOMUtils.analyzeContent as any).mockReturnValue({
        isArticle: false,
        wordCount: 20,
        hasStructuredContent: false,
        confidence: 25,
        contentType: 'navigation'
      });

      const result = contentDetector.analyzeContent();

      expect(result.isSupported).toBe(false);
      expect(result.contentType).toBe('navigation');
    });
  });

  describe('Content Quality Assessment', () => {
    it('should assess high-quality content positively', () => {
      (DOMUtils.analyzeContent as any).mockReturnValue({
        isArticle: true,
        wordCount: 1200,
        hasStructuredContent: true,
        confidence: 95,
        contentType: 'article',
        textDensity: 0.8
      });

      const result = contentDetector.analyzeContent();

      expect(result.isSupported).toBe(true);
      expect(result.confidence).toBe(95);
      expect(result.quality).toBe('high');
    });

    it('should assess medium-quality content appropriately', () => {
      (DOMUtils.analyzeContent as any).mockReturnValue({
        isArticle: true,
        wordCount: 300,
        hasStructuredContent: true,
        confidence: 65,
        contentType: 'article',
        textDensity: 0.6
      });

      const result = contentDetector.analyzeContent();

      expect(result.isSupported).toBe(true);
      expect(result.confidence).toBe(65);
      expect(result.quality).toBe('medium');
    });

    it('should detect low-quality content', () => {
      (DOMUtils.analyzeContent as any).mockReturnValue({
        isArticle: false,
        wordCount: 80,
        hasStructuredContent: false,
        confidence: 30,
        contentType: 'fragment',
        textDensity: 0.2
      });

      const result = contentDetector.analyzeContent();

      expect(result.isSupported).toBe(false);
      expect(result.quality).toBe('low');
      expect(result.reasons).toContain('Low content quality');
    });
  });

  describe('URL Pattern Analysis', () => {
    it('should detect article URLs', () => {
      const articleUrls = [
        'https://example.com/news/2023/01/article-title',
        'https://blog.example.com/posts/my-analysis',
        'https://news.site.com/article/breaking-news',
        'https://example.com/2023/01/01/story-title'
      ];

      articleUrls.forEach(url => {
        Object.defineProperty(window, 'location', {
          value: { href: url, hostname: new URL(url).hostname, pathname: new URL(url).pathname },
          writable: true
        });

        const result = contentDetector.analyzeContent();
        expect(result.urlPatterns).toContain('article');
      });
    });

    it('should detect non-article URLs', () => {
      const nonArticleUrls = [
        'https://example.com/',
        'https://example.com/about',
        'https://example.com/contact',
        'https://shop.example.com/products'
      ];

      nonArticleUrls.forEach(url => {
        Object.defineProperty(window, 'location', {
          value: { href: url, hostname: new URL(url).hostname, pathname: new URL(url).pathname },
          writable: true
        });

        (DOMUtils.analyzeContent as any).mockReturnValue({
          isArticle: false,
          wordCount: 100,
          hasStructuredContent: false,
          confidence: 25,
          contentType: 'page'
        });

        const result = contentDetector.analyzeContent();
        expect(result.isSupported).toBe(false);
      });
    });
  });

  describe('Performance and Efficiency', () => {
    it('should complete analysis within reasonable time', () => {
      const startTime = performance.now();

      contentDetector.analyzeContent();

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Should complete within 100ms for typical content
      expect(duration).toBeLessThan(100);
    });

    it('should cache results for repeated calls', () => {
      const analyzeContentSpy = vi.spyOn(DOMUtils, 'analyzeContent');

      // First call
      contentDetector.analyzeContent();
      expect(analyzeContentSpy).toHaveBeenCalledTimes(1);

      // Second call should use cache
      contentDetector.analyzeContent();
      expect(analyzeContentSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle large content efficiently', () => {
      // Create large content
      const largeContent = Array(1000).fill(0).map((_, i) =>
        `<p>Paragraph ${i} with substantial content for testing performance.</p>`
      ).join('');

      document.body.innerHTML = `<article>${largeContent}</article>`;

      (DOMUtils.analyzeContent as any).mockReturnValue({
        isArticle: true,
        wordCount: 5000,
        hasStructuredContent: true,
        confidence: 90,
        contentType: 'article'
      });

      const startTime = performance.now();
      const result = contentDetector.analyzeContent();
      const endTime = performance.now();

      expect(result.isSupported).toBe(true);
      expect(endTime - startTime).toBeLessThan(200); // Should handle large content efficiently
    });
  });

  describe('Error Handling', () => {
    it('should handle DOM analysis errors gracefully', () => {
      (DOMUtils.analyzeContent as any).mockImplementation(() => {
        throw new Error('DOM analysis failed');
      });

      expect(() => {
        const result = contentDetector.analyzeContent();
        expect(result.isSupported).toBe(false);
        expect(result.reasons).toContain('Analysis error');
      }).not.toThrow();
    });

    it('should handle missing page metadata', () => {
      (DOMUtils.extractPageMetadata as any).mockReturnValue(null);

      const result = contentDetector.analyzeContent();

      expect(result.hasMetadata).toBe(false);
      expect(result.confidence).toBeLessThan(70);
    });

    it('should handle malformed content structures', () => {
      document.body.innerHTML = `
        <div>
          <script>malicious code</script>
          <style>body { display: none; }</style>
          <p>Some content</p>
        </div>
      `;

      (DOMUtils.analyzeContent as any).mockReturnValue({
        isArticle: false,
        wordCount: 15,
        hasStructuredContent: false,
        confidence: 35,
        contentType: 'mixed'
      });

      const result = contentDetector.analyzeContent();

      expect(result.isSupported).toBe(false);
      expect(result.reasons).toContain('Insufficient content');
    });
  });

  describe('Configuration and Customization', () => {
    it('should respect custom confidence thresholds', () => {
      const customDetector = new ContentDetector({
        minConfidenceThreshold: 80,
        minWordCount: 200
      });

      (DOMUtils.analyzeContent as any).mockReturnValue({
        isArticle: true,
        wordCount: 150,
        hasStructuredContent: true,
        confidence: 75,
        contentType: 'article'
      });

      const result = customDetector.analyzeContent();

      expect(result.isSupported).toBe(false);
      expect(result.reasons).toContain('Below confidence threshold');
    });

    it('should support custom site patterns', () => {
      const customDetector = new ContentDetector({
        customSitePatterns: {
          'custom-news.com': {
            selectors: ['.custom-article-content'],
            confidence: 90
          }
        }
      });

      window.location.hostname = 'custom-news.com';
      document.body.innerHTML = `
        <div class="custom-article-content">
          <p>Custom site article content.</p>
        </div>
      `;

      const compatibility = customDetector.checkSiteCompatibility();

      expect(compatibility.isSupported).toBe(true);
      expect(compatibility.confidence).toBe(90);
    });
  });

  describe('State and Information Access', () => {
    it('should provide analysis summary', () => {
      const result = contentDetector.analyzeContent();
      const summary = contentDetector.getAnalysisSummary();

      expect(summary).toBeDefined();
      expect(summary.isSupported).toBe(result.isSupported);
      expect(summary.confidence).toBe(result.confidence);
      expect(summary.contentType).toBe(result.contentType);
    });

    it('should provide compatibility information', () => {
      const compatibility = contentDetector.checkSiteCompatibility();

      expect(compatibility.siteName).toBeDefined();
      expect(compatibility.confidence).toBeTypeOf('number');
      expect(compatibility.isSupported).toBeTypeOf('boolean');
    });

    it('should track detection metrics', () => {
      contentDetector.analyzeContent();
      const metrics = contentDetector.getMetrics();

      expect(metrics.analysisCount).toBe(1);
      expect(metrics.lastAnalysis).toBeTypeOf('number');
      expect(metrics.averageConfidence).toBeTypeOf('number');
    });
  });
});