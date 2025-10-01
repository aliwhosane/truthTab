import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { FloatingCard } from '@/components/FloatingCard';

// Mock chrome APIs
const mockStorage = {
  session: {
    get: vi.fn(),
    set: vi.fn(),
  },
};

global.chrome = {
  runtime: {
    onMessage: {
      addListener: vi.fn(),
    },
  },
  storage: mockStorage,
} as any;

// Mock DOM methods
Object.defineProperty(document, 'elementsFromPoint', {
  value: vi.fn(() => [document.body]),
  writable: true,
});

describe('FloatingCard', () => {
  let floatingCard: FloatingCard;
  let mockElement: HTMLElement;

  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';

    // Mock window dimensions
    Object.defineProperty(window, 'innerWidth', { value: 1024, writable: true });
    Object.defineProperty(window, 'innerHeight', { value: 768, writable: true });

    // Clear mock calls
    vi.clearAllMocks();

    // Mock storage responses
    mockStorage.session.get.mockResolvedValue({});
    mockStorage.session.set.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (floatingCard) {
      floatingCard.destroy();
    }
  });

  describe('Component Creation', () => {
    it('should create floating card element with correct structure', () => {
      floatingCard = new FloatingCard();

      const cardElement = document.querySelector('.truthtab-floating-card');
      expect(cardElement).toBeTruthy();
      expect(cardElement?.innerHTML).toContain('TruthTab');
      expect(cardElement?.innerHTML).toContain('truthtab-card-header');
      expect(cardElement?.innerHTML).toContain('truthtab-card-content');
    });

    it('should inject styles into document head', () => {
      floatingCard = new FloatingCard();

      const styleElement = document.getElementById('truthtab-floating-card-styles');
      expect(styleElement).toBeTruthy();
      expect(styleElement?.tagName).toBe('STYLE');
    });

    it('should initialize with correct default state', () => {
      floatingCard = new FloatingCard();

      const state = floatingCard.getState();
      expect(state.isVisible).toBe(false);
      expect(state.isMinimized).toBe(false);
      expect(state.isMaximized).toBe(false);
      expect(state.position).toBeDefined();
    });
  });

  describe('Visibility Controls', () => {
    beforeEach(() => {
      floatingCard = new FloatingCard();
    });

    it('should show card when show() is called', () => {
      floatingCard.show();

      const state = floatingCard.getState();
      expect(state.isVisible).toBe(true);

      const cardElement = document.querySelector('.truthtab-floating-card') as HTMLElement;
      expect(cardElement.style.display).toBe('block');
    });

    it('should hide card when hide() is called', () => {
      floatingCard.show();
      floatingCard.hide();

      const state = floatingCard.getState();
      expect(state.isVisible).toBe(false);

      const cardElement = document.querySelector('.truthtab-floating-card') as HTMLElement;
      expect(cardElement.style.display).toBe('none');
    });

    it('should toggle visibility correctly', () => {
      // Initially hidden
      expect(floatingCard.getState().isVisible).toBe(false);

      // Toggle to show
      floatingCard.toggle();
      expect(floatingCard.getState().isVisible).toBe(true);

      // Toggle to hide
      floatingCard.toggle();
      expect(floatingCard.getState().isVisible).toBe(false);
    });
  });

  describe('Card Controls', () => {
    beforeEach(() => {
      floatingCard = new FloatingCard();
      floatingCard.show();
    });

    it('should minimize card when minimize button is clicked', () => {
      const minimizeBtn = document.querySelector('[data-action="minimize"]') as HTMLElement;
      expect(minimizeBtn).toBeTruthy();

      minimizeBtn.click();

      const state = floatingCard.getState();
      expect(state.isMinimized).toBe(true);

      const cardElement = document.querySelector('.truthtab-floating-card');
      expect(cardElement?.classList.contains('truthtab-minimized')).toBe(true);
    });

    it('should maximize card when maximize button is clicked', () => {
      const maximizeBtn = document.querySelector('[data-action="maximize"]') as HTMLElement;
      expect(maximizeBtn).toBeTruthy();

      maximizeBtn.click();

      const state = floatingCard.getState();
      expect(state.isMaximized).toBe(true);

      const cardElement = document.querySelector('.truthtab-floating-card');
      expect(cardElement?.classList.contains('truthtab-maximized')).toBe(true);
    });

    it('should close card when close button is clicked', () => {
      const closeBtn = document.querySelector('[data-action="close"]') as HTMLElement;
      expect(closeBtn).toBeTruthy();

      closeBtn.click();

      const state = floatingCard.getState();
      expect(state.isVisible).toBe(false);
    });

    it('should toggle minimize state correctly', () => {
      // First click minimizes
      floatingCard.minimize();
      expect(floatingCard.getState().isMinimized).toBe(true);

      // Second click restores
      floatingCard.minimize();
      expect(floatingCard.getState().isMinimized).toBe(false);
    });

    it('should toggle maximize state correctly', () => {
      // First click maximizes
      floatingCard.toggleMaximize();
      expect(floatingCard.getState().isMaximized).toBe(true);

      // Second click restores
      floatingCard.toggleMaximize();
      expect(floatingCard.getState().isMaximized).toBe(false);
    });
  });

  describe('Positioning', () => {
    beforeEach(() => {
      floatingCard = new FloatingCard();
    });

    it('should set position correctly', () => {
      const newPosition = { x: 100, y: 200 };
      floatingCard.setPosition(newPosition);

      const position = floatingCard.getPosition();
      expect(position).toEqual(newPosition);

      const cardElement = document.querySelector('.truthtab-floating-card') as HTMLElement;
      expect(cardElement.style.left).toBe('100px');
      expect(cardElement.style.top).toBe('200px');
    });

    it('should get current position', () => {
      const testPosition = { x: 150, y: 250 };
      floatingCard.setPosition(testPosition);

      const position = floatingCard.getPosition();
      expect(position).toEqual(testPosition);
    });
  });

  describe('Responsive Design', () => {
    beforeEach(() => {
      floatingCard = new FloatingCard();
    });

    it('should handle mobile viewport correctly', () => {
      // Simulate mobile viewport
      Object.defineProperty(window, 'innerWidth', { value: 320, writable: true });
      Object.defineProperty(window, 'innerHeight', { value: 568, writable: true });

      // Trigger resize event
      window.dispatchEvent(new Event('resize'));

      const cardElement = document.querySelector('.truthtab-floating-card') as HTMLElement;
      expect(cardElement.style.fontSize).toBe('13px');
    });

    it('should handle tablet viewport correctly', () => {
      // Simulate tablet viewport
      Object.defineProperty(window, 'innerWidth', { value: 768, writable: true });
      Object.defineProperty(window, 'innerHeight', { value: 1024, writable: true });

      // Trigger resize event
      window.dispatchEvent(new Event('resize'));

      // Should maintain normal desktop styling
      const cardElement = document.querySelector('.truthtab-floating-card') as HTMLElement;
      expect(cardElement.style.fontSize).toBe('14px');
    });
  });

  describe('Chrome Extension Integration', () => {
    beforeEach(() => {
      floatingCard = new FloatingCard();
    });

    it('should register message listener for toggle commands', () => {
      expect(chrome.runtime.onMessage.addListener).toHaveBeenCalled();
    });

    it('should save position to session storage', async () => {
      const testPosition = { x: 100, y: 200 };
      floatingCard.setPosition(testPosition);

      // Simulate drag end to trigger position save
      const dragHandle = document.querySelector('[data-drag-handle]') as HTMLElement;

      // Simulate drag sequence
      const mouseDownEvent = new MouseEvent('mousedown', { clientX: 110, clientY: 210 });
      const mouseMoveEvent = new MouseEvent('mousemove', { clientX: 120, clientY: 220 });
      const mouseUpEvent = new MouseEvent('mouseup');

      dragHandle.dispatchEvent(mouseDownEvent);
      document.dispatchEvent(mouseMoveEvent);
      document.dispatchEvent(mouseUpEvent);

      // Wait for async position save
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockStorage.session.set).toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    beforeEach(() => {
      floatingCard = new FloatingCard();
      floatingCard.show();
    });

    it('should have proper ARIA attributes', () => {
      const cardElement = document.querySelector('.truthtab-floating-card');
      expect(cardElement?.getAttribute('aria-hidden')).toBe('false');
    });

    it('should update ARIA attributes when hidden', () => {
      floatingCard.hide();

      const cardElement = document.querySelector('.truthtab-floating-card');
      expect(cardElement?.getAttribute('aria-hidden')).toBe('true');
    });

    it('should have proper button labels', () => {
      const minimizeBtn = document.querySelector('[data-action="minimize"]');
      const maximizeBtn = document.querySelector('[data-action="maximize"]');
      const closeBtn = document.querySelector('[data-action="close"]');

      expect(minimizeBtn?.getAttribute('aria-label')).toBe('Minimize');
      expect(maximizeBtn?.getAttribute('aria-label')).toBe('Maximize');
      expect(closeBtn?.getAttribute('aria-label')).toBe('Close');
    });
  });

  describe('Error Handling', () => {
    it('should handle storage errors gracefully', async () => {
      // Mock storage failure
      mockStorage.session.get.mockRejectedValue(new Error('Storage error'));

      // Should not throw during initialization
      expect(() => {
        floatingCard = new FloatingCard();
      }).not.toThrow();
    });

    it('should handle missing DOM elements gracefully', () => {
      floatingCard = new FloatingCard();

      // Remove card element to simulate DOM error
      const cardElement = document.querySelector('.truthtab-floating-card');
      cardElement?.remove();

      // Should not throw when calling methods
      expect(() => floatingCard.show()).not.toThrow();
      expect(() => floatingCard.hide()).not.toThrow();
    });
  });

  describe('Cleanup', () => {
    it('should clean up properly when destroyed', () => {
      floatingCard = new FloatingCard();

      const cardElement = document.querySelector('.truthtab-floating-card');
      const styleElement = document.getElementById('truthtab-floating-card-styles');

      expect(cardElement).toBeTruthy();
      expect(styleElement).toBeTruthy();

      floatingCard.destroy();

      const cardAfterDestroy = document.querySelector('.truthtab-floating-card');
      const styleAfterDestroy = document.getElementById('truthtab-floating-card-styles');

      expect(cardAfterDestroy).toBeNull();
      expect(styleAfterDestroy).toBeNull();
    });
  });
});