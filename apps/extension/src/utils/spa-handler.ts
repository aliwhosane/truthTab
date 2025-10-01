/**
 * Single Page Application (SPA) Handler
 * Handles dynamic content loading, navigation changes, and content updates in SPAs
 */

import { Logger } from '@/shared/logger';
import { WebsiteProfile } from '@/shared/types';

interface SPAConfig {
  navigationTimeout: number;
  contentWaitTime: number;
  maxRetries: number;
  observerConfig: {
    childList: boolean;
    subtree: boolean;
    characterData: boolean;
  };
}

interface NavigationEvent {
  type: 'pushstate' | 'popstate' | 'hashchange' | 'mutation';
  url: string;
  timestamp: number;
  contentChanged: boolean;
}

interface ContentChangeObserver {
  observer: MutationObserver;
  callback: (mutations: MutationRecord[]) => void;
  targetSelector: string;
}

export class SPAHandler {
  private logger: Logger;
  private config: SPAConfig;
  private isEnabled: boolean = false;
  private observers: Map<string, ContentChangeObserver> = new Map();
  private navigationHistory: NavigationEvent[] = [];
  private lastContentHash: string = '';
  private contentStabilityTimer: NodeJS.Timeout | null = null;

  constructor(config: Partial<SPAConfig> = {}) {
    this.logger = new Logger('SPAHandler');
    this.config = {
      navigationTimeout: 5000,
      contentWaitTime: 1000,
      maxRetries: 3,
      observerConfig: {
        childList: true,
        subtree: true,
        characterData: true
      },
      ...config
    };
  }

  /**
   * Initialize SPA handling for a website
   */
  async initialize(profile: WebsiteProfile): Promise<void> {
    if (!profile.isSPA) {
      this.logger.info('Site is not SPA, skipping SPA handler initialization');
      return;
    }

    try {
      this.logger.info('Initializing SPA handler', {
        domain: profile.domain,
        framework: profile.framework
      });

      this.isEnabled = true;
      this.setupNavigationListeners();
      this.setupContentObserver(profile);
      this.recordInitialState();

      this.logger.info('SPA handler initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize SPA handler:', error);
      this.isEnabled = false;
    }
  }

  /**
   * Cleanup SPA handler
   */
  cleanup(): void {
    this.logger.info('Cleaning up SPA handler');

    this.isEnabled = false;
    this.removeNavigationListeners();
    this.removeAllObservers();
    this.clearStabilityTimer();
    this.navigationHistory = [];
  }

  /**
   * Check if content has stabilized after navigation
   */
  async waitForContentStability(timeout: number = this.config.navigationTimeout): Promise<boolean> {
    return new Promise((resolve) => {
      let stabilityCount = 0;
      const requiredStability = 3; // Content must be stable for 3 checks
      const checkInterval = 200;

      const stabilityCheck = setInterval(() => {
        const currentHash = this.getContentHash();

        if (currentHash === this.lastContentHash) {
          stabilityCount++;
          if (stabilityCount >= requiredStability) {
            clearInterval(stabilityCheck);
            this.logger.debug('Content stabilized');
            resolve(true);
          }
        } else {
          stabilityCount = 0;
          this.lastContentHash = currentHash;
        }
      }, checkInterval);

      // Timeout fallback
      setTimeout(() => {
        clearInterval(stabilityCheck);
        this.logger.warn('Content stability timeout reached');
        resolve(false);
      }, timeout);
    });
  }

  /**
   * Wait for specific content to appear
   */
  async waitForContent(selector: string, timeout: number = this.config.contentWaitTime): Promise<Element | null> {
    return new Promise((resolve) => {
      const checkContent = () => {
        const element = document.querySelector(selector);
        if (element && element.textContent && element.textContent.trim().length > 0) {
          resolve(element);
          return;
        }
      };

      // Check immediately
      checkContent();

      // Set up observer for content
      const observer = new MutationObserver(() => {
        checkContent();
      });

      observer.observe(document.body, this.config.observerConfig);

      // Timeout
      setTimeout(() => {
        observer.disconnect();
        resolve(null);
      }, timeout);
    });
  }

