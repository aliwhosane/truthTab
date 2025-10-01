/**
 * Website Profiler for TruthTab Chrome Extension
 * Automatically detects website characteristics and adapts extension behavior
 */

import { Logger } from '@/shared/logger';
import { DOMUtils } from '@/content-scripts/dom-utils';

export interface WebsiteProfile {
  domain: string;
  url: string;
  type: 'news' | 'blog' | 'social' | 'cms' | 'ecommerce' | 'other';
  framework: WebsiteFramework;
  cms: string | null;
  isResponsive: boolean;
  isSPA: boolean;
  hasPaywall: boolean;
  cspPolicy: 'strict' | 'moderate' | 'permissive' | 'none';
  encoding: string;
  language: string;
  contentSelectors: string[];
  performance: PerformanceProfile;
  accessibility: AccessibilityProfile;
  compatibility: CompatibilityFlags;
  lastProfiled: Date;
}

export interface WebsiteFramework {
  name: string | null;
  version: string | null;
  confidence: number;
  indicators: string[];
}

export interface PerformanceProfile {
  pageLoadTime: number;
  domReadyTime: number;
  resourceCount: number;
  totalPageSize: number;
  hasLazyLoading: boolean;
  hasServiceWorker: boolean;
}

export interface AccessibilityProfile {
  hasAriaLabels: boolean;
  hasSemanticHTML: boolean;
  hasSkipLinks: boolean;
  colorContrast: 'good' | 'poor' | 'unknown';
  keyboardNavigable: boolean;
}

export interface CompatibilityFlags {
  textSelectionWorks: boolean;
  allowsInjection: boolean;
  supportsContextMenu: boolean;
  handlesKeyboardEvents: boolean;
  allowsExternalCSS: boolean;
  allowsExternalJS: boolean;
  hasConflictingExtensions: boolean;
}

export interface ProfilerConfig {
  enableDeepScanning: boolean;
  cacheProfiles: boolean;
  profileExpiry: number; // hours
  performanceThreshold: number; // ms
}

export class WebsiteProfiler {
  private logger: Logger;
  private config: ProfilerConfig;
  private profiles: Map<string, WebsiteProfile> = new Map();

  // Framework detection patterns
  private readonly FRAMEWORK_PATTERNS = new Map<string, {
    selectors: string[];
    scripts: RegExp[];
    globals: string[];
    meta: string[];
  }>([
    ['React', {
      selectors: ['[data-reactroot]', '[data-react-app]', '#react-root'],
      scripts: [/react\.js/, /react\.min\.js/, /react-dom/],
      globals: ['React', 'ReactDOM'],
      meta: ['generator']
    }],
    ['Vue.js', {
      selectors: ['[data-v-]', '[v-]', '#app'],
      scripts: [/vue\.js/, /vue\.min\.js/],
      globals: ['Vue'],
      meta: []
    }],
    ['Angular', {
      selectors: ['[ng-app]', '[ng-controller]', 'app-root'],
      scripts: [/angular\.js/, /angular\.min\.js/, /@angular/],
      globals: ['angular', 'ng'],
      meta: []
    }],
    ['WordPress', {
      selectors: ['.wp-content', '.wordpress', '#wp-admin-bar'],
      scripts: [/wp-content/, /wp-includes/],
      globals: ['wp'],
      meta: ['generator']
    }],
    ['Drupal', {
      selectors: ['[data-drupal-]', '.drupal'],
      scripts: [/drupal/],
      globals: ['Drupal'],
      meta: ['generator']
    }],
    ['Shopify', {
      selectors: ['[data-shopify]', '.shopify'],
      scripts: [/shopify/],
      globals: ['Shopify'],
      meta: ['generator']
    }],
    ['Squarespace', {
      selectors: ['.sqs-'],
      scripts: [/squarespace/],
      globals: ['Squarespace'],
      meta: ['generator']
    }],
    ['Wix', {
      selectors: ['[data-wix-]', '.wix'],
      scripts: [/wix/],
      globals: ['wix'],
      meta: ['generator']
    }]
  ]);

