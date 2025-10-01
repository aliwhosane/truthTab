/**
 * Main content script manager for TruthTab
 * Coordinates all content script functionality and Chrome extension integration
 */

import { Logger } from '@/shared/logger';
import { MessageType } from '@/shared/types';
import { TextSelectionManager } from './text-selection';
import { ContextMenuManager } from './context-menu';
import { ContentDetector } from './content-detector';
import { FactCheckModeManager } from './fact-check-mode-manager';
import { DOMUtils } from './dom-utils';

export interface ContentScriptConfig {
  enableTextSelection: boolean;
  enableContextMenu: boolean;
  enableContentDetection: boolean;
  enableFactCheckMode: boolean;
  enableMutationObserver: boolean;
  debugMode: boolean;
}

export interface ContentScriptState {
  isInitialized: boolean;
  isActive: boolean;
  hasValidContent: boolean;
  hasValidSelection: boolean;
  lastError: string | null;
}

export class ContentScriptManager {
  private logger: Logger;
  private config: ContentScriptConfig;
  private state: ContentScriptState;

  // Component managers
  private textSelectionManager: TextSelectionManager;
  private contextMenuManager: ContextMenuManager;
  private contentDetector: ContentDetector;
  private factCheckModeManager: FactCheckModeManager;

  // Event management
  private eventListeners: (() => void)[] = [];
  private isDestroyed: boolean = false;

  // Performance tracking
  private initStartTime: number = 0;
  private performanceMetrics: Map<string, number> = new Map();

  constructor(config?: Partial<ContentScriptConfig>) {
    this.logger = new Logger('ContentScriptManager');

    this.config = {
      enableTextSelection: true,
      enableContextMenu: true,
      enableContentDetection: true,
      enableMutationObserver: true,
      debugMode: false,
      ...config
    };

    this.state = {
      isInitialized: false,
      isActive: false,
      hasValidContent: false,
      hasValidSelection: false,
      lastError: null
    };

    // Initialize component managers
    this.textSelectionManager = new TextSelectionManager();
    this.contextMenuManager = new ContextMenuManager(this.textSelectionManager);
    this.contentDetector = new ContentDetector();
    this.factCheckModeManager = new FactCheckModeManager();
  }

  /**
   * Initialize the content script manager
   */
  public async initialize(): Promise<void> {
    if (this.state.isInitialized) {
      this.logger.warn('ContentScriptManager already initialized');
      return;
    }

    this.initStartTime = performance.now();

    try {
      this.logger.info('Initializing ContentScriptManager', {
        url: window.location.href,
        domain: window.location.hostname,
        config: this.config
      });

      // Check if we should initialize on this page
      if (!this.shouldInitialize()) {
        this.logger.debug('Skipping initialization on this page');
        return;
      }

      // Set up Chrome extension messaging
      await this.setupExtensionMessaging();

      // Initialize content detection first
      if (this.config.enableContentDetection) {
        await this.initializeContentDetection();
      }

      // Initialize text selection if content is suitable
      if (this.config.enableTextSelection && this.state.hasValidContent) {
        await this.initializeTextSelection();
      }

      // Initialize context menu
      if (this.config.enableContextMenu) {
        await this.initializeContextMenu();
      }

      // Initialize fact-check mode
      if (this.config.enableFactCheckMode) {
        await this.initializeFactCheckMode();
      }

      // Set up event coordination
      this.setupEventCoordination();

      // Mark as initialized
      this.state.isInitialized = true;
      this.state.isActive = true;

      const initTime = performance.now() - this.initStartTime;
      this.performanceMetrics.set('initialization', initTime);

      this.logger.info('ContentScriptManager initialized successfully', {
        initTime: `${initTime.toFixed(2)}ms`,
        hasValidContent: this.state.hasValidContent,
        components: this.getActiveComponents()
      });

      // Notify background script
      this.notifyBackgroundScript('CONTENT_SCRIPT_READY', {
        state: this.state,
        performance: Object.fromEntries(this.performanceMetrics)
      });

    } catch (error) {
      this.state.lastError = error instanceof Error ? error.message : String(error);
      this.logger.error('Failed to initialize ContentScriptManager', { error });
      throw error;
    }
  }

