import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PositionManager } from '@/components/FloatingCard/PositionManager';

// Mock chrome APIs
const mockStorage = {
  session: {
    get: vi.fn(),
    set: vi.fn(),
  },
};

global.chrome = {
  storage: mockStorage,
} as any;

// Mock DOM methods
Object.defineProperty(document, 'elementsFromPoint', {
  value: vi.fn(() => [document.body]),
  writable: true,
});

describe('PositionManager', () => {
  let positionManager: PositionManager;

  beforeEach(() => {
    positionManager = new PositionManager();

    // Mock window dimensions
    Object.defineProperty(window, 'innerWidth', { value: 1024, writable: true });
    Object.defineProperty(window, 'innerHeight', { value: 768, writable: true });

    // Clear mock calls
    vi.clearAllMocks();

    // Mock storage responses
    mockStorage.session.get.mockResolvedValue({});
    mockStorage.session.set.mockResolvedValue(undefined);
  });

  describe('Default Positioning', () => {
    it('should provide default position in top-right corner', () => {
      const defaultPosition = positionManager.getDefaultPosition();

      expect(defaultPosition.x).toBe(1024 - 320 - 20); // window width - card width - margin
      expect(defaultPosition.y).toBe(20); // margin
    });

    it('should adjust default position for different window sizes', () => {
      Object.defineProperty(window, 'innerWidth', { value: 800, writable: true });

      const defaultPosition = positionManager.getDefaultPosition();

      expect(defaultPosition.x).toBe(800 - 320 - 20);
      expect(defaultPosition.y).toBe(20);
    });
  });

  describe('Viewport Constraints', () => {
    it('should calculate correct viewport constraints', () => {
      const constraints = positionManager.getViewportConstraints(320, 200);

      expect(constraints.width).toBe(1024);
      expect(constraints.height).toBe(768);
      expect(constraints.minX).toBe(10);
      expect(constraints.minY).toBe(10);
      expect(constraints.maxX).toBe(1024 - 320 - 10);
      expect(constraints.maxY).toBe(768 - 200 - 10);
    });

    it('should handle small viewports correctly', () => {
      Object.defineProperty(window, 'innerWidth', { value: 400, writable: true });
      Object.defineProperty(window, 'innerHeight', { value: 300, writable: true });

      const constraints = positionManager.getViewportConstraints(320, 200);

      expect(constraints.maxX).toBe(Math.max(10, 400 - 320 - 10));
      expect(constraints.maxY).toBe(Math.max(10, 300 - 200 - 10));
    });
  });

  describe('Position Constraining', () => {
    it('should constrain position within viewport bounds', () => {
      const constraints = positionManager.getViewportConstraints(320, 200);

      // Test position outside bounds
      const position = { x: -50, y: -30 };
      const constrained = positionManager.constrainToViewport(position, constraints);

      expect(constrained.x).toBe(constraints.minX);
      expect(constrained.y).toBe(constraints.minY);
    });

    it('should constrain position to maximum bounds', () => {
      const constraints = positionManager.getViewportConstraints(320, 200);

      // Test position outside maximum bounds
      const position = { x: 2000, y: 1500 };
      const constrained = positionManager.constrainToViewport(position, constraints);

      expect(constrained.x).toBe(constraints.maxX);
      expect(constrained.y).toBe(constraints.maxY);
    });

    it('should not modify valid positions', () => {
      const constraints = positionManager.getViewportConstraints(320, 200);

      // Test valid position
      const position = { x: 100, y: 150 };
      const constrained = positionManager.constrainToViewport(position, constraints);

      expect(constrained).toEqual(position);
    });
  });

  describe('Edge Snapping', () => {
    it('should snap to left edge when close', () => {
      const constraints = positionManager.getViewportConstraints(320, 200);
      const position = { x: 15, y: 100 }; // Close to left edge
      const snapped = positionManager.snapToEdges(position, constraints, 20);

      expect(snapped.x).toBe(constraints.minX);
      expect(snapped.y).toBe(position.y); // Y should not change
    });

    it('should snap to right edge when close', () => {
      const constraints = positionManager.getViewportConstraints(320, 200);
      const position = { x: constraints.maxX - 15, y: 100 }; // Close to right edge
      const snapped = positionManager.snapToEdges(position, constraints, 20);

      expect(snapped.x).toBe(constraints.maxX);
      expect(snapped.y).toBe(position.y);
    });

    it('should snap to top edge when close', () => {
      const constraints = positionManager.getViewportConstraints(320, 200);
      const position = { x: 100, y: 15 }; // Close to top edge
      const snapped = positionManager.snapToEdges(position, constraints, 20);

      expect(snapped.x).toBe(position.x);
      expect(snapped.y).toBe(constraints.minY);
    });

    it('should snap to bottom edge when close', () => {
      const constraints = positionManager.getViewportConstraints(320, 200);
      const position = { x: 100, y: constraints.maxY - 15 }; // Close to bottom edge
      const snapped = positionManager.snapToEdges(position, constraints, 20);

      expect(snapped.x).toBe(position.x);
      expect(snapped.y).toBe(constraints.maxY);
    });

    it('should not snap when position is not close to edges', () => {
      const constraints = positionManager.getViewportConstraints(320, 200);
      const position = { x: 100, y: 100 }; // Not close to any edge
      const snapped = positionManager.snapToEdges(position, constraints, 20);

      expect(snapped).toEqual(position);
    });
  });

  describe('Smart Positioning', () => {
    it('should return a valid smart position', () => {
      const smartPosition = positionManager.getSmartPosition(320, 200);
      const constraints = positionManager.getViewportConstraints(320, 200);

      expect(smartPosition.x).toBeGreaterThanOrEqual(constraints.minX);
      expect(smartPosition.x).toBeLessThanOrEqual(constraints.maxX);
      expect(smartPosition.y).toBeGreaterThanOrEqual(constraints.minY);
      expect(smartPosition.y).toBeLessThanOrEqual(constraints.maxY);
    });

    it('should prefer top-right corner when available', () => {
      const smartPosition = positionManager.getSmartPosition(320, 200);
      const constraints = positionManager.getViewportConstraints(320, 200);

      // Should be top-right corner (default preferred position)
      expect(smartPosition.x).toBe(constraints.maxX);
      expect(smartPosition.y).toBe(constraints.minY);
    });
  });

  describe('Responsive Design', () => {
    it('should detect mobile viewport correctly', () => {
      Object.defineProperty(window, 'innerWidth', { value: 400, writable: true });

      expect(positionManager.isMobileViewport()).toBe(true);
      expect(positionManager.isTabletViewport()).toBe(false);
    });

    it('should detect tablet viewport correctly', () => {
      Object.defineProperty(window, 'innerWidth', { value: 600, writable: true });

      expect(positionManager.isMobileViewport()).toBe(false);
      expect(positionManager.isTabletViewport()).toBe(true);
    });

    it('should detect desktop viewport correctly', () => {
      Object.defineProperty(window, 'innerWidth', { value: 1200, writable: true });

      expect(positionManager.isMobileViewport()).toBe(false);
      expect(positionManager.isTabletViewport()).toBe(false);
    });

    it('should return correct responsive dimensions for mobile', () => {
      Object.defineProperty(window, 'innerWidth', { value: 400, writable: true });
      Object.defineProperty(window, 'innerHeight', { value: 600, writable: true });

      const dimensions = positionManager.getResponsiveCardDimensions();

      expect(dimensions.width).toBe(Math.min(280, 400 - 40));
      expect(dimensions.height).toBe(Math.min(400, 600 * 0.6));
    });

    it('should return correct responsive dimensions for tablet', () => {
      Object.defineProperty(window, 'innerWidth', { value: 700, writable: true });
      Object.defineProperty(window, 'innerHeight', { value: 900, writable: true });

      const dimensions = positionManager.getResponsiveCardDimensions();

      expect(dimensions.width).toBe(300);
      expect(dimensions.height).toBe(Math.min(500, 900 * 0.8));
    });

    it('should return correct responsive dimensions for desktop', () => {
      Object.defineProperty(window, 'innerWidth', { value: 1200, writable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, writable: true });

      const dimensions = positionManager.getResponsiveCardDimensions();

      expect(dimensions.width).toBe(320);
      expect(dimensions.height).toBe(600);
    });
  });

  describe('Viewport Resize Handling', () => {
    it('should adjust position for mobile viewport', () => {
      Object.defineProperty(window, 'innerWidth', { value: 400, writable: true });

      const position = { x: 100, y: 200 };
      const adjusted = positionManager.handleViewportResize(position, 280, 300);

      // Should keep position near top on mobile
      expect(adjusted.y).toBeLessThanOrEqual(80);
      expect(adjusted.x).toBeGreaterThanOrEqual(10);
      expect(adjusted.x).toBeLessThanOrEqual(400 - 280 - 10);
    });

    it('should adjust position for tablet viewport', () => {
      Object.defineProperty(window, 'innerWidth', { value: 700, writable: true });

      const position = { x: 100, y: 200 };
      const adjusted = positionManager.handleViewportResize(position, 300, 400);

      expect(adjusted.x).toBeGreaterThanOrEqual(20);
      expect(adjusted.x).toBeLessThanOrEqual(700 - 300 - 20);
      expect(adjusted.y).toBeGreaterThanOrEqual(20);
    });

    it('should handle edge cases for very small viewports', () => {
      Object.defineProperty(window, 'innerWidth', { value: 300, writable: true });
      Object.defineProperty(window, 'innerHeight', { value: 400, writable: true });

      const position = { x: 500, y: 600 }; // Way outside bounds
      const adjusted = positionManager.handleViewportResize(position, 280, 300);

      expect(adjusted.x).toBeGreaterThanOrEqual(10);
      expect(adjusted.y).toBeGreaterThanOrEqual(10);
    });
  });

  describe('Position Storage', () => {
    it('should save position to session storage', async () => {
      const position = { x: 100, y: 200 };

      await positionManager.savePosition(position);

      expect(mockStorage.session.set).toHaveBeenCalledWith({
        'truthtab-floating-card-position': {
          x: 100,
          y: 200,
          timestamp: expect.any(Number),
        },
      });
    });

    it('should retrieve stored position', async () => {
      const storedPosition = { x: 150, y: 250, timestamp: Date.now() };
      mockStorage.session.get.mockResolvedValue({
        'truthtab-floating-card-position': storedPosition,
      });

      const retrieved = await positionManager.getStoredPosition();

      expect(retrieved).toBeDefined();
      expect(retrieved?.x).toBe(150);
      expect(retrieved?.y).toBe(250);
    });

    it('should return null for invalid stored position', async () => {
      mockStorage.session.get.mockResolvedValue({
        'truthtab-floating-card-position': { invalid: 'data' },
      });

      const retrieved = await positionManager.getStoredPosition();

      expect(retrieved).toBeNull();
    });

    it('should handle storage errors gracefully', async () => {
      mockStorage.session.get.mockRejectedValue(new Error('Storage error'));

      const retrieved = await positionManager.getStoredPosition();

      expect(retrieved).toBeNull();
    });

    it('should validate stored position against current viewport', async () => {
      // Store a position that would be outside current viewport
      const storedPosition = { x: 2000, y: 1500, timestamp: Date.now() };
      mockStorage.session.get.mockResolvedValue({
        'truthtab-floating-card-position': storedPosition,
      });

      const retrieved = await positionManager.getStoredPosition();

      // Should be constrained to current viewport
      expect(retrieved?.x).toBeLessThan(2000);
      expect(retrieved?.y).toBeLessThan(1500);
    });
  });
});