  /**
   * Detect if navigation has occurred
   */
  hasNavigationOccurred(): boolean {
    return this.navigationHistory.length > 1;
  }

  /**
   * Get the latest navigation event
   */
  getLastNavigation(): NavigationEvent | null {
    return this.navigationHistory[this.navigationHistory.length - 1] || null;
  }

  /**
   * Check if current page content is different from initial load
   */
  hasContentChanged(): boolean {
    const currentHash = this.getContentHash();
    const initialHash = this.navigationHistory[0]?.url || '';
    return currentHash !== initialHash;
  }

  /**
   * Setup navigation event listeners
   */
  private setupNavigationListeners(): void {
    // History API navigation
    window.addEventListener('popstate', this.handlePopState);

    // Override pushState and replaceState
    this.overrideHistoryMethods();

    // Hash change navigation
    window.addEventListener('hashchange', this.handleHashChange);

    this.logger.debug('Navigation listeners set up');
  }

  /**
   * Remove navigation event listeners
   */
  private removeNavigationListeners(): void {
    window.removeEventListener('popstate', this.handlePopState);
    window.removeEventListener('hashchange', this.handleHashChange);

    // Restore original history methods
    this.restoreHistoryMethods();

    this.logger.debug('Navigation listeners removed');
  }

  /**
   * Setup content change observer
   */
  private setupContentObserver(profile: WebsiteProfile): void {
    const targetSelectors = this.getObserverTargets(profile);

    targetSelectors.forEach((selector, index) => {
      const target = document.querySelector(selector);
      if (!target) return;

      const observerId = `content-observer-${index}`;
      const callback = (mutations: MutationRecord[]) => {
        this.handleContentMutation(mutations, selector);
      };

      const observer = new MutationObserver(callback);
      observer.observe(target, this.config.observerConfig);

      this.observers.set(observerId, {
        observer,
        callback,
        targetSelector: selector
      });
    });

    this.logger.debug('Content observers set up', {
      observerCount: this.observers.size
    });
  }

  /**
   * Remove all content observers
   */
  private removeAllObservers(): void {
    this.observers.forEach((observerData) => {
      observerData.observer.disconnect();
    });
    this.observers.clear();
    this.logger.debug('All observers removed');
  }

  /**
   * Get target selectors for content observation based on website profile
   */
  private getObserverTargets(profile: WebsiteProfile): string[] {
    const targets = ['main', 'article', '[role="main"]', '.content'];

    // Framework-specific targets
    switch (profile.framework) {
      case 'React':
        targets.push('#root', '#app', '[data-reactroot]');
        break;
      case 'Vue':
        targets.push('#app', '[data-v-]');
        break;
      case 'Angular':
        targets.push('app-root', '[ng-app]');
        break;
      case 'Next.js':
        targets.push('#__next');
        break;
      case 'Nuxt':
        targets.push('#__nuxt');
        break;
    }

    // Content-specific targets
    if (profile.type === 'news') {
      targets.push('.article-content', '.news-content', '.story-body');
    } else if (profile.type === 'blog') {
      targets.push('.post-content', '.blog-content', '.entry-content');
    }

    return targets;
  }

  /**
   * Handle popstate events
   */
  private handlePopState = (event: PopStateEvent): void => {
    this.recordNavigation('popstate', location.href);
    this.logger.debug('Popstate navigation detected', { url: location.href });
  };

  /**
   * Handle hash change events
   */
  private handleHashChange = (event: HashChangeEvent): void => {
    this.recordNavigation('hashchange', location.href);
    this.logger.debug('Hash change navigation detected', { url: location.href });
  };