  /**
   * Destroy the content script manager
   */
  public async destroy(): Promise<void> {
    if (this.isDestroyed) return;

    try {
      this.logger.info('Destroying ContentScriptManager');

      // Destroy components in reverse order
      if (this.factCheckModeManager) {
        this.factCheckModeManager.destroy();
      }

      if (this.contextMenuManager) {
        await this.contextMenuManager.destroy();
      }

      if (this.textSelectionManager) {
        this.textSelectionManager.destroy();
      }

      if (this.contentDetector) {
        this.contentDetector.destroy();
      }

      // Clean up event listeners
      this.cleanup();

      // Update state
      this.state.isInitialized = false;
      this.state.isActive = false;
      this.isDestroyed = true;

      this.logger.info('ContentScriptManager destroyed');

    } catch (error) {
      this.logger.error('Failed to destroy ContentScriptManager', { error });
    }
  }

  /**
   * Get current state
   */
  public getState(): ContentScriptState {
    return { ...this.state };
  }

  /**
   * Get configuration
   */
  public getConfig(): ContentScriptConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  public async updateConfig(newConfig: Partial<ContentScriptConfig>): Promise<void> {
    try {
      const oldConfig = { ...this.config };
      this.config = { ...this.config, ...newConfig };

      this.logger.debug('Configuration updated', { oldConfig, newConfig: this.config });

      // Reinitialize components if needed
      if (this.state.isInitialized) {
        await this.handleConfigChange(oldConfig);
      }

    } catch (error) {
      this.logger.error('Failed to update configuration', { error });
      throw error;
    }
  }

  /**
   * Force refresh of all components
   */
  public async refresh(): Promise<void> {
    try {
      this.logger.debug('Refreshing ContentScriptManager');

      // Refresh content detection
      if (this.contentDetector) {
        await this.contentDetector.reanalyze();
      }

      // Refresh text selection
      if (this.textSelectionManager) {
        this.textSelectionManager.refreshSelection();
      }

      this.logger.debug('ContentScriptManager refreshed');

    } catch (error) {
      this.logger.error('Failed to refresh ContentScriptManager', { error });
    }
  }

  // Private methods

  private shouldInitialize(): boolean {
    try {
      // Skip on extension pages
      if (window.location.protocol === 'chrome-extension:' ||
          window.location.protocol === 'moz-extension:') {
        return false;
      }

      // Skip on data URLs
      if (window.location.protocol === 'data:') {
        return false;
      }

      // Skip if no document body
      if (!document.body) {
        return false;
      }

      // Skip on very restricted sites
      const restrictedDomains = [
        'chrome.google.com',
        'chrome://newtab',
        'about:blank'
      ];

      if (restrictedDomains.some(domain => window.location.href.includes(domain))) {
        return false;
      }

      return true;

    } catch (error) {
      this.logger.warn('Error checking initialization conditions', { error });
      return false;
    }
  }

  private async setupExtensionMessaging(): Promise<void> {
    try {
      // Listen for messages from background script
      this.eventListeners.push(
        this.addMessageListener(this.handleBackgroundMessage.bind(this))
      );

      // Test connection to background script
      await this.testBackgroundConnection();

      this.logger.debug('Extension messaging set up');

    } catch (error) {
      this.logger.error('Failed to set up extension messaging', { error });
      throw error;
    }
  }