  // Content Management System patterns
  private readonly CMS_PATTERNS = new Map<string, {
    meta: string[];
    paths: string[];
    headers: string[];
  }>([
    ['WordPress', {
      meta: ['WordPress', 'wp-'],
      paths: ['/wp-content/', '/wp-admin/', '/wp-includes/'],
      headers: ['X-Powered-By: WordPress']
    }],
    ['Drupal', {
      meta: ['Drupal'],
      paths: ['/sites/all/', '/modules/', '/themes/'],
      headers: ['X-Drupal-Cache', 'X-Generator: Drupal']
    }],
    ['Joomla', {
      meta: ['Joomla'],
      paths: ['/components/', '/modules/', '/templates/'],
      headers: ['X-Content-Encoded-By: Joomla']
    }],
    ['Ghost', {
      meta: ['Ghost'],
      paths: ['/ghost/', '/content/'],
      headers: ['X-Powered-By: Ghost']
    }]
  ]);

  // News site patterns
  private readonly NEWS_PATTERNS = [
    'cnn.com', 'bbc.com', 'nytimes.com', 'reuters.com', 'washingtonpost.com',
    'theguardian.com', 'apnews.com', 'npr.org', 'wsj.com', 'usatoday.com',
    'latimes.com', 'bloomberg.com', 'forbes.com', 'techcrunch.com',
    'aljazeera.com', 'dw.com', 'lemonde.fr', 'asahi.com'
  ];

  // Blog platform patterns
  private readonly BLOG_PATTERNS = [
    'medium.com', 'substack.com', 'blogger.com', 'tumblr.com',
    'wordpress.com', 'wix.com', 'squarespace.com'
  ];

  // Social media patterns
  private readonly SOCIAL_PATTERNS = [
    'twitter.com', 'x.com', 'facebook.com', 'instagram.com',
    'linkedin.com', 'reddit.com', 'youtube.com', 'tiktok.com'
  ];

  constructor(config: Partial<ProfilerConfig> = {}) {
    this.logger = new Logger('WebsiteProfiler');
    this.config = {
      enableDeepScanning: true,
      cacheProfiles: true,
      profileExpiry: 24, // 24 hours
      performanceThreshold: 100, // 100ms
      ...config
    };
  }

  /**
   * Profile the current website
   */
  async profileWebsite(): Promise<WebsiteProfile> {
    const domain = window.location.hostname;
    const url = window.location.href;

    this.logger.debug(`Profiling website: ${domain}`);

    // Check cached profile first
    if (this.config.cacheProfiles) {
      const cached = await this.getCachedProfile(domain);
      if (cached && this.isProfileValid(cached)) {
        this.logger.debug(`Using cached profile for ${domain}`);
        return cached;
      }
    }

    const profile: WebsiteProfile = {
      domain,
      url,
      type: this.detectWebsiteType(domain),
      framework: await this.detectFramework(),
      cms: await this.detectCMS(),
      isResponsive: this.detectResponsiveDesign(),
      isSPA: await this.detectSPA(),
      hasPaywall: this.detectPaywall(),
      cspPolicy: await this.detectCSPPolicy(),
      encoding: this.detectEncoding(),
      language: this.detectLanguage(),
      contentSelectors: this.findContentSelectors(),
      performance: await this.profilePerformance(),
      accessibility: this.profileAccessibility(),
      compatibility: await this.testCompatibility(),
      lastProfiled: new Date()
    };

    // Cache the profile
    if (this.config.cacheProfiles) {
      await this.cacheProfile(profile);
    }

    this.profiles.set(domain, profile);
    this.logger.info(`Website profile created for ${domain}:`, {
      type: profile.type,
      framework: profile.framework.name,
      cms: profile.cms,
      isSPA: profile.isSPA
    });

    return profile;
  }

