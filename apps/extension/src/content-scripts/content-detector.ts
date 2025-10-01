/**
 * Content detection and validation for TruthTab content scripts
 * Analyzes webpage content to determine fact-checking suitability
 */

import { Logger } from '@/shared/logger';
import { DOMUtils, ContentAnalysis, ContentMetadata } from './dom-utils';

export interface SiteCompatibility {
  domain: string;
  isSupported: boolean;
  confidence: number;
  issues: string[];
  recommendations: string[];
  contentSelectors?: string[];
}

export interface ContentValidation {
  isValid: boolean;
  confidence: number;
  reasons: string[];
  analysis: ContentAnalysis;
  metadata: ContentMetadata;
  compatibility: SiteCompatibility;
  restrictions: string[];
}

export interface ContentChangeEvent {
  type: 'content_loaded' | 'content_changed' | 'navigation' | 'restriction_detected';
  validation?: ContentValidation;
  previousUrl?: string;
  newUrl?: string;
}

export class ContentDetector {
  private logger: Logger;
  private isActive: boolean = false;
  private currentValidation: ContentValidation | null = null;
  private mutationObserver: MutationObserver | null = null;
  private lastUrl: string = '';
  private lastAnalysisTime: number = 0;
  private eventListeners: (() => void)[] = [];

  // Performance optimization components
  private memoryProfiler: any = null;
  private gracefulErrorHandler: any = null;

  // Performance caching and optimization
  private analysisCache = new Map<string, ContentValidation>();
  private domAnalysisCache = new Map<string, any>();
  private lastCacheCleanup = Date.now();
  private readonly CACHE_CLEANUP_INTERVAL = 10 * 60 * 1000; // 10 minutes
  private readonly CACHE_MAX_SIZE = 50;

  // Configuration
  private readonly ANALYSIS_DEBOUNCE_MS = 1000;
  private readonly MIN_REANALYSIS_INTERVAL_MS = 5000;

  // Known news sites and their selectors
  private readonly SITE_PATTERNS = new Map<string, {
    selectors: string[];
    confidence: number;
    issues?: string[];
  }>([
    // Major news sites
    ['cnn.com', {
      selectors: ['.article__content', '.l-container', '.zn-body__read-all'],
      confidence: 95
    }],
    ['bbc.com', {
      selectors: ['[data-component="text-block"]', '.story-body', '.article__content'],
      confidence: 95
    }],
    ['nytimes.com', {
      selectors: ['.StoryBodyCompanionColumn', 'section[name="articleBody"]', '.article-wrap'],
      confidence: 95
    }],
    ['reuters.com', {
      selectors: ['.ArticleBodyWrapper', '.StandardArticleBody_body', '.article-wrap'],
      confidence: 95
    }],
    ['washingtonpost.com', {
      selectors: ['.article-body', '.paywall', '.teaser-content'],
      confidence: 90,
      issues: ['paywall']
    }],
    ['wsj.com', {
      selectors: ['.article-wrap', '.wsj-snippet-body'],
      confidence: 85,
      issues: ['paywall']
    }],

    // Blog platforms
    ['medium.com', {
      selectors: ['article', '.postArticle-content', 'section[data-field="body"]'],
      confidence: 85
    }],
    ['wordpress.com', {
      selectors: ['.entry-content', '.post-content', 'article'],
      confidence: 80
    }],
    ['blogger.com', {
      selectors: ['.post-body', '.entry-content'],
      confidence: 75
    }],

    // Social media (limited support)
    ['twitter.com', {
      selectors: ['[data-testid="tweetText"]', '.tweet-text'],
      confidence: 60,
      issues: ['dynamic-content', 'limited-context']
    }],
    ['facebook.com', {
      selectors: ['[data-ad-preview="message"]', '.userContent'],
      confidence: 50,
      issues: ['dynamic-content', 'privacy']
    }],

    // Academic/Research sites
    ['arxiv.org', {
      selectors: ['.ltx_document', '.abstract', '.ltx_section'],
      confidence: 90
    }],
    ['pubmed.ncbi.nlm.nih.gov', {
      selectors: ['.abstract', '.abstract-content'],
      confidence: 85
    }]
  ]);

