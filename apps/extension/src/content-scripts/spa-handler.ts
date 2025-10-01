/**
 * Single Page Application (SPA) and dynamic content handler for TruthTab
 * Manages URL changes, dynamic content loading, and lazy loading scenarios
 */

import { Logger } from '@/shared/logger';
import { DOMUtils } from './dom-utils';

export interface SPANavigationEvent {
  type: 'pushstate' | 'replacestate' | 'popstate' | 'hashchange';
  oldUrl: string;
  newUrl: string;
  timestamp: number;
  historyLength: number;
}

export interface DynamicContentEvent {
  type: 'content_added' | 'content_removed' | 'content_modified' | 'lazy_loaded';
  target: Element;
  mutations: MutationRecord[];
  timestamp: number;
}

export interface SPAConfig {
  enableUrlMonitoring: boolean;
  enableMutationObserver: boolean;
  enableIntersectionObserver: boolean;
  debounceDelay: number;
  mutationThrottle: number;
}

export class SPAHandler {
  private logger: Logger;
  private config: SPAConfig;
  private isActive: boolean = false;

  // URL monitoring
  private currentUrl: string = '';
  private urlChangeCallbacks: Set<(event: SPANavigationEvent) => void> = new Set();

  // Mutation monitoring
  private mutationObserver: MutationObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private contentChangeCallbacks: Set<(event: DynamicContentEvent) => void> = new Set();

  // Throttling and debouncing
  private urlChangeTimer: number | null = null;
  private mutationTimer: number | null = null;
  private pendingMutations: MutationRecord[] = [];

  // Event listeners
  private eventListeners: (() => void)[] = [];

  constructor(config?: Partial<SPAConfig>) {
    this.logger = new Logger('SPAHandler');
    this.currentUrl = window.location.href;

    this.config = {
      enableUrlMonitoring: true,
      enableMutationObserver: true,
      enableIntersectionObserver: true,
      debounceDelay: 300,
      mutationThrottle: 1000,
      ...config
    };
  }

  /**
   * Initialize SPA handling
   */
  public initialize(): void {
    if (this.isActive) {
      this.logger.warn('SPAHandler already initialized');
      return;
    }

    try {
      if (this.config.enableUrlMonitoring) {
        this.setupUrlMonitoring();
      }

      if (this.config.enableMutationObserver) {
        this.setupMutationObserver();
      }

      if (this.config.enableIntersectionObserver) {
        this.setupIntersectionObserver();
      }

      this.isActive = true;
      this.logger.info('SPAHandler initialized', { config: this.config });

    } catch (error) {
      this.logger.error('Failed to initialize SPAHandler', { error });
      throw error;
    }
  }

  /**
   * Destroy SPA handler
   */
  public destroy(): void {
    if (!this.isActive) return;

    try {
      this.cleanup();
      this.isActive = false;
      this.logger.info('SPAHandler destroyed');

    } catch (error) {
      this.logger.error('Failed to destroy SPAHandler', { error });
    }
  }

  /**
   * Register callback for URL changes
   */
  public onUrlChange(callback: (event: SPANavigationEvent) => void): () => void {
    this.urlChangeCallbacks.add(callback);

    return () => {
      this.urlChangeCallbacks.delete(callback);
    };
  }

  /**
   * Register callback for content changes
   */
  public onContentChange(callback: (event: DynamicContentEvent) => void): () => void {
    this.contentChangeCallbacks.add(callback);

    return () => {
      this.contentChangeCallbacks.delete(callback);
    };
  }

  /**
   * Force check for URL changes (useful for frameworks that don't trigger events)
   */
  public checkUrlChange(): void {
    const newUrl = window.location.href;
    if (newUrl !== this.currentUrl) {
      this.handleUrlChange('pushstate', this.currentUrl, newUrl);
    }
  }

  /**
   * Manually trigger content reanalysis
   */
  public triggerContentReanalysis(): void {
    this.logger.debug('Manual content reanalysis triggered');

    // Create a synthetic content change event
    const event: DynamicContentEvent = {
      type: 'content_modified',
      target: document.body,
      mutations: [],
      timestamp: Date.now()
    };

    this.notifyContentChange(event);
  }