  /**
   * Get optimal selectors for content extraction
   */
  getContentSelectors(profile: WebsiteProfile): string[] {
    // Return cached selectors if available
    if (profile.contentSelectors.length > 0) {
      return profile.contentSelectors;
    }

    // Generate selectors based on website type and framework
    const selectors: string[] = [];

    // Universal fallbacks
    selectors.push('article', 'main', '[role="main"]');

    // Type-specific selectors
    switch (profile.type) {
      case 'news':
        selectors.push(
          '.article-content', '.story-body', '.article-body',
          '.post-content', '.entry-content', '.article-text'
        );
        break;
      case 'blog':
        selectors.push(
          '.post-content', '.entry-content', '.article-content',
          '.blog-post', '.content', '.post-body'
        );
        break;
      case 'social':
        selectors.push(
          '[data-testid="tweetText"]', '.userContent',
          '.post-text', '.status-text'
        );
        break;
    }

    // Framework-specific selectors
    switch (profile.framework.name) {
      case 'WordPress':
        selectors.push('.entry-content', '.post-content', '.wp-content');
        break;
      case 'Drupal':
        selectors.push('.field-item', '.content', '.node-content');
        break;
      case 'React':
        selectors.push('[data-reactroot] article', '#react-root main');
        break;
    }

    // CMS-specific selectors
    if (profile.cms) {
      switch (profile.cms) {
        case 'WordPress':
          selectors.push('.entry-content', '.post-content');
          break;
        case 'Ghost':
          selectors.push('.post-content', '.kg-content');
          break;
      }
    }

    return [...new Set(selectors)]; // Remove duplicates
  }

  /**
   * Get injection strategy based on profile
   */
  getInjectionStrategy(profile: WebsiteProfile): {
    method: 'direct' | 'delayed' | 'observer' | 'fallback';
    delay?: number;
    selector?: string;
    retries?: number;
  } {
    // High-CSP sites need careful injection
    if (profile.cspPolicy === 'strict') {
      return {
        method: 'fallback',
        retries: 3
      };
    }

    // SPAs need delayed or observer-based injection
    if (profile.isSPA) {
      return {
        method: 'observer',
        selector: 'main, article, [role="main"]'
      };
    }

    // Fast-loading sites can use direct injection
    if (profile.performance.pageLoadTime < this.config.performanceThreshold) {
      return {
        method: 'direct'
      };
    }

    // Default to delayed injection
    return {
      method: 'delayed',
      delay: Math.min(profile.performance.pageLoadTime * 0.5, 1000)
    };
  }

  // Private methods for profiling

  private detectWebsiteType(domain: string): WebsiteProfile['type'] {
    if (this.NEWS_PATTERNS.some(pattern => domain.includes(pattern))) {
      return 'news';
    }
    if (this.BLOG_PATTERNS.some(pattern => domain.includes(pattern))) {
      return 'blog';
    }
    if (this.SOCIAL_PATTERNS.some(pattern => domain.includes(pattern))) {
      return 'social';
    }

    // Check for e-commerce indicators
    if (domain.includes('shop') || domain.includes('store') ||
        document.querySelector('.cart, .checkout, .product')) {
      return 'ecommerce';
    }

    // Check for CMS indicators
    if (document.querySelector('.wp-content, .drupal, [data-drupal-]')) {
      return 'cms';
    }

    return 'other';
  }

  private async detectFramework(): Promise<WebsiteFramework> {
    for (const [name, patterns] of this.FRAMEWORK_PATTERNS) {
      let confidence = 0;
      const indicators: string[] = [];

      // Check DOM selectors
      for (const selector of patterns.selectors) {
        if (document.querySelector(selector)) {
          confidence += 20;
          indicators.push(`DOM: ${selector}`);
        }
      }

      // Check script sources
      const scripts = Array.from(document.scripts);
      for (const script of scripts) {
        for (const pattern of patterns.scripts) {
          if (pattern.test(script.src)) {
            confidence += 25;
            indicators.push(`Script: ${script.src}`);
          }
        }
      }

      // Check global variables
      for (const global of patterns.globals) {
        if ((window as any)[global]) {
          confidence += 30;
          indicators.push(`Global: ${global}`);
        }
      }

      // Check meta tags
      for (const meta of patterns.meta) {
        const metaTag = document.querySelector(`meta[name="${meta}"]`);
        if (metaTag && metaTag.getAttribute('content')?.toLowerCase().includes(name.toLowerCase())) {
          confidence += 25;
          indicators.push(`Meta: ${meta}`);
        }
      }

      if (confidence > 40) {
        return {
          name,
          version: this.detectFrameworkVersion(name),
          confidence: Math.min(confidence, 100),
          indicators
        };
      }
    }

    return {
      name: null,
      version: null,
      confidence: 0,
      indicators: []
    };
  }

