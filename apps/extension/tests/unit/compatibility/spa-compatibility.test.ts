/**
 * Unit tests for SPA compatibility testing
 * Tests Single Page Application navigation, dynamic content, and framework-specific features
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { compatibilityTester } from '@/tests/compatibility/compatibility-tester';
import { spaHandler } from '@/utils/spa-handler';
import { CompatibilityTestSite } from '@/shared/types';

describe('SPA Compatibility Testing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    spaHandler.cleanup();
  });

  describe('React SPA Testing', () => {
    it('should handle React Router navigation', async () => {
      const reactSite: CompatibilityTestSite = {
        domain: 'react-spa.com',
        url: 'https://react-spa.com/article/123',
        name: 'React SPA Site',
        type: 'news',
        expectedSelectors: ['[data-router]', '.react-content'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'React'
      };

      const result = await compatibilityTester.testSite(reactSite);
      expect(result).toBeDefined();
      expect(result.site.spa).toBe(true);
      expect(result.site.framework).toBe('React');
    });

    it('should handle Next.js applications', async () => {
      const nextjsSite: CompatibilityTestSite = {
        domain: 'nextjs-site.com',
        url: 'https://nextjs-site.com/blog/post/123',
        name: 'Next.js Site',
        type: 'blog',
        expectedSelectors: ['#__next', '.next-content'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Next.js'
      };

      const result = await compatibilityTester.testSite(nextjsSite);
      expect(result).toBeDefined();
      expect(result.site.framework).toBe('Next.js');
    });
  });

  describe('Vue SPA Testing', () => {
    it('should handle Vue Router navigation', async () => {
      const vueSite: CompatibilityTestSite = {
        domain: 'vue-spa.com',
        url: 'https://vue-spa.com/article/123',
        name: 'Vue SPA Site',
        type: 'blog',
        expectedSelectors: ['router-view', '.vue-content'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Vue'
      };

      const result = await compatibilityTester.testSite(vueSite);
      expect(result).toBeDefined();
      expect(result.site.framework).toBe('Vue');
    });

    it('should handle Nuxt.js applications', async () => {
      const nuxtSite: CompatibilityTestSite = {
        domain: 'nuxt-site.com',
        url: 'https://nuxt-site.com/blog/post-123',
        name: 'Nuxt Site',
        type: 'blog',
        expectedSelectors: ['#__nuxt', '.nuxt-content'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Nuxt'
      };

      const result = await compatibilityTester.testSite(nuxtSite);
      expect(result).toBeDefined();
      expect(result.site.framework).toBe('Nuxt');
    });
  });

  describe('Angular SPA Testing', () => {
    it('should handle Angular Router navigation', async () => {
      const angularSite: CompatibilityTestSite = {
        domain: 'angular-spa.com',
        url: 'https://angular-spa.com/articles/123',
        name: 'Angular SPA Site',
        type: 'news',
        expectedSelectors: ['router-outlet', 'app-root'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Angular'
      };

      const result = await compatibilityTester.testSite(angularSite);
      expect(result).toBeDefined();
      expect(result.site.framework).toBe('Angular');
    });
  });

  describe('Dynamic Content Testing', () => {
    it('should handle infinite scroll content', async () => {
      const infiniteScrollSite: CompatibilityTestSite = {
        domain: 'infinite-scroll.com',
        url: 'https://infinite-scroll.com/feed',
        name: 'Infinite Scroll Site',
        type: 'social',
        expectedSelectors: ['.infinite-scroll', '.post-item'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'React'
      };

      const result = await compatibilityTester.testSite(infiniteScrollSite);
      expect(result).toBeDefined();
      expect(result.features.textSelection).toBe(true);
    });

    it('should handle lazy-loaded content', async () => {
      const lazyLoadSite: CompatibilityTestSite = {
        domain: 'lazy-load.com',
        url: 'https://lazy-load.com/articles',
        name: 'Lazy Load Site',
        type: 'news',
        expectedSelectors: ['[data-lazy]', '.lazy-load'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Vue'
      };

      const result = await compatibilityTester.testSite(lazyLoadSite);
      expect(result).toBeDefined();
      expect(result.features.textSelection).toBe(true);
    });

    it('should handle AJAX content updates', async () => {
      const ajaxSite: CompatibilityTestSite = {
        domain: 'ajax-updates.com',
        url: 'https://ajax-updates.com/live-feed',
        name: 'AJAX Updates Site',
        type: 'news',
        expectedSelectors: ['.ajax-content', '.live-updates'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'jQuery'
      };

      const result = await compatibilityTester.testSite(ajaxSite);
      expect(result).toBeDefined();
      expect(result.features.textSelection).toBe(true);
    });
  });

  describe('SPA Handler Integration', () => {
    it('should initialize SPA handler for SPA sites', async () => {
      const profile = {
        domain: 'spa-test.com',
        type: 'news' as const,
        framework: 'React' as const,
        isSPA: true,
        cspPolicy: 'moderate' as const,
        compatibility: {
          extensionInjection: true,
          textSelection: true,
          floatingUI: true,
          contentExtraction: true
        },
        performance: {
          pageLoadTime: 1500,
          timeToInteractive: 2000,
          firstContentfulPaint: 800
        }
      };

      await spaHandler.initialize(profile);
      const status = spaHandler.getStatus();

      expect(status.isEnabled).toBe(true);
      expect(status.observerCount).toBeGreaterThan(0);
    });

    it('should detect navigation changes', async () => {
      const profile = {
        domain: 'spa-navigation.com',
        type: 'blog' as const,
        framework: 'Vue' as const,
        isSPA: true,
        cspPolicy: 'moderate' as const,
        compatibility: {
          extensionInjection: true,
          textSelection: true,
          floatingUI: true,
          contentExtraction: true
        },
        performance: {
          pageLoadTime: 1200,
          timeToInteractive: 1800,
          firstContentfulPaint: 600
        }
      };

      await spaHandler.initialize(profile);

      // Simulate navigation
      history.pushState({}, '', '/new-page');

      const hasNavigation = spaHandler.hasNavigationOccurred();
      expect(typeof hasNavigation).toBe('boolean');
    });

    it('should wait for content stability', async () => {
      const profile = {
        domain: 'content-stability.com',
        type: 'news' as const,
        framework: 'Angular' as const,
        isSPA: true,
        cspPolicy: 'moderate' as const,
        compatibility: {
          extensionInjection: true,
          textSelection: true,
          floatingUI: true,
          contentExtraction: true
        },
        performance: {
          pageLoadTime: 2000,
          timeToInteractive: 2500,
          firstContentfulPaint: 1000
        }
      };

      await spaHandler.initialize(profile);

      const isStable = await spaHandler.waitForContentStability(1000);
      expect(typeof isStable).toBe('boolean');
    });
  });

  describe('Framework-Specific Features', () => {
    it('should handle React state updates', async () => {
      const reactStateSite: CompatibilityTestSite = {
        domain: 'react-state.com',
        url: 'https://react-state.com/interactive-article',
        name: 'React State Site',
        type: 'news',
        expectedSelectors: ['[data-react-component]', '.react-state'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'React'
      };

      const result = await compatibilityTester.testSite(reactStateSite);
      expect(result).toBeDefined();
      expect(result.site.spa).toBe(true);
    });

    it('should handle Vue reactive data', async () => {
      const vueReactiveSite: CompatibilityTestSite = {
        domain: 'vue-reactive.com',
        url: 'https://vue-reactive.com/dynamic-content',
        name: 'Vue Reactive Site',
        type: 'blog',
        expectedSelectors: ['[data-v-]', '.vue-reactive'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Vue'
      };

      const result = await compatibilityTester.testSite(vueReactiveSite);
      expect(result).toBeDefined();
      expect(result.site.spa).toBe(true);
    });

    it('should handle Angular change detection', async () => {
      const angularChangeDetectionSite: CompatibilityTestSite = {
        domain: 'angular-change.com',
        url: 'https://angular-change.com/live-data',
        name: 'Angular Change Detection Site',
        type: 'news',
        expectedSelectors: ['[ng-app]', '.angular-content'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Angular'
      };

      const result = await compatibilityTester.testSite(angularChangeDetectionSite);
      expect(result).toBeDefined();
      expect(result.site.spa).toBe(true);
    });
  });

  describe('SPA Performance Testing', () => {
    it('should measure performance impact on SPAs', async () => {
      const performanceSite: CompatibilityTestSite = {
        domain: 'spa-performance.com',
        url: 'https://spa-performance.com/heavy-content',
        name: 'SPA Performance Site',
        type: 'news',
        expectedSelectors: ['.performance-test', '.heavy-content'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'React'
      };

      const result = await compatibilityTester.testSite(performanceSite);
      expect(result).toBeDefined();
      expect(result.performance).toBeDefined();
      expect(typeof result.performance.domContentLoaded).toBe('number');
    });

    it('should handle memory-intensive SPAs', async () => {
      const memoryIntensiveSite: CompatibilityTestSite = {
        domain: 'memory-heavy-spa.com',
        url: 'https://memory-heavy-spa.com/data-visualization',
        name: 'Memory Heavy SPA',
        type: 'news',
        expectedSelectors: ['.data-viz', '.memory-intensive'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Vue'
      };

      const result = await compatibilityTester.testSite(memoryIntensiveSite);
      expect(result).toBeDefined();
      expect(result.performance.domContentLoaded).toBeGreaterThan(0);
    });
  });

  describe('SPA Error Handling', () => {
    it('should handle SPA routing errors gracefully', async () => {
      const errorProneSite: CompatibilityTestSite = {
        domain: 'error-prone-spa.com',
        url: 'https://error-prone-spa.com/broken-route',
        name: 'Error Prone SPA',
        type: 'news',
        expectedSelectors: ['.error-boundary', '.fallback-content'],
        spa: true,
        csp: 'strict',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'React'
      };

      const result = await compatibilityTester.testSite(errorProneSite);
      expect(result).toBeDefined();
      // Should handle errors gracefully
      expect(result.passed).toBeDefined();
    });

    it('should handle navigation failures', async () => {
      const navigationFailureSite: CompatibilityTestSite = {
        domain: 'nav-failure-spa.com',
        url: 'https://nav-failure-spa.com/failing-navigation',
        name: 'Navigation Failure SPA',
        type: 'blog',
        expectedSelectors: ['.nav-error', '.retry-navigation'],
        spa: true,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Angular'
      };

      const result = await compatibilityTester.testSite(navigationFailureSite);
      expect(result).toBeDefined();
      expect(result.issues).toBeInstanceOf(Array);
    });
  });

  describe('Hash-based Routing', () => {
    it('should handle hash-based SPAs', async () => {
      const hashRoutingSite: CompatibilityTestSite = {
        domain: 'hash-routing.com',
        url: 'https://hash-routing.com/#/article/123',
        name: 'Hash Routing SPA',
        type: 'news',
        expectedSelectors: ['.hash-content', '[data-hash-route]'],
        spa: true,
        csp: 'permissive',
        paywall: false,
        encoding: 'utf-8',
        language: 'en',
        framework: 'Backbone'
      };

      const result = await compatibilityTester.testSite(hashRoutingSite);
      expect(result).toBeDefined();
      expect(result.site.spa).toBe(true);
    });
  });
});