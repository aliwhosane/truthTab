import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ContextMenuManager } from '@/content-scripts/context-menu';
import { TextSelectionManager } from '@/content-scripts/text-selection';

// Mock dependencies
vi.mock('@/shared/logger');
vi.mock('@/shared/types', () => ({
  MessageType: {
    CONTEXT_MENU_CLICKED: 'CONTEXT_MENU_CLICKED',
    FACT_CHECK_TEXT: 'FACT_CHECK_TEXT',
    TEXT_SELECTED: 'TEXT_SELECTED'
  }
}));

// Mock Chrome APIs
global.chrome = {
  runtime: {
    sendMessage: vi.fn().mockResolvedValue({}),
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn()
    }
  },
  contextMenus: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    removeAll: vi.fn()
  }
} as any;

describe('ContextMenuManager', () => {
  let contextMenuManager: ContextMenuManager;
  let mockTextSelectionManager: TextSelectionManager;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Mock TextSelectionManager
    mockTextSelectionManager = {
      getCurrentSelection: vi.fn(),
      hasValidSelection: vi.fn().mockReturnValue(false),
      validateSelection: vi.fn(),
      initialize: vi.fn(),
      destroy: vi.fn()
    } as any;

    contextMenuManager = new ContextMenuManager(mockTextSelectionManager);
  });

  afterEach(() => {
    if (contextMenuManager) {
      contextMenuManager.destroy();
    }
    vi.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should initialize successfully', () => {
      expect(() => contextMenuManager.initialize()).not.toThrow();
    });

    it('should not initialize twice', () => {
      contextMenuManager.initialize();

      // Should not throw when initializing again
      expect(() => contextMenuManager.initialize()).not.toThrow();
    });

    it('should set up message listener', () => {
      contextMenuManager.initialize();

      expect(chrome.runtime.onMessage.addListener).toHaveBeenCalled();
    });
  });

  describe('Menu State Management', () => {
    beforeEach(() => {
      contextMenuManager.initialize();
    });

    it('should show menu when valid text is selected', () => {
      mockTextSelectionManager.hasValidSelection = vi.fn().mockReturnValue(true);
      mockTextSelectionManager.getCurrentSelection = vi.fn().mockReturnValue({
        selectedText: 'This is a factual statement that can be verified',
        validation: { isValid: true, confidence: 85 }
      });

      contextMenuManager.updateMenuVisibility();

      expect(contextMenuManager.isMenuVisible()).toBe(true);
    });

    it('should hide menu when no valid text is selected', () => {
      mockTextSelectionManager.hasValidSelection = vi.fn().mockReturnValue(false);

      contextMenuManager.updateMenuVisibility();

      expect(contextMenuManager.isMenuVisible()).toBe(false);
    });

    it('should toggle menu visibility correctly', () => {
      mockTextSelectionManager.hasValidSelection = vi.fn().mockReturnValue(true);
      mockTextSelectionManager.getCurrentSelection = vi.fn().mockReturnValue({
        selectedText: 'Valid selection',
        validation: { isValid: true }
      });

      // Initially hidden
      expect(contextMenuManager.isMenuVisible()).toBe(false);

      // Show menu
      contextMenuManager.updateMenuVisibility();
      expect(contextMenuManager.isMenuVisible()).toBe(true);

      // Hide menu
      mockTextSelectionManager.hasValidSelection = vi.fn().mockReturnValue(false);
      contextMenuManager.updateMenuVisibility();
      expect(contextMenuManager.isMenuVisible()).toBe(false);
    });
  });

  describe('Message Handling', () => {
    beforeEach(() => {
      contextMenuManager.initialize();
    });

    it('should handle context menu click message', async () => {
      const mockSelection = {
        selectedText: 'Test factual statement',
        validation: { isValid: true, confidence: 75 }
      };

      mockTextSelectionManager.getCurrentSelection = vi.fn().mockReturnValue(mockSelection);

      // Get the message listener
      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const message = {
        type: 'CONTEXT_MENU_CLICKED',
        payload: { menuItemId: 'fact-check-selection' }
      };

      const sendResponse = vi.fn();
      await messageListener(message, {}, sendResponse);

      expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
        type: 'FACT_CHECK_TEXT',
        payload: {
          text: 'Test factual statement',
          context: mockSelection,
          source: 'context-menu'
        }
      });

      expect(sendResponse).toHaveBeenCalledWith({ status: 'handled' });
    });

    it('should handle context menu click with explicit text', async () => {
      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const message = {
        type: 'CONTEXT_MENU_CLICKED',
        payload: {
          menuItemId: 'fact-check-selection',
          selectionText: 'Explicit text to check'
        }
      };

      const sendResponse = vi.fn();
      await messageListener(message, {}, sendResponse);

      expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
        type: 'FACT_CHECK_TEXT',
        payload: {
          text: 'Explicit text to check',
          context: undefined,
          source: 'context-menu'
        }
      });
    });

    it('should ignore non-context-menu messages', async () => {
      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const message = {
        type: 'OTHER_MESSAGE',
        payload: {}
      };

      const sendResponse = vi.fn();
      const result = await messageListener(message, {}, sendResponse);

      expect(result).toBeUndefined();
      expect(sendResponse).not.toHaveBeenCalled();
      expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
    });

    it('should handle missing selection gracefully', async () => {
      mockTextSelectionManager.getCurrentSelection = vi.fn().mockReturnValue(null);

      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const message = {
        type: 'CONTEXT_MENU_CLICKED',
        payload: { menuItemId: 'fact-check-selection' }
      };

      const sendResponse = vi.fn();
      await messageListener(message, {}, sendResponse);

      // Should not send message to background when no selection
      expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith({ status: 'no_selection' });
    });

    it('should handle too short selection', async () => {
      const mockSelection = {
        selectedText: 'Short',
        validation: { isValid: false }
      };

      mockTextSelectionManager.getCurrentSelection = vi.fn().mockReturnValue(mockSelection);

      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const message = {
        type: 'CONTEXT_MENU_CLICKED',
        payload: { menuItemId: 'fact-check-selection' }
      };

      const sendResponse = vi.fn();
      await messageListener(message, {}, sendResponse);

      expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith({ status: 'text_too_short' });
    });
  });

  describe('Selection Integration', () => {
    beforeEach(() => {
      contextMenuManager.initialize();
    });

    it('should respond to text selection events', () => {
      const updateSpy = vi.spyOn(contextMenuManager, 'updateMenuVisibility');

      // Simulate text selection event
      const event = new CustomEvent('truthtab:selection-made', {
        detail: {
          context: { selectedText: 'Valid selection' },
          validation: { isValid: true }
        }
      });

      document.dispatchEvent(event);

      expect(updateSpy).toHaveBeenCalled();
    });

    it('should respond to selection cleared events', () => {
      const updateSpy = vi.spyOn(contextMenuManager, 'updateMenuVisibility');

      // Simulate selection cleared event
      const event = new CustomEvent('truthtab:selection-cleared');
      document.dispatchEvent(event);

      expect(updateSpy).toHaveBeenCalled();
    });

    it('should handle rapid selection changes', () => {
      const updateSpy = vi.spyOn(contextMenuManager, 'updateMenuVisibility');

      // Simulate multiple rapid selection events
      for (let i = 0; i < 5; i++) {
        const event = new CustomEvent('truthtab:selection-made', {
          detail: {
            context: { selectedText: `Selection ${i}` },
            validation: { isValid: true }
          }
        });
        document.dispatchEvent(event);
      }

      // Should have been called for each event
      expect(updateSpy).toHaveBeenCalledTimes(5);
    });
  });

  describe('Error Handling', () => {
    beforeEach(() => {
      contextMenuManager.initialize();
    });

    it('should handle Chrome runtime errors gracefully', async () => {
      chrome.runtime.sendMessage = vi.fn().mockRejectedValue(new Error('Runtime error'));

      mockTextSelectionManager.getCurrentSelection = vi.fn().mockReturnValue({
        selectedText: 'Test text',
        validation: { isValid: true }
      });

      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const message = {
        type: 'CONTEXT_MENU_CLICKED',
        payload: { menuItemId: 'fact-check-selection' }
      };

      const sendResponse = vi.fn();

      // Should not throw
      await expect(messageListener(message, {}, sendResponse)).resolves.not.toThrow();
      expect(sendResponse).toHaveBeenCalledWith({ status: 'error' });
    });

    it('should handle invalid message format', async () => {
      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const invalidMessage = {
        // Missing type
        payload: { menuItemId: 'fact-check-selection' }
      };

      const sendResponse = vi.fn();

      // Should handle gracefully
      await expect(messageListener(invalidMessage, {}, sendResponse)).resolves.not.toThrow();
    });
  });

  describe('Performance', () => {
    beforeEach(() => {
      contextMenuManager.initialize();
    });

    it('should debounce rapid menu visibility updates', () => {
      const updateSpy = vi.spyOn(contextMenuManager as any, 'updateMenuState');

      // Rapid calls to updateMenuVisibility
      for (let i = 0; i < 10; i++) {
        contextMenuManager.updateMenuVisibility();
      }

      // Should be debounced
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });

    it('should not leak memory on repeated initialization', () => {
      const initialListenerCount = chrome.runtime.onMessage.addListener.mock.calls.length;

      // Initialize multiple times
      contextMenuManager.initialize();
      contextMenuManager.initialize();
      contextMenuManager.initialize();

      // Should not add multiple listeners
      expect(chrome.runtime.onMessage.addListener.mock.calls.length).toBe(initialListenerCount);
    });
  });

  describe('State Management', () => {
    it('should track initialization state correctly', () => {
      expect(contextMenuManager.isInitialized()).toBe(false);

      contextMenuManager.initialize();
      expect(contextMenuManager.isInitialized()).toBe(true);

      contextMenuManager.destroy();
      expect(contextMenuManager.isInitialized()).toBe(false);
    });

    it('should provide current state information', () => {
      contextMenuManager.initialize();

      const state = contextMenuManager.getState();

      expect(state).toBeDefined();
      expect(state.isInitialized).toBe(true);
      expect(state.isMenuVisible).toBe(false);
    });
  });

  describe('Cleanup', () => {
    it('should clean up properly on destroy', () => {
      contextMenuManager.initialize();

      expect(() => contextMenuManager.destroy()).not.toThrow();

      // Should be able to call destroy multiple times
      expect(() => contextMenuManager.destroy()).not.toThrow();
    });

    it('should remove message listener on destroy', () => {
      contextMenuManager.initialize();

      const addedListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      contextMenuManager.destroy();

      expect(chrome.runtime.onMessage.removeListener).toHaveBeenCalledWith(addedListener);
    });

    it('should reset state on destroy', () => {
      contextMenuManager.initialize();
      contextMenuManager.destroy();

      expect(contextMenuManager.isInitialized()).toBe(false);
      expect(contextMenuManager.isMenuVisible()).toBe(false);
    });
  });
});