  private detectFrameworkVersion(framework: string): string | null {
    try {
      switch (framework) {
        case 'React':
          return (window as any).React?.version || null;
        case 'Vue.js':
          return (window as any).Vue?.version || null;
        case 'Angular':
          return (window as any).angular?.version?.full || null;
        default:
          return null;
      }
    } catch {
      return null;
    }
  }

  private async detectCMS(): Promise<string | null> {
    for (const [cms, patterns] of this.CMS_PATTERNS) {
      // Check meta tags
      for (const meta of patterns.meta) {
        const generator = document.querySelector('meta[name="generator"]');
        if (generator?.getAttribute('content')?.includes(meta)) {
          return cms;
        }
      }

      // Check resource paths
      const resources = Array.from(document.querySelectorAll('script[src], link[href]'));
      for (const resource of resources) {
        const url = resource.getAttribute('src') || resource.getAttribute('href') || '';
        if (patterns.paths.some(path => url.includes(path))) {
          return cms;
        }
      }
    }

    return null;
  }

  private detectResponsiveDesign(): boolean {
    const viewport = document.querySelector('meta[name="viewport"]');
    if (!viewport) return false;

    const content = viewport.getAttribute('content') || '';
    return content.includes('width=device-width') || content.includes('responsive');
  }

  private async detectSPA(): Promise<boolean> {
    // Check for SPA frameworks
    if (this.profiles.get(window.location.hostname)?.framework.name === 'React' ||
        this.profiles.get(window.location.hostname)?.framework.name === 'Vue.js' ||
        this.profiles.get(window.location.hostname)?.framework.name === 'Angular') {
      return true;
    }

    // Check for History API usage
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;
    let historyAPIUsed = false;

    // Temporarily override to detect usage
    history.pushState = (...args) => {
      historyAPIUsed = true;
      return originalPushState.apply(history, args);
    };

    history.replaceState = (...args) => {
      historyAPIUsed = true;
      return originalReplaceState.apply(history, args);
    };

    // Restore after a short delay
    setTimeout(() => {
      history.pushState = originalPushState;
      history.replaceState = originalReplaceState;
    }, 1000);

    return historyAPIUsed;
  }

  private detectPaywall(): boolean {
    const paywallSelectors = [
      '.paywall', '.subscription-required', '.premium-content',
      '[data-paywall]', '.registration-required', '.subscriber-only'
    ];

    return paywallSelectors.some(selector => document.querySelector(selector));
  }

  private async detectCSPPolicy(): Promise<WebsiteProfile['cspPolicy']> {
    try {
      // Check for CSP meta tag
      const cspMeta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
      if (cspMeta) {
        const content = cspMeta.getAttribute('content') || '';
        if (content.includes("'unsafe-inline'") || content.includes("'unsafe-eval'")) {
          return 'permissive';
        }
        if (content.includes('strict-dynamic') || content.includes('nonce-')) {
          return 'strict';
        }
        return 'moderate';
      }

      // Try to detect CSP through injection test
      try {
        const testScript = document.createElement('script');
        testScript.textContent = '// CSP test';
        document.head.appendChild(testScript);
        document.head.removeChild(testScript);
        return 'permissive';
      } catch {
        return 'strict';
      }
    } catch {
      return 'none';
    }
  }

  private detectEncoding(): string {
    const charset = document.characterSet || document.charset;
    return charset?.toLowerCase() || 'utf-8';
  }

  private detectLanguage(): string {
    return document.documentElement.lang ||
           document.querySelector('meta[http-equiv="content-language"]')?.getAttribute('content') ||
           'en';
  }