  private async testBackgroundConnection(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Background connection timeout'));
      }, 5000);

      chrome.runtime.sendMessage({ type: MessageType.PING }, (response) => {
        clearTimeout(timeout);

        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else if (response?.status === 'ready') {
          resolve();
        } else {
          reject(new Error('Invalid background response'));
        }
      });
    });
  }

  private async initializeContentDetection(): Promise<void> {
    try {
      const startTime = performance.now();

      this.contentDetector.initialize();

      // Check initial content validity
      const validation = this.contentDetector.getCurrentValidation();
      this.state.hasValidContent = validation?.isValid ?? false;

      const detectionTime = performance.now() - startTime;
      this.performanceMetrics.set('contentDetection', detectionTime);

      this.logger.debug('Content detection initialized', {
        hasValidContent: this.state.hasValidContent,
        detectionTime: `${detectionTime.toFixed(2)}ms`
      });

    } catch (error) {
      this.logger.error('Failed to initialize content detection', { error });
      throw error;
    }
  }

  private async initializeTextSelection(): Promise<void> {
    try {
      const startTime = performance.now();

      this.textSelectionManager.initialize();

      const selectionTime = performance.now() - startTime;
      this.performanceMetrics.set('textSelection', selectionTime);

      this.logger.debug('Text selection initialized', {
        selectionTime: `${selectionTime.toFixed(2)}ms`
      });

    } catch (error) {
      this.logger.error('Failed to initialize text selection', { error });
      throw error;
    }
  }

  private async initializeContextMenu(): Promise<void> {
    try {
      const startTime = performance.now();

      await this.contextMenuManager.initialize();

      const menuTime = performance.now() - startTime;
      this.performanceMetrics.set('contextMenu', menuTime);

      this.logger.debug('Context menu initialized', {
        menuTime: `${menuTime.toFixed(2)}ms`
      });

    } catch (error) {
      this.logger.error('Failed to initialize context menu', { error });
      throw error;
    }
  }

  private async initializeFactCheckMode(): Promise<void> {
    try {
      const startTime = performance.now();

      this.factCheckModeManager.initialize();

      const modeTime = performance.now() - startTime;
      this.performanceMetrics.set('factCheckMode', modeTime);

      this.logger.debug('Fact-check mode initialized', {
        modeTime: `${modeTime.toFixed(2)}ms`
      });

    } catch (error) {
      this.logger.error('Failed to initialize fact-check mode', { error });
      throw error;
    }
  }

  private setupEventCoordination(): void {
    // Listen for text selection events
    this.eventListeners.push(
      this.addCustomEventListener('truthtab:selection-made', (event) => {
        this.state.hasValidSelection = true;
        this.handleSelectionMade(event.detail);
      })
    );

    this.eventListeners.push(
      this.addCustomEventListener('truthtab:selection-cleared', () => {
        this.state.hasValidSelection = false;
        this.handleSelectionCleared();
      })
    );

    // Listen for content change events
    this.eventListeners.push(
      this.addCustomEventListener('truthtab:content-change', (event) => {
        this.handleContentChange(event.detail);
      })
    );

    // Listen for context menu events
    this.eventListeners.push(
      this.addCustomEventListener('truthtab:context-menu', (event) => {
        this.handleContextMenuEvent(event.detail);
      })
    );

    this.logger.debug('Event coordination set up');
  }

  private handleBackgroundMessage(message: any, sender: chrome.runtime.MessageSender): void {
    try {
      this.logger.debug('Received background message', { type: message.type });

      switch (message.type) {
        case MessageType.PING:
          this.sendResponse(sender, { status: 'ready' });
          break;

        case MessageType.GET_CONTENT_STATE:
          this.sendResponse(sender, {
            state: this.state,
            validation: this.contentDetector?.getCurrentValidation(),
            selection: this.textSelectionManager?.getCurrentSelection()
          });
          break;

        case MessageType.REFRESH_CONTENT:
          this.refresh();
          break;

        case MessageType.UPDATE_CONFIG:
          this.updateConfig(message.payload.config);
          break;

        case MessageType.FACT_CHECK_SELECTION_SHORTCUT:
          this.handleFactCheckSelectionShortcut(message.payload);
          break;

        case MessageType.TOGGLE_FACT_CHECK_MODE:
          this.handleToggleFactCheckMode(message.payload);
          break;

        default:
          this.logger.debug('Unhandled background message', { type: message.type });
      }

    } catch (error) {
      this.logger.error('Failed to handle background message', { error });
    }
  }

  private handleSelectionMade(detail: any): void {
    this.logger.debug('Selection made', {
      textLength: detail.context?.selectedText?.length,
      confidence: detail.validation?.confidence
    });

    // Notify background script
    this.notifyBackgroundScript('SELECTION_MADE', detail);
  }

  private handleSelectionCleared(): void {
    this.logger.debug('Selection cleared');

    // Notify background script
    this.notifyBackgroundScript('SELECTION_CLEARED');
  }

  private handleContentChange(detail: any): void {
    this.logger.debug('Content changed', { type: detail.type });

    // Update state
    if (detail.validation) {
      this.state.hasValidContent = detail.validation.isValid;
    }

    // Notify background script
    this.notifyBackgroundScript('CONTENT_CHANGED', detail);
  }

  private handleContextMenuEvent(detail: any): void {
    this.logger.debug('Context menu event', { type: detail.type });

    // Notify background script
    this.notifyBackgroundScript('CONTEXT_MENU_EVENT', detail);
  }

  private handleFactCheckSelectionShortcut(payload: any): void {
    this.logger.debug('Fact-check selection shortcut triggered', { source: payload?.source });

    try {
      // Get current text selection
      const selection = window.getSelection();
      const selectedText = selection?.toString().trim();

      if (!selectedText || selectedText.length < 10) {
        this.logger.warn('No valid text selected for keyboard shortcut');
        this.showSelectionError('Please select text first (minimum 10 characters)');
        return;
      }

      // Use the existing text selection manager to validate and process
      if (this.textSelectionManager && this.state.hasValidSelection) {
        // Trigger fact-check for current selection
        chrome.runtime.sendMessage({
          type: MessageType.FACT_CHECK_TEXT,
          payload: {
            text: selectedText,
            context: {
              sourceUrl: window.location.href,
              title: document.title,
              domain: window.location.hostname
            },
            source: 'keyboard-shortcut',
            requestId: payload?.requestId || this.generateRequestId()
          }
        });

        this.logger.info('Fact-check triggered via keyboard shortcut', {
          textLength: selectedText.length,
          requestId: payload?.requestId
        });
      } else {
        this.logger.warn('Text selection not valid for fact-checking');
        this.showSelectionError('Selected text is not suitable for fact-checking');
      }

    } catch (error) {
      this.logger.error('Failed to handle fact-check selection shortcut', { error });
    }
  }

  private handleToggleFactCheckMode(payload: any): void {
    this.logger.debug('Toggle fact-check mode', { source: payload?.source });

    try {
      if (!this.factCheckModeManager) {
        this.logger.warn('Fact-check mode manager not available');
        return;
      }

      const wasActive = this.factCheckModeManager.isActive();
      const isNowActive = this.factCheckModeManager.toggleMode(payload?.source || 'unknown');

      this.logger.info('Fact-check mode toggled', {
        wasActive,
        isNowActive,
        source: payload?.source
      });

      // Show feedback to user
      if (isNowActive) {
        this.showModeActivatedFeedback();
      } else {
        this.showModeDeactivatedFeedback();
      }

    } catch (error) {
      this.logger.error('Failed to toggle fact-check mode', { error });
    }
  }

  private async handleConfigChange(oldConfig: ContentScriptConfig): Promise<void> {
    // Handle component enable/disable changes
    if (!oldConfig.enableTextSelection && this.config.enableTextSelection) {
      if (this.state.hasValidContent) {
        await this.initializeTextSelection();
      }
    } else if (oldConfig.enableTextSelection && !this.config.enableTextSelection) {
      this.textSelectionManager.destroy();
    }

    if (!oldConfig.enableContextMenu && this.config.enableContextMenu) {
      await this.initializeContextMenu();
    } else if (oldConfig.enableContextMenu && !this.config.enableContextMenu) {
      await this.contextMenuManager.destroy();
    }

    if (!oldConfig.enableContentDetection && this.config.enableContentDetection) {
      await this.initializeContentDetection();
    } else if (oldConfig.enableContentDetection && !this.config.enableContentDetection) {
      this.contentDetector.destroy();
    }

    if (!oldConfig.enableFactCheckMode && this.config.enableFactCheckMode) {
      await this.initializeFactCheckMode();
    } else if (oldConfig.enableFactCheckMode && !this.config.enableFactCheckMode) {
      this.factCheckModeManager.destroy();
    }
  }

  private getActiveComponents(): string[] {
    const components: string[] = [];

    if (this.config.enableContentDetection && this.contentDetector) {
      components.push('contentDetector');
    }

    if (this.config.enableTextSelection && this.textSelectionManager) {
      components.push('textSelection');
    }

    if (this.config.enableContextMenu && this.contextMenuManager) {
      components.push('contextMenu');
    }

    return components;
  }

  private notifyBackgroundScript(eventType: string, payload?: any): void {
    try {
      chrome.runtime.sendMessage({
        type: 'CONTENT_SCRIPT_EVENT',
        eventType,
        payload: payload || {},
        timestamp: Date.now(),
        url: window.location.href
      }).catch(error => {
        this.logger.warn('Failed to notify background script', { eventType, error });
      });
    } catch (error) {
      this.logger.warn('Failed to send background notification', { eventType, error });
    }
  }

  private sendResponse(sender: chrome.runtime.MessageSender, response: any): void {
    try {
      chrome.runtime.sendMessage(response);
    } catch (error) {
      this.logger.warn('Failed to send response', { error });
    }
  }

  private addMessageListener(handler: (message: any, sender: chrome.runtime.MessageSender) => void): () => void {
    const listener = (message: any, sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) => {
      handler(message, sender);
      return true; // Keep message channel open
    };

    chrome.runtime.onMessage.addListener(listener);

    return () => {
      chrome.runtime.onMessage.removeListener(listener);
    };
  }

  private addCustomEventListener(eventType: string, handler: (event: CustomEvent) => void): () => void {
    const listener = (event: Event) => handler(event as CustomEvent);
    document.addEventListener(eventType, listener);

    return () => {
      document.removeEventListener(eventType, listener);
    };
  }

  private showSelectionError(message: string): void {
    try {
      // Create temporary error display
      const errorElement = document.createElement('div');
      errorElement.className = 'truthtab-selection-error';
      errorElement.textContent = message;
      errorElement.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #ea4335;
        color: white;
        padding: 12px 16px;
        border-radius: 6px;
        font-size: 14px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        z-index: 10002;
        box-shadow: 0 4px 16px rgba(0,0,0,0.15);
        opacity: 0;
        transform: translateY(-10px);
        transition: all 0.3s ease;
      `;

      document.body.appendChild(errorElement);

      // Animate in
      setTimeout(() => {
        errorElement.style.opacity = '1';
        errorElement.style.transform = 'translateY(0)';
      }, 10);

      // Auto-remove after 3 seconds
      setTimeout(() => {
        errorElement.style.opacity = '0';
        errorElement.style.transform = 'translateY(-10px)';
        setTimeout(() => errorElement.remove(), 300);
      }, 3000);

    } catch (error) {
      this.logger.warn('Failed to show selection error', { error });
    }
  }

  private showModeActivatedFeedback(): void {
    this.showModeFeedback('Fact-check mode activated - click on text to verify', '#1a73e8');
  }

  private showModeDeactivatedFeedback(): void {
    this.showModeFeedback('Fact-check mode deactivated', '#5f6368');
  }

  private showModeFeedback(message: string, color: string): void {
    try {
      // Create temporary feedback display
      const feedbackElement = document.createElement('div');
      feedbackElement.className = 'truthtab-mode-feedback';
      feedbackElement.textContent = message;
      feedbackElement.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%) translateY(-10px);
        background: ${color};
        color: white;
        padding: 12px 20px;
        border-radius: 6px;
        font-size: 14px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        z-index: 10002;
        box-shadow: 0 4px 16px rgba(0,0,0,0.15);
        opacity: 0;
        transition: all 0.3s ease;
        max-width: 400px;
        text-align: center;
      `;

      document.body.appendChild(feedbackElement);

      // Animate in
      setTimeout(() => {
        feedbackElement.style.opacity = '1';
        feedbackElement.style.transform = 'translateX(-50%) translateY(0)';
      }, 10);

      // Auto-remove after 2 seconds
      setTimeout(() => {
        feedbackElement.style.opacity = '0';
        feedbackElement.style.transform = 'translateX(-50%) translateY(-10px)';
        setTimeout(() => feedbackElement.remove(), 300);
      }, 2000);

    } catch (error) {
      this.logger.warn('Failed to show mode feedback', { error });
    }
  }

  private generateRequestId(): string {
    return `csm_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private cleanup(): void {
    // Remove all event listeners
    this.eventListeners.forEach(cleanup => cleanup());
    this.eventListeners = [];
  }
}