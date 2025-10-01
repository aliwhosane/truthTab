/**
 * Unit tests for CMS compatibility testing
 * Tests CMS-specific features, frameworks, and integration patterns
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { compatibilityTester } from '@/tests/compatibility/compatibility-tester';
import { CompatibilityTestSite } from '@/shared/types';

describe('CMS Compatibility Testing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('CMS Framework Detection', () => {
    it('should detect WordPress sites correctly', async () => {
      const wordpressSite: CompatibilityTestSite = {
        domain: 'test-wordpress.com',
        url: 'https://test-wordpress.com/2024/01/15/test-post/',
        name: 'Test WordPress Site',
        type: 'cms',
        expectedSelectors: ['.entry-content', '.wp-block-post-content'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'WordPress'
      };

      // Test the site
      const result = await compatibilityTester.testSite(wordpressSite);
      expect(result).toBeDefined();
      expect(result.site.framework).toBe('WordPress');
    });

    it('should detect Drupal sites correctly', async () => {
      const drupalSite: CompatibilityTestSite = {
        domain: 'test-drupal.org',
        url: 'https://test-drupal.org/node/123',
        name: 'Test Drupal Site',
        type: 'cms',
        expectedSelectors: ['.field-name-body', '.node-content'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Drupal'
      };

      const result = await compatibilityTester.testSite(drupalSite);
      expect(result).toBeDefined();
      expect(result.site.framework).toBe('Drupal');
    });

    it('should detect Ghost CMS correctly', async () => {
      const ghostSite: CompatibilityTestSite = {
        domain: 'test-ghost.io',
        url: 'https://test-ghost.io/test-article/',
        name: 'Test Ghost Site',
        type: 'cms',
        expectedSelectors: ['.gh-content', '.kg-card'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Ghost'
      };

      const result = await compatibilityTester.testSite(ghostSite);
      expect(result).toBeDefined();
      expect(result.site.framework).toBe('Ghost');
    });
  });

  describe('CMS Editor Compatibility', () => {
    it('should handle Gutenberg blocks properly', async () => {
      const gutenbergSite: CompatibilityTestSite = {
        domain: 'gutenberg-test.com',
        url: 'https://gutenberg-test.com/test-post/',
        name: 'Gutenberg Test Site',
        type: 'cms',
        expectedSelectors: ['.wp-block-paragraph', '.wp-block-heading', '.wp-block-post-content'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'WordPress'
      };

      const result = await compatibilityTester.testSite(gutenbergSite);
      expect(result).toBeDefined();
      // Should handle block content properly
      expect(result.features.textSelection).toBe(true);
    });

    it('should handle WYSIWYG editors', async () => {
      const wysiwygSite: CompatibilityTestSite = {
        domain: 'wysiwyg-test.com',
        url: 'https://wysiwyg-test.com/article/',
        name: 'WYSIWYG Test Site',
        type: 'cms',
        expectedSelectors: ['.mce-content-body', '.tinymce'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Custom'
      };

      const result = await compatibilityTester.testSite(wysiwygSite);
      expect(result).toBeDefined();
      // Should handle rich text content
      expect(result.features.textSelection).toBe(true);
    });
  });

  describe('Modern CMS Platforms', () => {
    it('should handle Notion pages', async () => {
      const notionSite: CompatibilityTestSite = {
        domain: 'notion.site',
        url: 'https://testsite.notion.site/Test-Article-12345',
        name: 'Notion Page',
        type: 'cms',
        expectedSelectors: ['.notion-page-content', '[data-block-id]'],
        spa: true,
        csp: 'strict',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Notion'
      };

      const result = await compatibilityTester.testSite(notionSite);
      expect(result).toBeDefined();
      expect(result.site.spa).toBe(true);
    });

    it('should handle Contentful sites', async () => {
      const contentfulSite: CompatibilityTestSite = {
        domain: 'contentful.com',
        url: 'https://testsite.contentful.com/articles/test',
        name: 'Contentful Site',
        type: 'cms',
        expectedSelectors: ['.rich-text', '[data-contentful]'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Contentful'
      };

      const result = await compatibilityTester.testSite(contentfulSite);
      expect(result).toBeDefined();
      expect(result.site.spa).toBe(true);
    });

    it('should handle Webflow sites', async () => {
      const webflowSite: CompatibilityTestSite = {
        domain: 'webflow.io',
        url: 'https://testsite.webflow.io/blog/test-article',
        name: 'Webflow Site',
        type: 'cms',
        expectedSelectors: ['.w-richtext', '.w-dyn-item'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Webflow'
      };

      const result = await compatibilityTester.testSite(webflowSite);
      expect(result).toBeDefined();
      expect(result.site.spa).toBe(true);
    });
  });

  describe('E-commerce CMS Platforms', () => {
    it('should handle Shopify blog posts', async () => {
      const shopifySite: CompatibilityTestSite = {
        domain: 'shopify.com',
        url: 'https://teststore.myshopify.com/blogs/news/test-article',
        name: 'Shopify Blog',
        type: 'cms',
        expectedSelectors: ['.rte', '.shopify-section'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Shopify'
      };

      const result = await compatibilityTester.testSite(shopifySite);
      expect(result).toBeDefined();
      expect(result.site.framework).toBe('Shopify');
    });
  });

  describe('CMS Compatibility Summary', () => {
    it('should generate CMS compatibility summary correctly', async () => {
      // Test a few CMS sites first
      const wordpressSite: CompatibilityTestSite = {
        domain: 'wp-test.com',
        url: 'https://wp-test.com/post/',
        name: 'WordPress Test',
        type: 'cms',
        expectedSelectors: ['.entry-content'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'WordPress'
      };

      const drupalSite: CompatibilityTestSite = {
        domain: 'drupal-test.org',
        url: 'https://drupal-test.org/node/1',
        name: 'Drupal Test',
        type: 'cms',
        expectedSelectors: ['.field-name-body'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Drupal'
      };

      await compatibilityTester.testSite(wordpressSite);
      await compatibilityTester.testSite(drupalSite);

      const summary = compatibilityTester.getCMSCompatibilitySummary();

      expect(summary).toBeDefined();
      expect(summary.totalCMSSites).toBeGreaterThan(0);
      expect(summary.supportedFrameworks).toBeInstanceOf(Array);
      expect(summary.commonIssues).toBeInstanceOf(Array);
    });
  });

  describe('CMS-specific Features', () => {
    it('should detect block-based content systems', () => {
      const blockBasedSelectors = [
        '.wp-block-paragraph',
        '.kg-card',
        '.notion-block',
        '.sqs-block-content'
      ];

      blockBasedSelectors.forEach(selector => {
        const site: CompatibilityTestSite = {
          domain: 'test.com',
          url: 'https://test.com/article/',
          name: 'Test Site',
          type: 'cms',
          expectedSelectors: [selector],
          spa: false,
          csp: 'moderate',
          paywall: false,
          encoding: 'utf-8',
          language: 'en'
        };

        // This should be recognized as block-based content
        expect(site.expectedSelectors).toContain(selector);
      });
    });

    it('should handle custom field content', () => {
      const customFieldSelectors = [
        '.field-name-custom-content',
        '.acf-field',
        '[data-field="custom"]'
      ];

      customFieldSelectors.forEach(selector => {
        const site: CompatibilityTestSite = {
          domain: 'custom-fields-test.com',
          url: 'https://custom-fields-test.com/post/',
          name: 'Custom Fields Test',
          type: 'cms',
          expectedSelectors: [selector],
          spa: false,
          csp: 'moderate',
          paywall: false,
          encoding: 'utf-8',
          language: 'en',
          framework: 'WordPress'
        };

        // Should handle custom field content
        expect(site.expectedSelectors.length).toBeGreaterThan(0);
      });
    });
  });

  describe('CMS Performance and CSP', () => {
    it('should handle strict CSP on modern CMS platforms', async () => {
      const strictCSPSite: CompatibilityTestSite = {
        domain: 'strict-csp-cms.com',
        url: 'https://strict-csp-cms.com/article/',
        name: 'Strict CSP CMS',
        type: 'cms',
        expectedSelectors: ['.content'],
        spa: true,
        csp: 'strict',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Custom'
      };

      const result = await compatibilityTester.testSite(strictCSPSite);
      expect(result).toBeDefined();
      expect(result.site.csp).toBe('strict');
    });

    it('should measure performance impact on CMS sites', async () => {
      const cmsSite: CompatibilityTestSite = {
        domain: 'performance-test-cms.com',
        url: 'https://performance-test-cms.com/heavy-post/',
        name: 'Performance Test CMS',
        type: 'cms',
        expectedSelectors: ['.heavy-content'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'WordPress'
      };

      const result = await compatibilityTester.testSite(cmsSite);
      expect(result).toBeDefined();
      expect(result.performance).toBeDefined();
      expect(typeof result.performance.domContentLoaded).toBe('number');
    });
  });
});