  /**
   * Check if current environment is likely a SPA
   */
  public detectSPA(): {
    isSPA: boolean;
    confidence: number;
    indicators: string[];
  } {
    const indicators: string[] = [];
    let confidence = 0;

    // Check for common SPA frameworks
    const frameworks = [
      { name: 'React', check: () => window.React || document.querySelector('[data-reactroot]') },
      { name: 'Vue', check: () => window.Vue || document.querySelector('[data-v-]') },
      { name: 'Angular', check: () => window.ng || document.querySelector('[ng-app], [ng-version]') },
      { name: 'Ember', check: () => window.Ember || document.querySelector('.ember-application') },
      { name: 'Svelte', check: () => document.querySelector('[data-svelte]') }
    ];

    frameworks.forEach(framework => {
      if (framework.check()) {
        indicators.push(`${framework.name} detected`);
        confidence += 20;
      }
    });

    // Check for SPA-like DOM structure
    if (document.querySelector('#app, #root, .app, .application')) {
      indicators.push('SPA-like DOM structure');
      confidence += 15;
    }

    // Check for History API usage
    if (window.history && window.history.pushState) {
      confidence += 10;
    }

    // Check for hash-based routing
    if (window.location.hash.includes('#/') || window.location.hash.includes('#!/')) {
      indicators.push('Hash-based routing');
      confidence += 15;
    }

    // Check for dynamic script loading
    const scriptTags = document.querySelectorAll('script[src*="chunk"], script[src*="bundle"]');
    if (scriptTags.length > 0) {
      indicators.push('Dynamic script loading detected');
      confidence += 10;
    }

    // Check for module bundler artifacts
    if (document.documentElement.innerHTML.includes('__webpack') ||
        document.documentElement.innerHTML.includes('webpackJsonp')) {
      indicators.push('Webpack detected');
      confidence += 10;
    }

    const isSPA = confidence > 30;

    return {
      isSPA,
      confidence: Math.min(confidence, 100),
      indicators
    };
  }

  // Private methods

  private setupUrlMonitoring(): void {
    // Override History API methods to detect programmatic navigation
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    history.pushState = (...args) => {
      const oldUrl = this.currentUrl;
      originalPushState.apply(history, args);
      const newUrl = window.location.href;
      this.handleUrlChange('pushstate', oldUrl, newUrl);
    };

    history.replaceState = (...args) => {
      const oldUrl = this.currentUrl;
      originalReplaceState.apply(history, args);
      const newUrl = window.location.href;
      this.handleUrlChange('replacestate', oldUrl, newUrl);
    };

    // Listen for browser navigation
    this.eventListeners.push(
      this.addEventListener(window, 'popstate', () => {
        const oldUrl = this.currentUrl;
        const newUrl = window.location.href;
        this.handleUrlChange('popstate', oldUrl, newUrl);
      })
    );

    // Listen for hash changes
    this.eventListeners.push(
      this.addEventListener(window, 'hashchange', () => {
        const oldUrl = this.currentUrl;
        const newUrl = window.location.href;
        this.handleUrlChange('hashchange', oldUrl, newUrl);
      })
    );

    // Periodic check for URL changes (fallback)
    const urlCheckInterval = setInterval(() => {
      this.checkUrlChange();
    }, 1000);

    this.eventListeners.push(() => clearInterval(urlCheckInterval));

    this.logger.debug('URL monitoring set up');
  }

