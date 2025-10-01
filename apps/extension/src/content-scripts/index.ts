/**
 * TruthTab Content Script Entry Point
 * Main initialization and coordination for all content script functionality
 */

import { Logger } from '@/shared/logger';
import { ContentScriptManager } from './content-script-manager';
import { SPAHandler } from './spa-handler';

// Global manager instances
let contentScriptManager: ContentScriptManager | null = null;
let spaHandler: SPAHandler | null = null;
let logger: Logger;

// Initialization state
let isInitialized = false;
let initializationPromise: Promise<void> | null = null;

/**
 * Main initialization function
 */
async function initializeTruthTab(): Promise<void> {
  // Prevent multiple initializations
  if (isInitialized || initializationPromise) {
    return initializationPromise || Promise.resolve();
  }

  logger = new Logger('ContentScript');

  initializationPromise = (async () => {
    try {
      logger.info('Initializing TruthTab content script', {
        url: window.location.href,
        readyState: document.readyState,
        timestamp: new Date().toISOString()
      });

      // Wait for DOM to be ready
      await waitForDOM();

      // Initialize SPA handler first
      spaHandler = new SPAHandler({
        enableUrlMonitoring: true,
        enableMutationObserver: true,
        enableIntersectionObserver: true,
        debounceDelay: 300,
        mutationThrottle: 1000
      });

      spaHandler.initialize();

      // Set up SPA event handling
      setupSPAEventHandling();

      // Initialize main content script manager
      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableFactCheckMode: true,
        enableMutationObserver: false, // Handled by SPA handler
        debugMode: process.env['NODE_ENV'] === 'development'
      });

      await contentScriptManager.initialize();

      // Set up global error handling
      setupErrorHandling();

      // Set up cleanup on page unload
      setupCleanup();

      isInitialized = true;

      logger.info('TruthTab content script initialized successfully', {
        managers: ['ContentScriptManager', 'SPAHandler'],
        performance: getPerformanceMetrics()
      });

    } catch (error) {
      logger.error('Failed to initialize TruthTab content script', { error });

      // Clean up on failure
      await cleanup();

      throw error;
    }
  })();

  return initializationPromise;
}

/**
 * Wait for DOM to be ready
 */
function waitForDOM(): Promise<void> {
  return new Promise((resolve) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
    } else {
      resolve();
    }
  });
}

/**
 * Set up SPA event handling
 */
function setupSPAEventHandling(): void {
  if (!spaHandler || !contentScriptManager) return;

  // Handle URL changes
  spaHandler.onUrlChange((event) => {
    logger.debug('SPA navigation detected', {
      type: event.type,
      from: event.oldUrl,
      to: event.newUrl
    });

    // Refresh content analysis on navigation
    contentScriptManager?.refresh();
  });

  // Handle dynamic content changes
  spaHandler.onContentChange((event) => {
    logger.debug('Dynamic content change detected', {
      type: event.type,
      target: event.target.tagName
    });

    // Trigger content reanalysis for significant changes
    if (['content_added', 'lazy_loaded'].includes(event.type)) {
      setTimeout(() => {
        contentScriptManager?.refresh();
      }, 500); // Small delay to let content settle
    }
  });

  // Detect if we're on a SPA
  const spaDetection = spaHandler.detectSPA();
  if (spaDetection.isSPA) {
    logger.info('SPA detected', {
      confidence: spaDetection.confidence,
      indicators: spaDetection.indicators
    });
  }
}

/**
 * Set up global error handling
 */
function setupErrorHandling(): void {
  // Handle unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    logger.error('Unhandled promise rejection in content script', {
      reason: event.reason,
      stack: event.reason?.stack
    });

    // Prevent the error from being logged to console
    event.preventDefault();
  });

  // Handle general errors
  window.addEventListener('error', (event) => {
    // Only handle errors from our code
    if (event.filename?.includes('chrome-extension://') ||
        event.error?.stack?.includes('TruthTab')) {
      logger.error('Unhandled error in content script', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error
      });
    }
  });
}