  private findContentSelectors(): string[] {
    const selectors: string[] = [];

    // Look for semantic HTML
    if (document.querySelector('article')) selectors.push('article');
    if (document.querySelector('main')) selectors.push('main');
    if (document.querySelector('[role="main"]')) selectors.push('[role="main"]');

    // Look for common content classes
    const commonClasses = [
      'content', 'article-content', 'post-content', 'entry-content',
      'story-body', 'article-body', 'main-content'
    ];

    for (const className of commonClasses) {
      if (document.querySelector(`.${className}`)) {
        selectors.push(`.${className}`);
      }
    }

    return selectors;
  }

  private async profilePerformance(): Promise<PerformanceProfile> {
    const timing = performance.timing;
    const entries = performance.getEntriesByType('resource');

    return {
      pageLoadTime: timing.loadEventEnd - timing.navigationStart,
      domReadyTime: timing.domContentLoadedEventEnd - timing.navigationStart,
      resourceCount: entries.length,
      totalPageSize: entries.reduce((sum, entry: any) => sum + (entry.transferSize || 0), 0),
      hasLazyLoading: document.querySelector('[loading="lazy"]') !== null,
      hasServiceWorker: 'serviceWorker' in navigator && (await navigator.serviceWorker.getRegistrations()).length > 0
    };
  }

  private profileAccessibility(): AccessibilityProfile {
    return {
      hasAriaLabels: document.querySelector('[aria-label], [aria-labelledby]') !== null,
      hasSemanticHTML: document.querySelector('article, section, nav, aside, header, footer') !== null,
      hasSkipLinks: document.querySelector('a[href="#main"], a[href="#content"]') !== null,
      colorContrast: 'unknown', // Would need more complex analysis
      keyboardNavigable: document.querySelector('[tabindex]') !== null
    };
  }

  private async testCompatibility(): Promise<CompatibilityFlags> {
    const flags: CompatibilityFlags = {
      textSelectionWorks: true,
      allowsInjection: true,
      supportsContextMenu: true,
      handlesKeyboardEvents: true,
      allowsExternalCSS: true,
      allowsExternalJS: true,
      hasConflictingExtensions: false
    };

    try {
      // Test text selection
      const selection = window.getSelection();
      flags.textSelectionWorks = selection !== null;

      // Test injection
      const testDiv = document.createElement('div');
      testDiv.style.display = 'none';
      document.body.appendChild(testDiv);
      flags.allowsInjection = document.body.contains(testDiv);
      document.body.removeChild(testDiv);

      // Test external CSS
      const testStyle = document.createElement('style');
      testStyle.textContent = '/* test */';
      document.head.appendChild(testStyle);
      flags.allowsExternalCSS = document.head.contains(testStyle);
      document.head.removeChild(testStyle);

    } catch (error) {
      this.logger.warn('Compatibility test failed:', { error });
    }

    return flags;
  }

  private async getCachedProfile(domain: string): Promise<WebsiteProfile | null> {
    try {
      const result = await chrome.storage.local.get(`profile_${domain}`);
      return result[`profile_${domain}`] || null;
    } catch {
      return null;
    }
  }

  private async cacheProfile(profile: WebsiteProfile): Promise<void> {
    try {
      await chrome.storage.local.set({
        [`profile_${profile.domain}`]: profile
      });
    } catch (error) {
      this.logger.warn('Failed to cache profile:', { error });
    }
  }

  private isProfileValid(profile: WebsiteProfile): boolean {
    const now = new Date();
    const expiryTime = new Date(profile.lastProfiled);
    expiryTime.setHours(expiryTime.getHours() + this.config.profileExpiry);

    return now < expiryTime;
  }

  /**
   * Get cached profile for domain
   */
  getProfile(domain: string): WebsiteProfile | null {
    return this.profiles.get(domain) || null;
  }

  /**
   * Clear all cached profiles
   */
  clearCache(): void {
    this.profiles.clear();
  }
}

// Export singleton instance
export const websiteProfiler = new WebsiteProfiler();