  private setupMutationObserver(): void {
    try {
      this.mutationObserver = new MutationObserver((mutations) => {
        this.handleMutations(mutations);
      });

      // Observe changes to the entire document
      this.mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'id', 'data-*'],
        characterData: false
      });

      this.logger.debug('Mutation observer set up');

    } catch (error) {
      this.logger.warn('Failed to set up mutation observer', { error });
    }
  }

  private setupIntersectionObserver(): void {
    try {
      // Observe elements entering viewport (for lazy loading detection)
      this.intersectionObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            this.handleLazyLoad(entry.target);
          }
        });
      }, {
        rootMargin: '50px',
        threshold: 0.1
      });

      // Observe common lazy loading containers
      const lazySelectors = [
        '[data-lazy]',
        '[loading="lazy"]',
        '.lazy-load',
        '.infinite-scroll',
        '[data-src]'
      ];

      lazySelectors.forEach(selector => {
        document.querySelectorAll(selector).forEach(element => {
          this.intersectionObserver!.observe(element);
        });
      });

      this.logger.debug('Intersection observer set up');

    } catch (error) {
      this.logger.warn('Failed to set up intersection observer', { error });
    }
  }

  private handleUrlChange(
    type: SPANavigationEvent['type'],
    oldUrl: string,
    newUrl: string
  ): void {
    if (newUrl === oldUrl) return;

    this.clearUrlChangeTimer();

    // Debounce URL change handling
    this.urlChangeTimer = window.setTimeout(() => {
      this.currentUrl = newUrl;

      const event: SPANavigationEvent = {
        type,
        oldUrl,
        newUrl,
        timestamp: Date.now(),
        historyLength: history.length
      };

      this.notifyUrlChange(event);

      this.logger.debug('URL changed', {
        type,
        from: oldUrl,
        to: newUrl
      });

    }, this.config.debounceDelay);
  }

  private handleMutations(mutations: MutationRecord[]): void {
    // Filter significant mutations
    const significantMutations = mutations.filter(mutation => {
      if (mutation.type === 'childList') {
        return mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0;
      }

      if (mutation.type === 'attributes') {
        // Only track certain attribute changes
        return ['class', 'id', 'data-loaded', 'data-state'].includes(mutation.attributeName || '');
      }

      return false;
    });

    if (significantMutations.length === 0) return;

    // Add to pending mutations
    this.pendingMutations.push(...significantMutations);

    // Throttle mutation processing
    if (!this.mutationTimer) {
      this.mutationTimer = window.setTimeout(() => {
        this.processPendingMutations();
      }, this.config.mutationThrottle);
    }
  }

  private processPendingMutations(): void {
    if (this.pendingMutations.length === 0) return;

    const mutations = [...this.pendingMutations];
    this.pendingMutations = [];
    this.mutationTimer = null;

    // Analyze mutations for content changes
    const contentChanges = this.analyzeMutations(mutations);

    contentChanges.forEach(change => {
      this.notifyContentChange(change);
    });

    this.logger.debug('Processed mutations', {
      mutationCount: mutations.length,
      contentChanges: contentChanges.length
    });
  }

  private analyzeMutations(mutations: MutationRecord[]): DynamicContentEvent[] {
    const events: DynamicContentEvent[] = [];
    const processedElements = new Set<Element>();

    mutations.forEach(mutation => {
      const target = mutation.target as Element;

      // Skip if already processed
      if (processedElements.has(target)) return;

      // Check for significant content additions
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        const hasTextContent = Array.from(mutation.addedNodes).some(node => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;
            const text = DOMUtils.extractTextContent(element);
            return text.length > 50; // Significant text content
          }
          return false;
        });

        if (hasTextContent) {
          events.push({
            type: 'content_added',
            target,
            mutations: [mutation],
            timestamp: Date.now()
          });

          processedElements.add(target);
        }
      }

      // Check for content removals
      if (mutation.type === 'childList' && mutation.removedNodes.length > 0) {
        const hadTextContent = Array.from(mutation.removedNodes).some(node => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;
            return element.textContent && element.textContent.length > 50;
          }
          return false;
        });

        if (hadTextContent) {
          events.push({
            type: 'content_removed',
            target,
            mutations: [mutation],
            timestamp: Date.now()
          });

          processedElements.add(target);
        }
      }

      // Check for attribute changes that might indicate state changes
      if (mutation.type === 'attributes') {
        const attributeName = mutation.attributeName;
        if (attributeName && ['data-loaded', 'data-state', 'class'].includes(attributeName)) {
          events.push({
            type: 'content_modified',
            target,
            mutations: [mutation],
            timestamp: Date.now()
          });

          processedElements.add(target);
        }
      }
    });

    return events;
  }

  private handleLazyLoad(target: Element): void {
    this.logger.debug('Lazy load detected', {
      element: target.tagName,
      classes: target.className
    });

    const event: DynamicContentEvent = {
      type: 'lazy_loaded',
      target,
      mutations: [],
      timestamp: Date.now()
    };

    this.notifyContentChange(event);

    // Stop observing this element
    if (this.intersectionObserver) {
      this.intersectionObserver.unobserve(target);
    }
  }

  private notifyUrlChange(event: SPANavigationEvent): void {
    this.urlChangeCallbacks.forEach(callback => {
      try {
        callback(event);
      } catch (error) {
        this.logger.warn('Error in URL change callback', { error });
      }
    });

    // Dispatch custom event
    const customEvent = new CustomEvent('truthtab:spa-navigation', {
      detail: event
    });
    document.dispatchEvent(customEvent);
  }

  private notifyContentChange(event: DynamicContentEvent): void {
    this.contentChangeCallbacks.forEach(callback => {
      try {
        callback(event);
      } catch (error) {
        this.logger.warn('Error in content change callback', { error });
      }
    });

    // Dispatch custom event
    const customEvent = new CustomEvent('truthtab:spa-content-change', {
      detail: event
    });
    document.dispatchEvent(customEvent);
  }

  private clearUrlChangeTimer(): void {
    if (this.urlChangeTimer) {
      clearTimeout(this.urlChangeTimer);
      this.urlChangeTimer = null;
    }
  }

  private addEventListener(
    target: EventTarget,
    event: string,
    handler: EventListener
  ): () => void {
    target.addEventListener(event, handler);
    return () => target.removeEventListener(event, handler);
  }

  private cleanup(): void {
    // Clear timers
    this.clearUrlChangeTimer();
    if (this.mutationTimer) {
      clearTimeout(this.mutationTimer);
      this.mutationTimer = null;
    }

    // Disconnect observers
    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
      this.mutationObserver = null;
    }

    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
      this.intersectionObserver = null;
    }

    // Remove event listeners
    this.eventListeners.forEach(cleanup => cleanup());
    this.eventListeners = [];

    // Clear callbacks
    this.urlChangeCallbacks.clear();
    this.contentChangeCallbacks.clear();

    // Clear pending mutations
    this.pendingMutations = [];
  }
}