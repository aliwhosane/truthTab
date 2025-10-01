import { Logger } from '@/shared/logger';
import { MessageType } from '@/shared/types';

class BackgroundScript {
  private logger: Logger;

  constructor() {
    this.logger = new Logger('BackgroundScript');
    this.init();
  }

  private init(): void {
    this.logger.info('Initializing background script');

    this.setupMessageListener();
    this.setupExtensionLifecycle();

    this.logger.info('Background script initialized successfully');
  }

  private setupMessageListener(): void {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      this.logger.debug('Received message:', message);

      switch (message.type) {
        case MessageType.ANALYZE_CONTENT:
          this.handleAnalyzeContent(message);
          break;

        case MessageType.FACT_CHECK_REQUEST:
          this.handleFactCheckRequest(message);
          break;

        case MessageType.GET_EXTENSION_STATUS:
          sendResponse({ status: 'active', timestamp: Date.now() });
          break;

        default:
          this.logger.warn('Unknown message type:', message.type);
      }

      return true; // Keep message channel open for async response
    });
  }

  private setupExtensionLifecycle(): void {
    // Handle extension startup
    chrome.runtime.onStartup.addListener(() => {
      this.logger.info('Extension started');
      this.setupContextMenus();
    });

    // Handle extension installation
    chrome.runtime.onInstalled.addListener((details) => {
      this.logger.info('Extension installed:', details);

      if (details.reason === 'install') {
        this.handleFirstInstall();
      } else if (details.reason === 'update') {
        this.handleUpdate(details.previousVersion);
      }

      // Set up context menus on install/update
      this.setupContextMenus();
    });

    // Handle keyboard shortcuts
    chrome.commands.onCommand.addListener((command) => {
      this.handleKeyboardCommand(command);
    });

    // Handle context menu clicks
    chrome.contextMenus.onClicked.addListener((info, tab) => {
      this.handleContextMenuClick(info, tab);
    });

    // Handle extension icon clicks
    chrome.action.onClicked.addListener((tab) => {
      this.handleExtensionIconClick(tab);
    });

    // Handle tab updates to inject content script if needed
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.url) {
        this.handleTabComplete(tabId, tab);
      }
    });
  }

  private handleFirstInstall(): void {
    this.logger.info('First time installation - setting up defaults');

    // Set default storage values
    chrome.storage.local.set({
      extensionEnabled: true,
      autoAnalysis: false,
      confidenceThreshold: 0.7,
      installedTimestamp: Date.now()
    });
  }

  private handleUpdate(previousVersion?: string): void {
    this.logger.info(`Extension updated from version ${previousVersion}`);
    // Handle any migration logic here in future versions
  }

  private async handleTabComplete(tabId: number, tab: chrome.tabs.Tab): Promise<void> {
    if (!tab.url || !this.isAnalyzableUrl(tab.url)) {
      return;
    }

    try {
      // Check if content script is already injected
      await chrome.tabs.sendMessage(tabId, { type: MessageType.PING });
    } catch (error) {
      // Content script not ready, but this is handled by manifest injection
      this.logger.debug('Content script not ready for tab:', tabId);
    }
  }

  private isAnalyzableUrl(url: string): boolean {
    // Only analyze HTTP/HTTPS pages, exclude extension pages and special URLs
    return url.startsWith('http://') || url.startsWith('https://');
  }

  private async handleAnalyzeContent(message: any): Promise<void> {
    try {
      this.logger.info(`Starting content analysis for ${message.content.length} blocks`);

      // For now, we'll just log the content analysis
      // In future stories, this will connect to the fact-checking API
      const analysisResult = {
        url: message.url,
        timestamp: message.timestamp,
        contentBlocks: message.content.length,
        status: 'analyzed'
      };

      this.logger.info('Content analysis completed:', analysisResult);

      // Store analysis result for future retrieval
      const storageKey = `analysis_${Date.now()}`;
      await chrome.storage.local.set({
        [storageKey]: analysisResult
      });

      // Notify content script of completion
      const tabs = await chrome.tabs.query({ url: message.url });
      if (tabs.length > 0 && tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, {
          type: MessageType.ANALYSIS_COMPLETE,
          result: analysisResult
        });
      }

    } catch (error) {
      this.logger.error('Failed to analyze content:', error);
    }
  }

  private async handleFactCheckRequest(message: any): Promise<void> {
    try {
      this.logger.info('Starting fact-check request for text:', message.text.substring(0, 100) + '...');

      // For now, we'll create a mock fact-check result
      // In future stories, this will connect to external fact-checking APIs
      const factCheckResult = {
        text: message.text,
        url: message.url,
        timestamp: message.timestamp,
        confidence: 0.85,
        verdict: 'needs_verification',
        sources: [],
        status: 'completed'
      };

      this.logger.info('Fact-check completed:', factCheckResult);

      // Store fact-check result
      const storageKey = `factcheck_${Date.now()}`;
      await chrome.storage.local.set({
        [storageKey]: factCheckResult
      });

      // Notify content script of completion
      const tabs = await chrome.tabs.query({ url: message.url });
      if (tabs.length > 0 && tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, {
          type: MessageType.FACT_CHECK_COMPLETE,
          result: factCheckResult
        });
      }

    } catch (error) {
      this.logger.error('Failed to process fact-check request:', error);
    }
  }

  private async handleToggleFloatingCard(): Promise<void> {
    try {
      // Get the current active tab
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const currentTab = tabs[0];

      if (!currentTab?.id || !this.isAnalyzableUrl(currentTab.url || '')) {
        this.logger.warn('Cannot toggle floating card on this tab');
        return;
      }

      // Send toggle message to content script
      await chrome.tabs.sendMessage(currentTab.id, {
        type: MessageType.TOGGLE_FLOATING_CARD,
        source: 'keyboard'
      });

      this.logger.info('Floating card toggle triggered via keyboard shortcut');

    } catch (error) {
      this.logger.error('Failed to toggle floating card:', error);
    }
  }

  private setupContextMenus(): void {
    try {
      // Remove all existing context menus first
      chrome.contextMenus.removeAll(() => {
        // Create fact-check context menu item
        chrome.contextMenus.create({
          id: 'fact-check-selection',
          title: 'Fact-check this text',
          contexts: ['selection'],
          documentUrlPatterns: ['http://*/*', 'https://*/*']
        });

        // Create page analysis context menu item
        chrome.contextMenus.create({
          id: 'fact-check-page',
          title: 'Analyze this page',
          contexts: ['page'],
          documentUrlPatterns: ['http://*/*', 'https://*/*']
        });

        // Create TruthTab toggle context menu item
        chrome.contextMenus.create({
          id: 'toggle-truthtab',
          title: 'Toggle TruthTab',
          contexts: ['page'],
          documentUrlPatterns: ['http://*/*', 'https://*/*']
        });

        this.logger.info('Context menus set up successfully');
      });

    } catch (error) {
      this.logger.error('Failed to set up context menus:', error);
    }
  }

  private async handleContextMenuClick(
    info: chrome.contextMenus.OnClickData,
    tab?: chrome.tabs.Tab
  ): Promise<void> {
    try {
      if (!tab?.id || !this.isAnalyzableUrl(tab.url || '')) {
        this.logger.warn('Cannot process context menu click on this tab');
        return;
      }

      this.logger.debug('Context menu clicked:', {
        itemId: info.menuItemId,
        selectionText: info.selectionText?.substring(0, 50) + '...',
        pageUrl: tab.url
      });

      switch (info.menuItemId) {
        case 'fact-check-selection':
          await this.handleFactCheckSelection(info, tab);
          break;

        case 'fact-check-page':
          await this.handleFactCheckPage(tab);
          break;

        case 'toggle-truthtab':
          await this.handleToggleFloatingCard();
          break;

        default:
          this.logger.warn('Unknown context menu item clicked:', info.menuItemId);
      }

    } catch (error) {
      this.logger.error('Failed to handle context menu click:', error);
    }
  }

  private async handleFactCheckSelection(
    info: chrome.contextMenus.OnClickData,
    tab: chrome.tabs.Tab
  ): Promise<void> {
    const selectedText = info.selectionText?.trim();

    if (!selectedText || selectedText.length < 10) {
      this.logger.warn('Selected text too short for fact-checking', {
        length: selectedText?.length || 0
      });
      return;
    }

    try {
      // Send fact-check message to content script
      await chrome.tabs.sendMessage(tab.id!, {
        type: MessageType.FACT_CHECK_TEXT,
        payload: {
          text: selectedText,
          context: {
            sourceUrl: tab.url,
            title: tab.title,
            domain: new URL(tab.url || '').hostname
          },
          source: 'context-menu',
          requestId: this.generateRequestId()
        }
      });

      this.logger.info('Fact-check request sent for selection', {
        textLength: selectedText.length,
        domain: new URL(tab.url || '').hostname
      });

    } catch (error) {
      this.logger.error('Failed to handle fact-check selection:', error);
    }
  }

  private async handleFactCheckPage(tab: chrome.tabs.Tab): Promise<void> {
    try {
      // Send page analysis message to content script
      await chrome.tabs.sendMessage(tab.id!, {
        type: MessageType.START_ANALYSIS,
        payload: {
          url: tab.url,
          title: tab.title,
          source: 'context-menu',
          requestId: this.generateRequestId()
        }
      });

      this.logger.info('Page analysis request sent', {
        url: tab.url,
        title: tab.title
      });

    } catch (error) {
      this.logger.error('Failed to handle page fact-check:', error);
    }
  }

  private async handleKeyboardCommand(command: string): Promise<void> {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const currentTab = tabs[0];

      if (!currentTab?.id || !this.isAnalyzableUrl(currentTab.url || '')) {
        this.logger.warn('Cannot process keyboard command on this tab');
        return;
      }

      this.logger.debug('Keyboard command received:', command);

      switch (command) {
        case 'fact-check-selection':
          await this.handleFactCheckSelectionShortcut(currentTab);
          break;

        case 'toggle-fact-check-mode':
          await this.handleToggleFactCheckMode(currentTab);
          break;

        case 'toggle-floating-card':
          await this.handleToggleFloatingCard();
          break;

        default:
          this.logger.warn('Unknown keyboard command:', command);
      }

    } catch (error) {
      this.logger.error('Failed to handle keyboard command:', error);
    }
  }

  private async handleFactCheckSelectionShortcut(tab: chrome.tabs.Tab): Promise<void> {
    try {
      // Send message to content script to fact-check selected text
      await chrome.tabs.sendMessage(tab.id!, {
        type: MessageType.FACT_CHECK_SELECTION_SHORTCUT,
        payload: {
          source: 'keyboard-shortcut',
          timestamp: Date.now(),
          requestId: this.generateRequestId()
        }
      });

      this.logger.info('Fact-check selection shortcut triggered', {
        tabId: tab.id,
        url: tab.url
      });

    } catch (error) {
      this.logger.error('Failed to handle fact-check selection shortcut:', error);
    }
  }

  private async handleToggleFactCheckMode(tab: chrome.tabs.Tab): Promise<void> {
    try {
      // Send message to content script to toggle fact-checking mode
      await chrome.tabs.sendMessage(tab.id!, {
        type: MessageType.TOGGLE_FACT_CHECK_MODE,
        payload: {
          source: 'keyboard-shortcut',
          timestamp: Date.now(),
          requestId: this.generateRequestId()
        }
      });

      this.logger.info('Fact-check mode toggle triggered', {
        tabId: tab.id,
        url: tab.url
      });

    } catch (error) {
      this.logger.error('Failed to handle fact-check mode toggle:', error);
    }
  }

  private async handleExtensionIconClick(tab: chrome.tabs.Tab): Promise<void> {
    try {
      if (!tab.id || !this.isAnalyzableUrl(tab.url || '')) {
        this.logger.warn('Cannot process extension icon click on this tab');
        return;
      }

      this.logger.debug('Extension icon clicked', {
        tabId: tab.id,
        url: tab.url
      });

      // Send message to content script to toggle fact-checking mode
      await chrome.tabs.sendMessage(tab.id, {
        type: MessageType.TOGGLE_FACT_CHECK_MODE,
        payload: {
          source: 'extension-icon',
          timestamp: Date.now(),
          requestId: this.generateRequestId()
        }
      });

      this.logger.info('Extension icon click processed - toggling fact-check mode');

    } catch (error) {
      this.logger.error('Failed to handle extension icon click:', error);
    }
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

// Initialize background script
new BackgroundScript();