/**
 * Set up cleanup on page unload
 */
function setupCleanup(): void {
  // Clean up before page unloads
  window.addEventListener('beforeunload', cleanup);

  // Clean up on page hide (for mobile)
  window.addEventListener('pagehide', cleanup);

  // Clean up when extension is disabled/updated
  chrome.runtime.onConnect.addListener((port) => {
    port.onDisconnect.addListener(() => {
      if (chrome.runtime.lastError) {
        logger.debug('Extension disconnected, cleaning up');
        cleanup();
      }
    });
  });
}

/**
 * Clean up all resources
 */
async function cleanup(): Promise<void> {
  try {
    logger.debug('Cleaning up TruthTab content script');

    if (contentScriptManager) {
      await contentScriptManager.destroy();
      contentScriptManager = null;
    }

    if (spaHandler) {
      spaHandler.destroy();
      spaHandler = null;
    }

    isInitialized = false;
    initializationPromise = null;

    logger.debug('TruthTab content script cleanup completed');

  } catch (error) {
    logger.error('Error during cleanup', { error });
  }
}

/**
 * Get performance metrics
 */
function getPerformanceMetrics(): Record<string, number> {
  const metrics: Record<string, number> = {};

  try {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;

    if (navigation) {
      metrics.domContentLoaded = navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart;
      metrics.loadComplete = navigation.loadEventEnd - navigation.loadEventStart;
      metrics.domInteractive = navigation.domInteractive - navigation.fetchStart;
    }

    // Add memory usage if available
    if ((performance as any).memory) {
      const memory = (performance as any).memory;
      metrics.usedJSHeapSize = memory.usedJSHeapSize;
      metrics.totalJSHeapSize = memory.totalJSHeapSize;
    }

  } catch (error) {
    logger.warn('Failed to collect performance metrics', { error });
  }

  return metrics;
}

/**
 * Expose global API for debugging and testing
 */
function setupGlobalAPI(): void {
  if (process.env.NODE_ENV === 'development') {
    (window as any).TruthTab = {
      contentScriptManager,
      spaHandler,
      logger,

      // Debug methods
      getState: () => contentScriptManager?.getState(),
      getConfig: () => contentScriptManager?.getConfig(),
      refresh: () => contentScriptManager?.refresh(),
      detectSPA: () => spaHandler?.detectSPA(),
      cleanup,

      // Utility methods
      getPerformanceMetrics,
      isInitialized: () => isInitialized
    };

    logger.debug('TruthTab global API exposed for debugging');
  }
}

/**
 * Handle extension updates and reloads
 */
function handleExtensionUpdates(): void {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'EXTENSION_UPDATED') {
      logger.info('Extension updated, reinitializing');

      cleanup().then(() => {
        initializeTruthTab();
      });

      sendResponse({ status: 'reinitialized' });
    }
  });
}

// Main initialization logic
(async () => {
  try {
    // Handle different document ready states
    if (document.readyState === 'loading') {
      // Wait for DOM content loaded
      document.addEventListener('DOMContentLoaded', initializeTruthTab, { once: true });
    } else {
      // DOM is already ready, initialize immediately
      await initializeTruthTab();
    }

    // Set up additional handlers
    setupGlobalAPI();
    handleExtensionUpdates();

  } catch (error) {
    // Create a minimal logger for initialization errors
    const errorLogger = new Logger('ContentScriptInit');
    errorLogger.error('Critical initialization error', { error });

    // Attempt to notify background script of the error
    chrome.runtime.sendMessage({
      type: 'CONTENT_SCRIPT_ERROR',
      error: {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        url: window.location.href,
        timestamp: Date.now()
      }
    }).catch(() => {
      // Silently fail if we can't communicate with background
    });
  }
})();

// Handle hot reloading in development
if (process.env.NODE_ENV === 'development') {
  if (module.hot) {
    module.hot.accept(() => {
      logger.info('Hot reload detected, reinitializing content script');
      cleanup().then(initializeTruthTab);
    });
  }
}