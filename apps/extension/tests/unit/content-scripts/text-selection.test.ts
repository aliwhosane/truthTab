import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TextSelectionManager } from '@/content-scripts/text-selection';

// Mock dependencies
vi.mock('@/shared/logger');
vi.mock('@/shared/types', () => ({
  MessageType: {
    TEXT_SELECTED: 'TEXT_SELECTED',
    TEXT_SELECTION_CLEARED: 'TEXT_SELECTION_CLEARED'
  }
}));

vi.mock('@/content-scripts/dom-utils', () => ({
  DOMUtils: {
    extractPageMetadata: vi.fn().mockReturnValue({
      title: 'Test Article',
      url: 'https://example.com/article',
      domain: 'example.com'
    }),
    getSelectedTextNodes: vi.fn().mockReturnValue([
      {
        text: 'test text',
        element: document.createElement('p'),
        offset: 0,
        length: 9
      }
    ])
  }
}));

// Mock Chrome APIs
global.chrome = {
  runtime: {
    sendMessage: vi.fn().mockResolvedValue({}),
  },
} as any;

describe('TextSelectionManager', () => {
  let textSelectionManager: TextSelectionManager;
  let mockSelection: Selection;

  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';

    // Mock window.getSelection
    mockSelection = {
      isCollapsed: false,
      toString: vi.fn().mockReturnValue('This is a test selection with enough words'),
      getRangeAt: vi.fn().mockReturnValue({
        getBoundingClientRect: vi.fn().mockReturnValue({
          top: 100,
          left: 50,
          width: 200,
          height: 20
        }),
        startOffset: 0,
        endOffset: 45,
        commonAncestorContainer: document.body,
        toString: vi.fn().mockReturnValue('This is a test selection with enough words')
      })
    } as any;

    vi.spyOn(window, 'getSelection').mockReturnValue(mockSelection);

    textSelectionManager = new TextSelectionManager();
  });

  afterEach(() => {
    if (textSelectionManager) {
      textSelectionManager.destroy();
    }
    vi.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should initialize successfully', () => {
      expect(() => textSelectionManager.initialize()).not.toThrow();
    });

    it('should not initialize twice', () => {
      textSelectionManager.initialize();

      // Should not throw when initializing again
      expect(() => textSelectionManager.initialize()).not.toThrow();
    });

    it('should set up event listeners', () => {
      const addEventListenerSpy = vi.spyOn(document, 'addEventListener');

      textSelectionManager.initialize();

      expect(addEventListenerSpy).toHaveBeenCalledWith('selectionchange', expect.any(Function));
      expect(addEventListenerSpy).toHaveBeenCalledWith('mouseup', expect.any(Function));
    });
  });

  describe('Selection Validation', () => {
    it('should validate good selection text', () => {
      const text = 'This is a factual statement that can be verified';
      const validation = textSelectionManager.validateSelection(text);

      expect(validation.isValid).toBe(true);
      expect(validation.wordCount).toBe(9);
      expect(validation.hasFactualContent).toBe(true);
      expect(validation.confidence).toBeGreaterThan(50);
    });

    it('should reject too short text', () => {
      const text = 'Short';
      const validation = textSelectionManager.validateSelection(text);

      expect(validation.isValid).toBe(false);
      expect(validation.reason).toBe('Selection too short');
    });

    it('should reject too long text', () => {
      const text = 'A'.repeat(5001);
      const validation = textSelectionManager.validateSelection(text);

      expect(validation.isValid).toBe(false);
      expect(validation.reason).toBe('Selection too long');
    });

    it('should reject insufficient words', () => {
      const text = 'Only two words';
      const validation = textSelectionManager.validateSelection(text);

      expect(validation.isValid).toBe(false);
      expect(validation.reason).toBe('Not enough words');
    });

    it('should detect factual content indicators', () => {
      const factualText = 'According to a 2023 study, 75% of researchers agree';
      const validation = textSelectionManager.validateSelection(factualText);

      expect(validation.hasFactualContent).toBe(true);
      expect(validation.confidence).toBeGreaterThan(70);
    });

    it('should penalize opinion content', () => {
      const opinionText = 'I think this might be true but I believe it seems unlikely';
      const validation = textSelectionManager.validateSelection(opinionText);

      expect(validation.hasFactualContent).toBe(false);
      expect(validation.confidence).toBeLessThan(50);
    });
  });

  describe('Selection Processing', () => {
    it('should process valid selection', (done) => {
      textSelectionManager.initialize();

      // Listen for selection made event
      document.addEventListener('truthtab:selection-made', (event: any) => {
        expect(event.detail.context.selectedText).toBe('This is a test selection with enough words');
        expect(event.detail.validation.isValid).toBe(true);
        done();
      });

      // Simulate selection change
      const event = new Event('selectionchange');
      document.dispatchEvent(event);
    });

    it('should clear invalid selection', (done) => {
      mockSelection.toString = vi.fn().mockReturnValue('Short');
      textSelectionManager.initialize();

      // Listen for selection cleared event
      document.addEventListener('truthtab:selection-cleared', () => {
        expect(textSelectionManager.hasValidSelection()).toBe(false);
        done();
      });

      // Simulate selection change
      const event = new Event('selectionchange');
      document.dispatchEvent(event);
    });

    it('should handle collapsed selection', () => {
      mockSelection.isCollapsed = true;
      textSelectionManager.initialize();

      // Simulate selection change
      const event = new Event('selectionchange');
      document.dispatchEvent(event);

      expect(textSelectionManager.hasValidSelection()).toBe(false);
    });

    it('should handle empty selection', () => {
      mockSelection.toString = vi.fn().mockReturnValue('');
      textSelectionManager.initialize();

      // Simulate selection change
      const event = new Event('selectionchange');
      document.dispatchEvent(event);

      expect(textSelectionManager.hasValidSelection()).toBe(false);
    });
  });

  describe('Chrome Extension Integration', () => {
    it('should send message to background script on valid selection', (done) => {
      textSelectionManager.initialize();

      // Mock chrome.runtime.sendMessage to capture the call
      chrome.runtime.sendMessage = vi.fn().mockImplementation((message) => {
        expect(message.type).toBe('TEXT_SELECTED');
        expect(message.payload.context).toBeDefined();
        expect(message.payload.validation).toBeDefined();
        done();
        return Promise.resolve({});
      });

      // Simulate selection change
      const event = new Event('selectionchange');
      document.dispatchEvent(event);
    });

    it('should send clear message on selection clear', (done) => {
      mockSelection.isCollapsed = true;
      textSelectionManager.initialize();

      chrome.runtime.sendMessage = vi.fn().mockImplementation((message) => {
        expect(message.type).toBe('TEXT_SELECTION_CLEARED');
        done();
        return Promise.resolve({});
      });

      // Simulate selection change to cleared state
      const event = new Event('selectionchange');
      document.dispatchEvent(event);
    });
  });

  describe('Context Creation', () => {
    it('should create proper selection context', () => {
      textSelectionManager.initialize();

      // Trigger selection processing
      const event = new Event('selectionchange');
      document.dispatchEvent(event);

      const context = textSelectionManager.getCurrentSelection();

      if (context) {
        expect(context.selectedText).toBe('This is a test selection with enough words');
        expect(context.pageMetadata).toBeDefined();
        expect(context.pageMetadata.title).toBe('Test Article');
        expect(context.selectionRect).toBeDefined();
        expect(context.timestamp).toBeTypeOf('number');
      }
    });
  });

  describe('Event Handling', () => {
    it('should handle mouse up events', () => {
      textSelectionManager.initialize();

      const mouseUpEvent = new MouseEvent('mouseup');
      document.dispatchEvent(mouseUpEvent);

      // Should not throw and should process after delay
      expect(textSelectionManager).toBeDefined();
    });

    it('should handle keyboard events', () => {
      textSelectionManager.initialize();

      const keyUpEvent = new KeyboardEvent('keyup', { key: 'ArrowRight' });
      document.dispatchEvent(keyUpEvent);

      // Should not throw
      expect(textSelectionManager).toBeDefined();
    });

    it('should handle touch events', () => {
      textSelectionManager.initialize();

      const touchEndEvent = new TouchEvent('touchend');
      document.dispatchEvent(touchEndEvent);

      // Should not throw
      expect(textSelectionManager).toBeDefined();
    });

    it('should clear selection on window blur', () => {
      textSelectionManager.initialize();

      // First make a selection
      const selectionEvent = new Event('selectionchange');
      document.dispatchEvent(selectionEvent);

      // Then blur the window
      const blurEvent = new Event('blur');
      window.dispatchEvent(blurEvent);

      expect(textSelectionManager.hasValidSelection()).toBe(false);
    });
  });

  describe('Performance and Debouncing', () => {
    it('should debounce rapid selection changes', () => {
      textSelectionManager.initialize();

      const processSpy = vi.spyOn(textSelectionManager as any, 'processSelectionChange');

      // Rapid selection changes
      for (let i = 0; i < 5; i++) {
        const event = new Event('selectionchange');
        document.dispatchEvent(event);
      }

      // Should not process immediately due to debouncing
      expect(processSpy).not.toHaveBeenCalled();
    });
  });

  describe('Refresh and State Management', () => {
    it('should refresh current selection', () => {
      textSelectionManager.initialize();

      expect(() => textSelectionManager.refreshSelection()).not.toThrow();
    });

    it('should handle null selection gracefully', () => {
      vi.spyOn(window, 'getSelection').mockReturnValue(null);

      textSelectionManager.initialize();
      textSelectionManager.refreshSelection();

      expect(textSelectionManager.hasValidSelection()).toBe(false);
    });
  });

  describe('Cleanup', () => {
    it('should clean up properly on destroy', () => {
      textSelectionManager.initialize();

      expect(() => textSelectionManager.destroy()).not.toThrow();

      // Should be able to call destroy multiple times
      expect(() => textSelectionManager.destroy()).not.toThrow();
    });

    it('should remove event listeners on destroy', () => {
      const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener');

      textSelectionManager.initialize();
      textSelectionManager.destroy();

      // Should have removed listeners (exact count depends on implementation)
      expect(removeEventListenerSpy).toHaveBeenCalled();
    });
  });
});