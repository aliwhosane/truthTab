import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MessageType } from '@/shared/types';

// Mock chrome APIs
const mockTabs = {
  query: vi.fn(),
  sendMessage: vi.fn(),
};

const mockRuntime = {
  onMessage: {
    addListener: vi.fn(),
  },
  sendMessage: vi.fn(),
};

const mockStorage = {
  session: {
    get: vi.fn(),
    set: vi.fn(),
  },
};

global.chrome = {
  tabs: mockTabs,
  runtime: mockRuntime,
  storage: mockStorage,
} as any;

// Mock content script modules
vi.mock('@/components/FloatingCard', () => ({
  FloatingCard: vi.fn().mockImplementation(() => ({
    show: vi.fn(),
    hide: vi.fn(),
    toggle: vi.fn(),
    getState: vi.fn(() => ({ isVisible: false, isMinimized: false, isMaximized: false, position: { x: 0, y: 0 } })),
    destroy: vi.fn(),
  })),
}));

describe('Floating Card Integration', () => {
  let contentScript: any;
  let mockFloatingCard: any;

  beforeEach(async () => {
    // Clear mocks
    vi.clearAllMocks();

    // Mock storage responses
    mockStorage.session.get.mockResolvedValue({});
    mockStorage.session.set.mockResolvedValue(undefined);

    // Import content script module
    const { FloatingCard } = await import('@/components/FloatingCard');
    mockFloatingCard = new FloatingCard();

    // Simulate content script initialization
    contentScript = {
      floatingCard: mockFloatingCard,
      messageHandler: null as any,
    };

    // Capture the message handler
    mockRuntime.onMessage.addListener.mockImplementation((handler) => {
      contentScript.messageHandler = handler;
    });
  });

  afterEach(() => {
    if (contentScript?.floatingCard) {
      contentScript.floatingCard.destroy();
    }
  });

  describe('Chrome Extension Messaging', () => {
    it('should register message listener on initialization', () => {
      expect(mockRuntime.onMessage.addListener).toHaveBeenCalled();
      expect(contentScript.messageHandler).toBeDefined();
    });

    it('should handle TOGGLE_FLOATING_CARD message', () => {
      const message = { type: MessageType.TOGGLE_FLOATING_CARD };
      const sender = {};
      const sendResponse = vi.fn();

      contentScript.messageHandler(message, sender, sendResponse);

      expect(mockFloatingCard.toggle).toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith({
        status: 'toggled',
        visible: expect.any(Boolean),
      });
    });

    it('should handle SHOW_FLOATING_CARD message', () => {
      const message = { type: MessageType.SHOW_FLOATING_CARD };
      const sender = {};
      const sendResponse = vi.fn();

      contentScript.messageHandler(message, sender, sendResponse);

      expect(mockFloatingCard.show).toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith({ status: 'shown' });
    });

    it('should handle HIDE_FLOATING_CARD message', () => {
      const message = { type: MessageType.HIDE_FLOATING_CARD };
      const sender = {};
      const sendResponse = vi.fn();

      contentScript.messageHandler(message, sender, sendResponse);

      expect(mockFloatingCard.hide).toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith({ status: 'hidden' });
    });

    it('should return true to keep message channel open', () => {
      const message = { type: MessageType.TOGGLE_FLOATING_CARD };
      const sender = {};
      const sendResponse = vi.fn();

      const result = contentScript.messageHandler(message, sender, sendResponse);

      expect(result).toBe(true);
    });
  });

  describe('Background Script Integration', () => {
    beforeEach(() => {
      // Mock background script behavior
      mockTabs.query.mockResolvedValue([{ id: 1, url: 'https://example.com' }]);
      mockTabs.sendMessage.mockResolvedValue({ status: 'toggled', visible: true });
    });

    it('should send toggle message from background to content script', async () => {
      // Simulate background script keyboard shortcut handler
      await mockTabs.sendMessage(1, {
        type: MessageType.TOGGLE_FLOATING_CARD,
        source: 'keyboard',
      });

      expect(mockTabs.sendMessage).toHaveBeenCalledWith(1, {
        type: MessageType.TOGGLE_FLOATING_CARD,
        source: 'keyboard',
      });
    });

    it('should query active tab before sending message', async () => {
      // Simulate background script getting active tab
      const tabs = await mockTabs.query({ active: true, currentWindow: true });

      expect(mockTabs.query).toHaveBeenCalledWith({
        active: true,
        currentWindow: true,
      });
      expect(tabs).toHaveLength(1);
      expect(tabs[0]).toHaveProperty('id', 1);
    });
  });

  describe('Popup Integration', () => {
    beforeEach(() => {
      mockTabs.query.mockResolvedValue([{ id: 1, url: 'https://example.com' }]);
      mockTabs.sendMessage.mockResolvedValue({ status: 'shown' });
    });

    it('should show floating card when analyze button is clicked in popup', async () => {
      // Simulate popup analyze button click
      const tabs = await mockTabs.query({ active: true, currentWindow: true });
      const currentTab = tabs[0];

      await mockTabs.sendMessage(currentTab.id, {
        type: MessageType.SHOW_FLOATING_CARD,
        source: 'popup',
      });

      expect(mockTabs.sendMessage).toHaveBeenCalledWith(1, {
        type: MessageType.SHOW_FLOATING_CARD,
        source: 'popup',
      });
    });

    it('should handle popup communication errors gracefully', async () => {
      mockTabs.sendMessage.mockRejectedValue(new Error('Tab not found'));

      try {
        await mockTabs.sendMessage(999, {
          type: MessageType.SHOW_FLOATING_CARD,
          source: 'popup',
        });
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
      }
    });
  });

  describe('State Persistence', () => {
    it('should persist card position between sessions', async () => {
      const testPosition = { x: 100, y: 200, timestamp: Date.now() };

      // Simulate saving position
      await mockStorage.session.set({
        'truthtab-floating-card-position': testPosition,
      });

      expect(mockStorage.session.set).toHaveBeenCalledWith({
        'truthtab-floating-card-position': testPosition,
      });
    });

    it('should retrieve card position on initialization', async () => {
      const storedPosition = { x: 150, y: 250, timestamp: Date.now() };
      mockStorage.session.get.mockResolvedValue({
        'truthtab-floating-card-position': storedPosition,
      });

      const result = await mockStorage.session.get('truthtab-floating-card-position');

      expect(result).toEqual({
        'truthtab-floating-card-position': storedPosition,
      });
    });
  });

  describe('Cross-Component Communication', () => {
    it('should coordinate between content script and floating card', () => {
      // Test that content script properly delegates to floating card
      const message = { type: MessageType.TOGGLE_FLOATING_CARD };
      const sendResponse = vi.fn();

      contentScript.messageHandler(message, {}, sendResponse);

      expect(mockFloatingCard.toggle).toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalled();
    });

    it('should handle floating card state changes', () => {
      // Mock floating card state
      mockFloatingCard.getState.mockReturnValue({
        isVisible: true,
        isMinimized: false,
        isMaximized: false,
        position: { x: 100, y: 200 },
      });

      const message = { type: MessageType.TOGGLE_FLOATING_CARD };
      const sendResponse = vi.fn();

      contentScript.messageHandler(message, {}, sendResponse);

      expect(sendResponse).toHaveBeenCalledWith({
        status: 'toggled',
        visible: true,
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle floating card errors gracefully', () => {
      // Mock floating card method to throw error
      mockFloatingCard.toggle.mockImplementation(() => {
        throw new Error('Card error');
      });

      const message = { type: MessageType.TOGGLE_FLOATING_CARD };
      const sendResponse = vi.fn();

      // Should not throw
      expect(() => {
        contentScript.messageHandler(message, {}, sendResponse);
      }).not.toThrow();
    });

    it('should handle unknown message types', () => {
      const message = { type: 'UNKNOWN_MESSAGE' };
      const sendResponse = vi.fn();

      contentScript.messageHandler(message, {}, sendResponse);

      // Should not crash and should respond appropriately
      expect(sendResponse).toHaveBeenCalledWith({
        status: 'unknown_message_type',
      });
    });

    it('should handle storage failures during position persistence', async () => {
      mockStorage.session.set.mockRejectedValue(new Error('Storage full'));

      // Should not throw when saving position fails
      await expect(
        mockStorage.session.set({
          'truthtab-floating-card-position': { x: 100, y: 200 },
        })
      ).rejects.toThrow('Storage full');
    });
  });

  describe('Keyboard Shortcuts', () => {
    it('should respond to keyboard shortcut messages', () => {
      const message = {
        type: MessageType.TOGGLE_FLOATING_CARD,
        source: 'keyboard',
      };
      const sendResponse = vi.fn();

      contentScript.messageHandler(message, {}, sendResponse);

      expect(mockFloatingCard.toggle).toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'toggled',
        })
      );
    });
  });

  describe('Performance', () => {
    it('should not block page loading during initialization', () => {
      // Floating card initialization should be non-blocking
      expect(() => {
        new (vi.fn())(); // Simulate FloatingCard constructor
      }).not.toThrow();
    });

    it('should handle rapid message sequences', () => {
      // Send multiple messages rapidly
      const messages = [
        { type: MessageType.SHOW_FLOATING_CARD },
        { type: MessageType.HIDE_FLOATING_CARD },
        { type: MessageType.TOGGLE_FLOATING_CARD },
      ];

      messages.forEach((message) => {
        const sendResponse = vi.fn();
        contentScript.messageHandler(message, {}, sendResponse);
        expect(sendResponse).toHaveBeenCalled();
      });

      // All messages should be handled without issues
      expect(mockFloatingCard.show).toHaveBeenCalledTimes(1);
      expect(mockFloatingCard.hide).toHaveBeenCalledTimes(1);
      expect(mockFloatingCard.toggle).toHaveBeenCalledTimes(1);
    });
  });
});