  constructor() {
    this.logger = new Logger('ContentDetector');
    this.lastUrl = window.location.href;
    this.initializePerformanceComponents();
  }

  private initializePerformanceComponents(): void {
    try {
      if (typeof window !== 'undefined' && (window as any).truthTabPerformance) {
        this.memoryProfiler = (window as any).truthTabPerformance.memoryProfiler;
        this.gracefulErrorHandler = (window as any).truthTabPerformance.gracefulErrorHandler;
        this.logger.debug('Performance components initialized');
      }
    } catch (error) {
      this.logger.warn('Failed to initialize performance components', { error });
    }
  }

  /**
   * Initialize content detection
   */
  public initialize(): void {
    if (this.isActive) {
      this.logger.warn('ContentDetector already initialized');
      return;
    }

    try {
      this.setupEventListeners();
      this.setupMutationObserver();
      this.performInitialAnalysis();
      this.isActive = true;
      this.logger.info('ContentDetector initialized');
    } catch (error) {
      this.logger.error('Failed to initialize ContentDetector', { error });
      throw error;
    }
  }

  /**
   * Destroy content detector
   */
  public destroy(): void {
    if (!this.isActive) return;

    try {
      this.cleanup();
      this.isActive = false;
      this.logger.info('ContentDetector destroyed');
    } catch (error) {
      this.logger.error('Failed to destroy ContentDetector', { error });
    }
  }

  /**
   * Get current content validation
   */
  public getCurrentValidation(): ContentValidation | null {
    return this.currentValidation;
  }

  /**
   * Force re-analysis of content
   */
  public async reanalyze(): Promise<ContentValidation> {
    try {
      const validation = await this.analyzeCurrentContent();
      this.updateValidation(validation);
      return validation;
    } catch (error) {
      this.logger.error('Failed to reanalyze content', { error });
      throw error;
    }
  }

  /**
   * Check if current page is suitable for fact-checking
   */
  public isContentSuitable(): boolean {
    return this.currentValidation?.isValid ?? false;
  }

  /**
   * Get site-specific compatibility information
   */
  public getSiteCompatibility(domain?: string): SiteCompatibility {
    const targetDomain = domain || window.location.hostname;
    return this.analyzeSiteCompatibility(targetDomain);
  }

  // Private methods

  private setupEventListeners(): void {
    // Listen for URL changes (SPA navigation)
    this.eventListeners.push(
      this.addEventListener(window, 'popstate', this.handleUrlChange.bind(this))
    );

    // Listen for DOM content loaded
    if (document.readyState === 'loading') {
      this.eventListeners.push(
        this.addEventListener(document, 'DOMContentLoaded', this.handleDOMContentLoaded.bind(this))
      );
    }

    // Listen for window load
    this.eventListeners.push(
      this.addEventListener(window, 'load', this.handleWindowLoad.bind(this))
    );

    this.logger.debug('Content detection event listeners set up');
  }

  private setupMutationObserver(): void {
    try {
      this.mutationObserver = new MutationObserver(this.handleMutations.bind(this));

      this.mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: false,
        characterData: false
      });

