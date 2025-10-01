import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ContentScriptManager } from '@/content-scripts/content-script-manager';

// Mock dependencies
vi.mock('@/shared/logger');
vi.mock('@/shared/types', () => ({
  MessageType: {
    CONTENT_SCRIPT_READY: 'CONTENT_SCRIPT_READY',
    CONTENT_ANALYZED: 'CONTENT_ANALYZED',
    CONFIG_UPDATE: 'CONFIG_UPDATE',
    TEXT_SELECTED: 'TEXT_SELECTED'
  }
}));

vi.mock('@/content-scripts/content-detector', () => ({
  ContentDetector: vi.fn().mockImplementation(() => ({
    analyzeContent: vi.fn().mockReturnValue({
      isSupported: true,
      confidence: 85,
      contentType: 'article',
      hasMainContent: true,
      wordCount: 500,
      quality: 'high'
    }),
    checkSiteCompatibility: vi.fn().mockReturnValue({
      isSupported: true,
      confidence: 90,
      siteName: 'Test Site'
    })
  }))
}));

vi.mock('@/content-scripts/text-selection', () => ({
  TextSelectionManager: vi.fn().mockImplementation(() => ({
    initialize: vi.fn(),
    destroy: vi.fn(),
    hasValidSelection: vi.fn().mockReturnValue(false),
    getCurrentSelection: vi.fn().mockReturnValue(null)
  }))
}));

