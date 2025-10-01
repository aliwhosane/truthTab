/**
 * Context menu integration for TruthTab content scripts
 * Handles right-click menu items and user interactions
 */

import { Logger } from '@/shared/logger';
import { MessageType } from '@/shared/types';
import { TextSelectionManager, SelectionContext } from './text-selection';

export interface ContextMenuConfig {
  enabled: boolean;
  showOnSelection: boolean;
  showOnPage: boolean;
  customItems?: ContextMenuItem[];
}

export interface ContextMenuItem {
  id: string;
  title: string;
  contexts: chrome.contextMenus.ContextType[];
  enabled?: boolean;
  visible?: boolean;
}

export interface ContextMenuEvent {
  type: 'menu_clicked' | 'menu_shown' | 'menu_hidden';
  itemId?: string;
  selection?: SelectionContext;
  pageUrl?: string;
}

export class ContextMenuManager {
  private logger: Logger;
  private textSelectionManager: TextSelectionManager;
  private isInitialized: boolean = false;
  private config: ContextMenuConfig;
  private eventListeners: (() => void)[] = [];

  // Default menu items
  private readonly DEFAULT_MENU_ITEMS: ContextMenuItem[] = [
    {
      id: 'fact-check-selection',
      title: 'Fact-check this text',
      contexts: ['selection'],
      enabled: true,
      visible: true
    },
    {
      id: 'fact-check-page',
      title: 'Analyze this page',
      contexts: ['page'],
      enabled: true,
      visible: true
    },
    {
      id: 'toggle-truthtab',
      title: 'Toggle TruthTab',
      contexts: ['page'],
      enabled: true,
      visible: true
    }
  ];

  constructor(textSelectionManager: TextSelectionManager, config?: Partial<ContextMenuConfig>) {
    this.logger = new Logger('ContextMenuManager');
    this.textSelectionManager = textSelectionManager;

    this.config = {
      enabled: true,
      showOnSelection: true,
      showOnPage: true,
      ...config
    };
  }

  /**
   * Initialize context menu integration
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      this.logger.warn('ContextMenuManager already initialized');
      return;
    }

    try {
      await this.setupContextMenus();
      this.setupEventListeners();
      this.isInitialized = true;
      this.logger.info('ContextMenuManager initialized');
    } catch (error) {
      this.logger.error('Failed to initialize ContextMenuManager', { error });
      throw error;
    }
  }

  /**
   * Destroy context menu integration
   */
  public async destroy(): Promise<void> {
    if (!this.isInitialized) return;

    try {
      await this.cleanupContextMenus();
      this.cleanup();
      this.isInitialized = false;
      this.logger.info('ContextMenuManager destroyed');
    } catch (error) {
      this.logger.error('Failed to destroy ContextMenuManager', { error });
    }
  }

  /**
   * Update context menu configuration
   */
  public async updateConfig(newConfig: Partial<ContextMenuConfig>): Promise<void> {
    try {
      this.config = { ...this.config, ...newConfig };

      if (this.isInitialized) {
        await this.setupContextMenus();
      }

      this.logger.debug('Context menu config updated', { config: this.config });
    } catch (error) {
      this.logger.error('Failed to update context menu config', { error });
    }
  }

  /**
   * Enable or disable context menu items
   */
  public async setMenuItemEnabled(itemId: string, enabled: boolean): Promise<void> {
    try {
      await this.sendMessageToBackground({
        type: MessageType.UPDATE_CONTEXT_MENU,
        payload: {
          itemId,
          enabled
        }
      });

      this.logger.debug('Menu item enabled state updated', { itemId, enabled });
    } catch (error) {
      this.logger.error('Failed to update menu item state', { itemId, enabled, error });
    }
  }

  /**
   * Show or hide context menu items
   */
  public async setMenuItemVisible(itemId: string, visible: boolean): Promise<void> {
    try {
      await this.sendMessageToBackground({
        type: MessageType.UPDATE_CONTEXT_MENU,
        payload: {
          itemId,
          visible
        }
      });

      this.logger.debug('Menu item visibility updated', { itemId, visible });
    } catch (error) {
      this.logger.error('Failed to update menu item visibility', { itemId, visible, error });
    }
  }

  // Private methods

  private async setupContextMenus(): Promise<void> {
    if (!this.config.enabled) {
      await this.cleanupContextMenus();
      return;
    }

    try {
      const menuItems = this.getMenuItems();

      await this.sendMessageToBackground({
        type: MessageType.SETUP_CONTEXT_MENU,
        payload: {
          items: menuItems,
          config: this.config
        }
      });

      this.logger.debug('Context menus set up', { itemCount: menuItems.length });
    } catch (error) {
      this.logger.error('Failed to set up context menus', { error });
      throw error;
    }
  }

  private async cleanupContextMenus(): Promise<void> {
    try {
      await this.sendMessageToBackground({
        type: MessageType.CLEANUP_CONTEXT_MENU
      });

      this.logger.debug('Context menus cleaned up');
    } catch (error) {
      this.logger.warn('Failed to cleanup context menus', { error });
    }
  }

  private getMenuItems(): ContextMenuItem[] {
    const items = [...this.DEFAULT_MENU_ITEMS];

    if (this.config.customItems) {
      items.push(...this.config.customItems);
    }

    // Filter based on configuration
    return items.filter(item => {
      if (!item.visible) return false;

      if (item.contexts.includes('selection') && !this.config.showOnSelection) {
        return false;
      }

      if (item.contexts.includes('page') && !this.config.showOnPage) {
        return false;
      }

      return true;
    });
  }