  /**
   * Handle content mutations
   */
  private handleContentMutation(mutations: MutationRecord[], selector: string): void {
    const hasSignificantChange = mutations.some(mutation => {
      // Check for added/removed nodes
      if (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0) {
        return Array.from(mutation.addedNodes).some(node =>
          node.nodeType === Node.ELEMENT_NODE ||
          (node.nodeType === Node.TEXT_NODE && node.textContent && node.textContent.trim().length > 20)
        );
      }

      // Check for significant text changes
      if (mutation.type === 'characterData' && mutation.target.textContent) {
        return mutation.target.textContent.trim().length > 20;
      }

      return false;
    });

    if (hasSignificantChange) {
      this.recordNavigation('mutation', location.href, true);
      this.resetStabilityTimer();
      this.logger.debug('Significant content mutation detected', { selector });
    }
  }

  /**
   * Override history methods to detect programmatic navigation
   */
  private overrideHistoryMethods(): void {
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    history.pushState = (...args) => {
      originalPushState.apply(history, args);
      this.recordNavigation('pushstate', location.href);
      this.logger.debug('PushState navigation detected', { url: location.href });
    };

    history.replaceState = (...args) => {
      originalReplaceState.apply(history, args);
      this.recordNavigation('pushstate', location.href);
      this.logger.debug('ReplaceState navigation detected', { url: location.href });
    };

    // Store original methods for restoration
    (window as any).__originalPushState = originalPushState;
    (window as any).__originalReplaceState = originalReplaceState;
  }

  /**
   * Restore original history methods
   */
  private restoreHistoryMethods(): void {
    if ((window as any).__originalPushState) {
      history.pushState = (window as any).__originalPushState;
      delete (window as any).__originalPushState;
    }

    if ((window as any).__originalReplaceState) {
      history.replaceState = (window as any).__originalReplaceState;
      delete (window as any).__originalReplaceState;
    }
  }

  /**
   * Record navigation event
   */
  private recordNavigation(type: NavigationEvent['type'], url: string, contentChanged: boolean = false): void {
    const event: NavigationEvent = {
      type,
      url,
      timestamp: Date.now(),
      contentChanged
    };

    this.navigationHistory.push(event);

    // Keep only last 50 events
    if (this.navigationHistory.length > 50) {
      this.navigationHistory = this.navigationHistory.slice(-50);
    }
  }

  /**
   * Record initial page state
   */
  private recordInitialState(): void {
    this.recordNavigation('pushstate', location.href);
    this.lastContentHash = this.getContentHash();
    this.logger.debug('Initial state recorded', { url: location.href });
  }

  /**
   * Get content hash for change detection
   */
  private getContentHash(): string {
    const content = document.querySelector('main, article, .content, .post-content, .article-content');
    if (!content) return '';

    const textContent = content.textContent || '';
    // Simple hash based on content length and first/last characters
    return `${textContent.length}_${textContent.slice(0, 100)}_${textContent.slice(-100)}`;
  }

  /**
   * Reset content stability timer
   */
  private resetStabilityTimer(): void {
    this.clearStabilityTimer();

    this.contentStabilityTimer = setTimeout(() => {
      this.logger.debug('Content stability timer elapsed');
    }, this.config.contentWaitTime);
  }

  /**
   * Clear stability timer
   */
  private clearStabilityTimer(): void {
    if (this.contentStabilityTimer) {
      clearTimeout(this.contentStabilityTimer);
      this.contentStabilityTimer = null;
    }
  }

  /**
   * Get current SPA status
   */
  getStatus(): {
    isEnabled: boolean;
    navigationCount: number;
    lastNavigation: NavigationEvent | null;
    contentChanged: boolean;
    observerCount: number;
  } {
    return {
      isEnabled: this.isEnabled,
      navigationCount: this.navigationHistory.length,
      lastNavigation: this.getLastNavigation(),
      contentChanged: this.hasContentChanged(),
      observerCount: this.observers.size
    };
  }
}

// Export singleton instance
export const spaHandler = new SPAHandler();