      this.logger.debug('Mutation observer set up');
    } catch (error) {
      this.logger.warn('Failed to set up mutation observer', { error });
    }
  }

  private async performInitialAnalysis(): Promise<void> {
    try {
      // Wait a bit for dynamic content to load
      await new Promise(resolve => setTimeout(resolve, 500));

      const validation = await this.analyzeCurrentContent();
      this.updateValidation(validation);

      this.logger.info('Initial content analysis completed', {
        isValid: validation.isValid,
        confidence: validation.confidence,
        contentType: validation.analysis.contentType
      });
    } catch (error) {
      this.logger.error('Failed to perform initial analysis', { error });
    }
  }

  private handleUrlChange(): void {
    const newUrl = window.location.href;
    if (newUrl !== this.lastUrl) {
      this.logger.debug('URL changed', { from: this.lastUrl, to: newUrl });

      const previousUrl = this.lastUrl;
      this.lastUrl = newUrl;

      // Debounce analysis after URL change
      setTimeout(() => {
        this.performUrlChangeAnalysis(previousUrl, newUrl);
      }, this.ANALYSIS_DEBOUNCE_MS);
    }
  }

  private handleDOMContentLoaded(): void {
    this.logger.debug('DOM content loaded');
    setTimeout(() => {
      this.performContentChangeAnalysis('content_loaded');
    }, this.ANALYSIS_DEBOUNCE_MS);
  }

  private handleWindowLoad(): void {
    this.logger.debug('Window loaded');
    setTimeout(() => {
      this.performContentChangeAnalysis('content_loaded');
    }, this.ANALYSIS_DEBOUNCE_MS);
  }

  private handleMutations(mutations: MutationRecord[]): void {
    // Check if mutations might affect content analysis
    const significantChange = mutations.some(mutation => {
      if (mutation.type === 'childList') {
        return mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0;
      }
      return false;
    });

    if (significantChange) {
      // Debounce mutation-triggered analysis
      const now = Date.now();
      if (now - this.lastAnalysisTime > this.MIN_REANALYSIS_INTERVAL_MS) {
        setTimeout(() => {
          this.performContentChangeAnalysis('content_changed');
        }, this.ANALYSIS_DEBOUNCE_MS);
      }
    }
  }

  private async performUrlChangeAnalysis(previousUrl: string, newUrl: string): Promise<void> {
    try {
      const validation = await this.analyzeCurrentContent();
      this.updateValidation(validation);

      this.notifyContentChange({
        type: 'navigation',
        validation,
        previousUrl,
        newUrl
      });
    } catch (error) {
      this.logger.error('Failed to perform URL change analysis', { error });
    }
  }

  private async performContentChangeAnalysis(changeType: 'content_loaded' | 'content_changed'): Promise<void> {
    try {
      const validation = await this.analyzeCurrentContent();
      this.updateValidation(validation);

      this.notifyContentChange({
        type: changeType,
        validation
      });

      this.lastAnalysisTime = Date.now();
    } catch (error) {
      this.logger.error('Failed to perform content change analysis', { error });
    }
  }

  private async analyzeCurrentContent(): Promise<ContentValidation> {
    const startTime = performance.now();
    const url = window.location.href;

    try {
      // Check cache first for performance optimization
      const cacheKey = this.generateAnalysisCacheKey(url);
      const cached = this.analysisCache.get(cacheKey);
      if (cached) {
        this.logPerformanceMetric('analyzeCurrentContent', performance.now() - startTime, true);
        return cached;
      }

      // Cleanup cache periodically
      this.cleanupCacheIfNeeded();

      // Extract metadata and analyze content with caching
      const metadata = this.getCachedOrExtract('metadata', () => DOMUtils.extractPageMetadata());
      const analysis = this.getCachedOrExtract('analysis', () => DOMUtils.analyzeContent());
      const restrictions = this.getCachedOrExtract('restrictions', () => DOMUtils.detectContentRestrictions());

      const compatibility = this.analyzeSiteCompatibility(metadata.domain);

      // Calculate overall confidence
      let confidence = 0;

      // Base confidence from content analysis
      confidence += analysis.confidence * 0.4;

      // Site compatibility bonus
      confidence += compatibility.confidence * 0.3;

      // Content type bonus
      if (analysis.contentType === 'article' || analysis.contentType === 'news') {
        confidence += 20;
      } else if (analysis.contentType === 'blog') {
        confidence += 15;
      }

      // Restrictions penalty
      if (restrictions.includes('paywall')) {
        confidence -= 20;
      }
      if (restrictions.includes('content-gate')) {
        confidence -= 15;
      }
      if (restrictions.includes('loading')) {
        confidence -= 10;
      }

      confidence = Math.max(0, Math.min(100, confidence));

      // Determine validity
      const reasons: string[] = [];

      if (analysis.wordCount < 100) {
        reasons.push('Insufficient text content');
      }

      if (analysis.textDensity < 0.1) {
        reasons.push('Low text density');
      }

      if (!compatibility.isSupported) {
        reasons.push('Site not supported');
      }

      if (restrictions.length > 0) {
        reasons.push(`Content restrictions: ${restrictions.join(', ')}`);
      }

      if (!analysis.hasStructuredContent) {
        reasons.push('Lacks structured content');
      }

      const isValid = confidence > 60 && reasons.length === 0;

      const result = {
        isValid,
        confidence,
        reasons,
        analysis,
        metadata,
        compatibility,
        restrictions
      };

      // Cache the result for future use
      this.cacheAnalysisResult(cacheKey, result);
      this.logPerformanceMetric('analyzeCurrentContent', performance.now() - startTime, false);

      return result;

    } catch (error) {
      if (this.gracefulErrorHandler) {
        const errorResult = await this.gracefulErrorHandler.handleError(error, {
          component: 'ContentDetector',
          operation: 'analyzeCurrentContent',
          url,
          timestamp: new Date()
        });

        if (errorResult.recoverySuccessful && errorResult.fallbackData) {
          this.logPerformanceMetric('analyzeCurrentContent', performance.now() - startTime, false);
          return errorResult.fallbackData;
        }
      }

      this.logger.error('Failed to analyze current content', { error });
      this.logPerformanceMetric('analyzeCurrentContent', performance.now() - startTime, false);

      // Return minimal validation
      return {
        isValid: false,
        confidence: 0,
        reasons: ['Analysis failed'],
        analysis: {
          isArticle: false,
          textDensity: 0,
          wordCount: 0,
          hasStructuredContent: false,
          confidence: 0,
          contentType: 'other'
        },
        metadata: DOMUtils.extractPageMetadata(),
        compatibility: this.analyzeSiteCompatibility(window.location.hostname),
        restrictions: []
      };
    }
  }

  private analyzeSiteCompatibility(domain: string): SiteCompatibility {
    // Check exact domain match
    const exactMatch = this.SITE_PATTERNS.get(domain);
    if (exactMatch) {
      return {
        domain,
        isSupported: true,
        confidence: exactMatch.confidence,
        issues: exactMatch.issues || [],
        recommendations: [],
        contentSelectors: exactMatch.selectors
      };
    }

    // Check subdomain matches
    for (const [pattern, config] of this.SITE_PATTERNS.entries()) {
      if (domain.endsWith(pattern)) {
        return {
          domain,
          isSupported: true,
          confidence: Math.max(config.confidence - 10, 50), // Slightly lower confidence for subdomains
          issues: config.issues || [],
          recommendations: [],
          contentSelectors: config.selectors
        };
      }
    }

    // Check for common CMS patterns
    const cmsPatterns = [
      { pattern: /wordpress/, confidence: 70, type: 'WordPress' },
      { pattern: /drupal/, confidence: 65, type: 'Drupal' },
      { pattern: /joomla/, confidence: 60, type: 'Joomla' },
      { pattern: /ghost/, confidence: 75, type: 'Ghost' }
    ];

    for (const cms of cmsPatterns) {
      if (cms.pattern.test(domain) || cms.pattern.test(document.documentElement.outerHTML.toLowerCase())) {
        return {
          domain,
          isSupported: true,
          confidence: cms.confidence,
          issues: ['unknown-structure'],
          recommendations: [`Detected ${cms.type} CMS - using generic selectors`],
          contentSelectors: ['.content', '.post-content', '.entry-content', 'article']
        };
      }
    }

    // Generic compatibility assessment
    const genericContent = DOMUtils.findMainContent();
    const hasContent = genericContent && DOMUtils.extractTextContent(genericContent).length > 200;

    return {
      domain,
      isSupported: hasContent,
      confidence: hasContent ? 50 : 20,
      issues: hasContent ? ['unknown-site'] : ['no-content-found'],
      recommendations: hasContent
        ? ['Using generic content detection - may have limited accuracy']
        : ['No suitable content found for fact-checking'],
      contentSelectors: ['main', 'article', '.content', '.post', '#content']
    };
  }

  private updateValidation(validation: ContentValidation): void {
    const changed = !this.currentValidation ||
                   this.currentValidation.isValid !== validation.isValid ||
                   Math.abs(this.currentValidation.confidence - validation.confidence) > 10;

    this.currentValidation = validation;

    if (changed) {
      this.logger.debug('Content validation updated', {
        isValid: validation.isValid,
        confidence: validation.confidence,
        domain: validation.metadata.domain
      });
    }
  }

  private notifyContentChange(event: ContentChangeEvent): void {
    try {
      // Dispatch custom event
      const customEvent = new CustomEvent('truthtab:content-change', {
        detail: event
      });
      document.dispatchEvent(customEvent);

      // Send message to background script
      chrome.runtime.sendMessage({
        type: 'CONTENT_CHANGE',
        payload: event
      }).catch(error => {
        this.logger.warn('Failed to send content change message', { error });
      });
    } catch (error) {
      this.logger.warn('Failed to notify content change', { error });
    }
  }

  private addEventListener(target: EventTarget, event: string, handler: EventListener): () => void {
    target.addEventListener(event, handler);
    return () => target.removeEventListener(event, handler);
  }

  private cleanup(): void {
    // Remove event listeners
    this.eventListeners.forEach(cleanup => cleanup());
    this.eventListeners = [];

    // Disconnect mutation observer
    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
      this.mutationObserver = null;
    }

    // Clear performance caches
    this.analysisCache.clear();
    this.domAnalysisCache.clear();

    // Clear state
    this.currentValidation = null;
  }

  // Performance optimization methods

  private generateAnalysisCacheKey(url: string): string {
    // Create cache key based on URL and DOM structure hash
    const domStructureHash = this.getDOMStructureHash();
    return `analysis_${url}_${domStructureHash}`;
  }

  private getDOMStructureHash(): string {
    // Simple hash of key DOM elements for cache invalidation
    const keyElements = document.querySelectorAll('main, article, .content, #content, .post');
    const elementsText = Array.from(keyElements)
      .slice(0, 3) // Only check first 3 elements for performance
      .map(el => el.tagName + el.className)
      .join('|');
    return btoa(elementsText).substring(0, 10);
  }

  private getCachedOrExtract<T>(type: string, extractor: () => T): T {
    const cacheKey = `${type}_${this.getDOMStructureHash()}`;
    const cached = this.domAnalysisCache.get(cacheKey);

    if (cached) {
      return cached;
    }

    const result = extractor();
    this.domAnalysisCache.set(cacheKey, result);

    // Prevent cache from growing too large
    if (this.domAnalysisCache.size > this.CACHE_MAX_SIZE) {
      const firstKey = this.domAnalysisCache.keys().next().value;
      this.domAnalysisCache.delete(firstKey);
    }

    return result;
  }

  private cacheAnalysisResult(key: string, result: ContentValidation): void {
    // Prevent cache from growing too large
    if (this.analysisCache.size >= this.CACHE_MAX_SIZE) {
      const firstKey = this.analysisCache.keys().next().value;
      this.analysisCache.delete(firstKey);
    }
    this.analysisCache.set(key, result);
  }

  private cleanupCacheIfNeeded(): void {
    const now = Date.now();
    if (now - this.lastCacheCleanup > this.CACHE_CLEANUP_INTERVAL) {
      // Clear cache periodically to prevent memory leaks
      this.analysisCache.clear();
      this.domAnalysisCache.clear();
      this.lastCacheCleanup = now;
      this.logger.debug('Analysis cache cleaned up');
    }
  }

  private logPerformanceMetric(operation: string, duration: number, cacheHit: boolean): void {
    if (this.memoryProfiler) {
      try {
        this.memoryProfiler.trackOperation({
          component: 'ContentDetector',
          operation,
          duration,
          cacheHit,
          timestamp: Date.now()
        });
      } catch (error) {
        // Silently fail performance tracking
      }
    }
  }
}