  private setupEventListeners(): void {
    // Listen for context menu clicks from background script
    this.eventListeners.push(
      this.addMessageListener(MessageType.CONTEXT_MENU_CLICKED, this.handleContextMenuClick.bind(this))
    );

    // Listen for text selection changes to update menu state
    this.eventListeners.push(
      this.addCustomEventListener('truthtab:selection-made', this.handleSelectionMade.bind(this))
    );

    this.eventListeners.push(
      this.addCustomEventListener('truthtab:selection-cleared', this.handleSelectionCleared.bind(this))
    );

    // Listen for page visibility changes
    this.eventListeners.push(
      this.addEventListener(document, 'visibilitychange', this.handleVisibilityChange.bind(this))
    );

    this.logger.debug('Context menu event listeners set up');
  }

  private async handleContextMenuClick(message: any): Promise<void> {
    try {
      const { itemId, pageUrl, selectionText } = message.payload;

      this.logger.debug('Context menu item clicked', { itemId, pageUrl });

      switch (itemId) {
        case 'fact-check-selection':
          await this.handleFactCheckSelection(selectionText);
          break;

        case 'fact-check-page':
          await this.handleFactCheckPage();
          break;

        case 'toggle-truthtab':
          await this.handleToggleTruthTab();
          break;

        default:
          this.logger.warn('Unknown context menu item clicked', { itemId });
      }

      // Notify about menu click
      this.notifyContextMenuEvent({
        type: 'menu_clicked',
        itemId,
        pageUrl
      });

    } catch (error) {
      this.logger.error('Failed to handle context menu click', { error });
    }
  }

  private async handleFactCheckSelection(selectionText?: string): Promise<void> {
    try {
      const selection = this.textSelectionManager.getCurrentSelection();

      if (!selection && !selectionText) {
        this.logger.warn('No text selection available for fact-checking');
        return;
      }

      const textToCheck = selectionText || selection?.selectedText || '';

      if (textToCheck.length < 10) {
        this.logger.warn('Selected text too short for fact-checking', { length: textToCheck.length });
        return;
      }

      // Send fact-check request to background script
      await this.sendMessageToBackground({
        type: MessageType.FACT_CHECK_TEXT,
        payload: {
          text: textToCheck,
          context: selection,
          source: 'context-menu'
        }
      });

      this.logger.info('Fact-check request sent for selection', {
        textLength: textToCheck.length
      });

    } catch (error) {
      this.logger.error('Failed to handle fact-check selection', { error });
    }
  }

  private async handleFactCheckPage(): Promise<void> {
    try {
      // Send page analysis request to background script
      await this.sendMessageToBackground({
        type: MessageType.START_ANALYSIS,
        payload: {
          url: window.location.href,
          source: 'context-menu'
        }
      });

      this.logger.info('Page analysis request sent');

    } catch (error) {
      this.logger.error('Failed to handle page fact-check', { error });
    }
  }

  private async handleToggleTruthTab(): Promise<void> {
    try {
      // Send toggle request to background script
      await this.sendMessageToBackground({
        type: MessageType.TOGGLE_FLOATING_CARD,
        payload: {
          source: 'context-menu'
        }
      });

      this.logger.info('TruthTab toggle request sent');

    } catch (error) {
      this.logger.error('Failed to handle TruthTab toggle', { error });
    }
  }

  private handleSelectionMade(event: CustomEvent): void {
    // Update context menu availability when text is selected
    this.updateMenuAvailability(true);
  }

  private handleSelectionCleared(): void {
    // Update context menu availability when selection is cleared
    this.updateMenuAvailability(false);
  }

  private handleVisibilityChange(): void {
    if (document.hidden) {
      // Page is hidden, might want to disable some menu items
      this.updateMenuAvailability(false);
    }
  }

  private async updateMenuAvailability(hasSelection: boolean): Promise<void> {
    try {
      await this.sendMessageToBackground({
        type: MessageType.UPDATE_CONTEXT_MENU_STATE,
        payload: {
          hasSelection,
          pageUrl: window.location.href,
          timestamp: Date.now()
        }
      });
    } catch (error) {
      this.logger.warn('Failed to update menu availability', { error });
    }
  }

  private notifyContextMenuEvent(event: ContextMenuEvent): void {
    try {
      // Dispatch custom event for other components
      const customEvent = new CustomEvent('truthtab:context-menu', {
        detail: event
      });
      document.dispatchEvent(customEvent);
    } catch (error) {
      this.logger.warn('Failed to notify context menu event', { error });
    }
  }

  private async sendMessageToBackground(message: any): Promise<any> {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(response);
        }
      });
    });
  }

  private addMessageListener(messageType: MessageType, handler: (message: any) => void): () => void {
    const listener = (message: any, sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) => {
      if (message.type === messageType) {
        handler(message);
      }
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

  private addEventListener(target: EventTarget, event: string, handler: EventListener): () => void {
    target.addEventListener(event, handler);

    return () => {
      target.removeEventListener(event, handler);
    };
  }

  private cleanup(): void {
    // Remove all event listeners
    this.eventListeners.forEach(cleanup => cleanup());
    this.eventListeners = [];
  }
}