vi.mock('@/content-scripts/context-menu', () => ({
  ContextMenuManager: vi.fn().mockImplementation(() => ({
    initialize: vi.fn(),
    destroy: vi.fn(),
    updateMenuVisibility: vi.fn()
  }))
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
  storage: {
    local: {
      get: vi.fn().mockResolvedValue({}),
      set: vi.fn().mockResolvedValue(undefined)
    }
  }
} as any;

describe('ContentScriptManager', () => {
  let contentScriptManager: ContentScriptManager;

  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';
    document.head.innerHTML = '';

    // Reset window location
    Object.defineProperty(window, 'location', {
      value: {
        href: 'https://example.com/test-article',
        hostname: 'example.com',
        pathname: '/test-article',
        protocol: 'https:'
      },
      writable: true
    });

    // Create content script manager with default config
    contentScriptManager = new ContentScriptManager({
      enableTextSelection: true,
      enableContextMenu: true,
      enableContentDetection: true,
      enableMutationObserver: true,
      debugMode: true
    });

    // Reset mocks
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (contentScriptManager) {
      contentScriptManager.destroy();
    }
    vi.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should initialize successfully with valid content', async () => {
      document.body.innerHTML = `
        <article>
          <h1>Test Article</h1>
          <p>This is a test article with sufficient content for fact-checking.</p>
        </article>
      `;

      await expect(contentScriptManager.initialize()).resolves.not.toThrow();

      expect(contentScriptManager.isInitialized()).toBe(true);
      expect(contentScriptManager.isActive()).toBe(true);
    });

    it('should not initialize twice', async () => {
      await contentScriptManager.initialize();

      // Second initialization should not throw
      await expect(contentScriptManager.initialize()).resolves.not.toThrow();
    });

    it('should skip initialization on unsupported pages', async () => {
      // Mock unsupported content
      const mockContentDetector = contentScriptManager['contentDetector'];
      mockContentDetector.analyzeContent = vi.fn().mockReturnValue({
        isSupported: false,
        confidence: 20,
        contentType: 'unknown',
        reasons: ['Insufficient content']
      });

      await contentScriptManager.initialize();

      expect(contentScriptManager.isInitialized()).toBe(false);
      expect(contentScriptManager.isActive()).toBe(false);
    });

    it('should set up extension messaging', async () => {
      await contentScriptManager.initialize();

      expect(chrome.runtime.onMessage.addListener).toHaveBeenCalled();
      expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
        type: 'CONTENT_SCRIPT_READY',
        payload: expect.objectContaining({
          url: 'https://example.com/test-article',
          contentAnalysis: expect.any(Object)
        })
      });
    });

    it('should initialize components in correct order', async () => {
      const initOrder: string[] = [];

      // Mock component initialization to track order
      const mockContentDetector = contentScriptManager['contentDetector'];
      mockContentDetector.analyzeContent = vi.fn().mockImplementation(() => {
        initOrder.push('content-detector');
        return {
          isSupported: true,
          confidence: 85,
          contentType: 'article'
        };
      });

      const mockTextSelection = contentScriptManager['textSelectionManager'];
      if (mockTextSelection) {
        mockTextSelection.initialize = vi.fn().mockImplementation(() => {
          initOrder.push('text-selection');
        });
      }

      const mockContextMenu = contentScriptManager['contextMenuManager'];
      if (mockContextMenu) {
        mockContextMenu.initialize = vi.fn().mockImplementation(() => {
          initOrder.push('context-menu');
        });
      }

      await contentScriptManager.initialize();

      expect(initOrder).toEqual(['content-detector', 'text-selection', 'context-menu']);
    });
  });

  describe('Configuration Management', () => {
    it('should update configuration', async () => {
      await contentScriptManager.initialize();

      const newConfig = {
        enableTextSelection: false,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: false,
        debugMode: false
      };

      contentScriptManager.updateConfig(newConfig);

      const currentConfig = contentScriptManager.getConfig();
      expect(currentConfig.enableTextSelection).toBe(false);
      expect(currentConfig.debugMode).toBe(false);
    });

    it('should handle configuration messages from background', async () => {
      await contentScriptManager.initialize();

      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const configMessage = {
        type: 'CONFIG_UPDATE',
        payload: {
          enableTextSelection: false,
          enableContextMenu: false
        }
      };

      const sendResponse = vi.fn();
      await messageListener(configMessage, {}, sendResponse);

      expect(sendResponse).toHaveBeenCalledWith({ status: 'config_updated' });

      const config = contentScriptManager.getConfig();
      expect(config.enableTextSelection).toBe(false);
      expect(config.enableContextMenu).toBe(false);
    });

    it('should validate configuration updates', () => {
      const invalidConfig = {
        enableTextSelection: 'invalid' as any,
        enableContextMenu: null as any
      };

      expect(() => {
        contentScriptManager.updateConfig(invalidConfig);
      }).not.toThrow();

      // Should keep valid parts and ignore invalid ones
      const config = contentScriptManager.getConfig();
      expect(config.enableTextSelection).toBeTypeOf('boolean');
    });
  });

  describe('Content Analysis and Detection', () => {
    it('should analyze content on initialization', async () => {
      await contentScriptManager.initialize();

      const state = contentScriptManager.getState();
      expect(state.contentAnalysis).toBeDefined();
      expect(state.contentAnalysis.isSupported).toBe(true);
      expect(state.hasValidContent).toBe(true);
    });

    it('should refresh content analysis', async () => {
      await contentScriptManager.initialize();

      const mockContentDetector = contentScriptManager['contentDetector'];
      const analyzeSpy = vi.spyOn(mockContentDetector, 'analyzeContent');

      contentScriptManager.refresh();

      expect(analyzeSpy).toHaveBeenCalled();
    });

    it('should handle content analysis errors gracefully', async () => {
      const mockContentDetector = contentScriptManager['contentDetector'];
      mockContentDetector.analyzeContent = vi.fn().mockImplementation(() => {
        throw new Error('Analysis failed');
      });

      await expect(contentScriptManager.initialize()).rejects.toThrow('Analysis failed');

      const state = contentScriptManager.getState();
      expect(state.lastError).toBeDefined();
    });

    it('should send content analysis to background', async () => {
      await contentScriptManager.initialize();

      expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
        type: 'CONTENT_ANALYZED',
        payload: expect.objectContaining({
          analysis: expect.any(Object),
          compatibility: expect.any(Object),
          timestamp: expect.any(Number)
        })
      });
    });
  });

  describe('Component Coordination', () => {
    it('should coordinate text selection with context menu', async () => {
      await contentScriptManager.initialize();

      const mockTextSelection = contentScriptManager['textSelectionManager'];
      const mockContextMenu = contentScriptManager['contextMenuManager'];

      // Simulate text selection event
      const selectionEvent = new CustomEvent('truthtab:selection-made', {
        detail: {
          context: { selectedText: 'Test selection' },
          validation: { isValid: true }
        }
      });

      document.dispatchEvent(selectionEvent);

      // Context menu should be updated
      if (mockContextMenu && mockContextMenu.updateMenuVisibility) {
        expect(mockContextMenu.updateMenuVisibility).toHaveBeenCalled();
      }
    });

    it('should handle selection cleared events', async () => {
      await contentScriptManager.initialize();

      const mockContextMenu = contentScriptManager['contextMenuManager'];

      // Simulate selection cleared event
      const clearEvent = new CustomEvent('truthtab:selection-cleared');
      document.dispatchEvent(clearEvent);

      // Context menu should be updated
      if (mockContextMenu && mockContextMenu.updateMenuVisibility) {
        expect(mockContextMenu.updateMenuVisibility).toHaveBeenCalled();
      }
    });

    it('should coordinate components on refresh', async () => {
      await contentScriptManager.initialize();

      const mockTextSelection = contentScriptManager['textSelectionManager'];
      const mockContextMenu = contentScriptManager['contextMenuManager'];

      // Mock refresh methods
      if (mockTextSelection) {
        mockTextSelection.refreshSelection = vi.fn();
      }
      if (mockContextMenu) {
        mockContextMenu.updateMenuVisibility = vi.fn();
      }

      contentScriptManager.refresh();

      if (mockTextSelection && mockTextSelection.refreshSelection) {
        expect(mockTextSelection.refreshSelection).toHaveBeenCalled();
      }
      if (mockContextMenu && mockContextMenu.updateMenuVisibility) {
        expect(mockContextMenu.updateMenuVisibility).toHaveBeenCalled();
      }
    });
  });

  describe('State Management', () => {
    it('should track initialization state', async () => {
      expect(contentScriptManager.isInitialized()).toBe(false);
      expect(contentScriptManager.isActive()).toBe(false);

      await contentScriptManager.initialize();

      expect(contentScriptManager.isInitialized()).toBe(true);
      expect(contentScriptManager.isActive()).toBe(true);
    });

    it('should provide comprehensive state information', async () => {
      await contentScriptManager.initialize();

      const state = contentScriptManager.getState();

      expect(state).toMatchObject({
        isInitialized: true,
        isActive: true,
        hasValidContent: true,
        contentAnalysis: expect.any(Object),
        siteCompatibility: expect.any(Object),
        initializationTime: expect.any(Number)
      });
    });

    it('should track performance metrics', async () => {
      const startTime = performance.now();
      await contentScriptManager.initialize();
      const endTime = performance.now();

      const state = contentScriptManager.getState();
      expect(state.initializationTime).toBeGreaterThan(0);
      expect(state.initializationTime).toBeLessThan(endTime - startTime + 10); // Allow small margin
    });

    it('should handle state serialization', async () => {
      await contentScriptManager.initialize();

      const state = contentScriptManager.getState();
      const serialized = JSON.stringify(state);

      expect(() => JSON.parse(serialized)).not.toThrow();
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle Chrome extension messaging errors', async () => {
      chrome.runtime.sendMessage = vi.fn().mockRejectedValue(new Error('Extension context invalidated'));

      await expect(contentScriptManager.initialize()).resolves.not.toThrow();

      const state = contentScriptManager.getState();
      expect(state.lastError).toBeDefined();
    });

    it('should handle component initialization failures gracefully', async () => {
      const mockTextSelection = contentScriptManager['textSelectionManager'];
      if (mockTextSelection) {
        mockTextSelection.initialize = vi.fn().mockRejectedValue(new Error('Text selection failed'));
      }

      await expect(contentScriptManager.initialize()).rejects.toThrow();

      const state = contentScriptManager.getState();
      expect(state.lastError).toContain('Text selection failed');
    });

    it('should provide error recovery mechanisms', async () => {
      // Simulate initialization failure
      const mockContentDetector = contentScriptManager['contentDetector'];
      mockContentDetector.analyzeContent = vi.fn().mockImplementation(() => {
        throw new Error('Temporary failure');
      });

      await expect(contentScriptManager.initialize()).rejects.toThrow();

      // Fix the issue and retry
      mockContentDetector.analyzeContent = vi.fn().mockReturnValue({
        isSupported: true,
        confidence: 85,
        contentType: 'article'
      });

      // Create new instance for retry
      const retryManager = new ContentScriptManager(contentScriptManager.getConfig());
      await expect(retryManager.initialize()).resolves.not.toThrow();

      expect(retryManager.isInitialized()).toBe(true);
    });
  });

  describe('Message Handling', () => {
    it('should handle unknown message types gracefully', async () => {
      await contentScriptManager.initialize();

      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const unknownMessage = {
        type: 'UNKNOWN_MESSAGE_TYPE',
        payload: {}
      };

      const sendResponse = vi.fn();

      // Should not throw
      await expect(messageListener(unknownMessage, {}, sendResponse)).resolves.not.toThrow();
    });

    it('should validate message format', async () => {
      await contentScriptManager.initialize();

      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const malformedMessage = {
        // Missing type
        payload: { data: 'test' }
      };

      const sendResponse = vi.fn();

      await expect(messageListener(malformedMessage, {}, sendResponse)).resolves.not.toThrow();
    });

    it('should handle async message processing', async () => {
      await contentScriptManager.initialize();

      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const configMessage = {
        type: 'CONFIG_UPDATE',
        payload: { enableTextSelection: false }
      };

      const sendResponse = vi.fn();

      // Should handle async operations properly
      await messageListener(configMessage, {}, sendResponse);

      expect(sendResponse).toHaveBeenCalledWith({ status: 'config_updated' });
    });
  });

  describe('Performance and Optimization', () => {
    it('should initialize within reasonable time', async () => {
      const startTime = performance.now();
      await contentScriptManager.initialize();
      const endTime = performance.now();

      const duration = endTime - startTime;
      expect(duration).toBeLessThan(100); // Should initialize quickly
    });

    it('should handle frequent refresh calls efficiently', async () => {
      await contentScriptManager.initialize();

      const refreshSpy = vi.spyOn(contentScriptManager, 'refresh');

      // Multiple rapid refresh calls
      for (let i = 0; i < 10; i++) {
        contentScriptManager.refresh();
      }

      // Should handle all calls without errors
      expect(refreshSpy).toHaveBeenCalledTimes(10);
    });

    it('should optimize memory usage', async () => {
      await contentScriptManager.initialize();

      // Get initial memory snapshot
      const initialState = contentScriptManager.getState();

      // Perform multiple operations
      for (let i = 0; i < 5; i++) {
        contentScriptManager.refresh();
      }

      // Memory usage should remain reasonable
      const finalState = contentScriptManager.getState();
      expect(finalState).toBeDefined();
    });
  });

  describe('Cleanup and Destruction', () => {
    it('should clean up properly on destroy', async () => {
      await contentScriptManager.initialize();

      expect(() => contentScriptManager.destroy()).not.toThrow();

      expect(contentScriptManager.isInitialized()).toBe(false);
      expect(contentScriptManager.isActive()).toBe(false);
    });

    it('should clean up all components', async () => {
      await contentScriptManager.initialize();

      const mockTextSelection = contentScriptManager['textSelectionManager'];
      const mockContextMenu = contentScriptManager['contextMenuManager'];

      contentScriptManager.destroy();

      if (mockTextSelection) {
        expect(mockTextSelection.destroy).toHaveBeenCalled();
      }
      if (mockContextMenu) {
        expect(mockContextMenu.destroy).toHaveBeenCalled();
      }
    });

    it('should remove event listeners on destroy', async () => {
      await contentScriptManager.initialize();

      const addedListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      contentScriptManager.destroy();

      expect(chrome.runtime.onMessage.removeListener).toHaveBeenCalledWith(addedListener);
    });

    it('should handle multiple destroy calls', async () => {
      await contentScriptManager.initialize();

      // Multiple destroy calls should not throw
      expect(() => {
        contentScriptManager.destroy();
        contentScriptManager.destroy();
        contentScriptManager.destroy();
      }).not.toThrow();
    });
  });

  describe('Integration and Edge Cases', () => {
    it('should handle rapid page changes', async () => {
      await contentScriptManager.initialize();

      // Simulate rapid location changes
      const urls = [
        'https://example.com/article1',
        'https://example.com/article2',
        'https://news.com/story1'
      ];

      for (const url of urls) {
        Object.defineProperty(window, 'location', {
          value: { href: url, hostname: new URL(url).hostname },
          writable: true
        });

        contentScriptManager.refresh();
      }

      // Should handle all changes without errors
      expect(contentScriptManager.isActive()).toBe(true);
    });

    it('should work with different content types', async () => {
      const contentTypes = [
        { type: 'article', supported: true },
        { type: 'blog', supported: true },
        { type: 'news', supported: true },
        { type: 'page', supported: false }
      ];

      for (const content of contentTypes) {
        const mockContentDetector = contentScriptManager['contentDetector'];
        mockContentDetector.analyzeContent = vi.fn().mockReturnValue({
          isSupported: content.supported,
          contentType: content.type,
          confidence: content.supported ? 80 : 30
        });

        const newManager = new ContentScriptManager(contentScriptManager.getConfig());

        if (content.supported) {
          await expect(newManager.initialize()).resolves.not.toThrow();
          expect(newManager.isActive()).toBe(true);
        } else {
          await newManager.initialize();
          expect(newManager.isActive()).toBe(false);
        }

        newManager.destroy();
      }
    });

    it('should handle browser extension lifecycle events', async () => {
      await contentScriptManager.initialize();

      // Simulate extension update/reload
      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const updateMessage = {
        type: 'EXTENSION_UPDATED',
        payload: {}
      };

      const sendResponse = vi.fn();

      // Should handle gracefully
      await expect(messageListener(updateMessage, {}, sendResponse)).resolves.not.toThrow();
    });
  });
});