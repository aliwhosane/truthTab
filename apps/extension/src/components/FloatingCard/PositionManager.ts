import { Logger } from '@/shared/logger';

export interface Position {
  x: number;
  y: number;
}

export interface ViewportConstraints {
  width: number;
  height: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export class PositionManager {
  private logger: Logger;
  private storageKey = 'truthtab-floating-card-position';

  constructor() {
    this.logger = new Logger('PositionManager');
  }

  public getDefaultPosition(): Position {
    // Default to top-right corner with some margin
    const margin = 20;
    return {
      x: window.innerWidth - 320 - margin,
      y: margin
    };
  }

  public async getStoredPosition(): Promise<Position | null> {
    try {
      const result = await chrome.storage.session.get(this.storageKey);
      const stored = result[this.storageKey];

      if (stored && typeof stored.x === 'number' && typeof stored.y === 'number') {
        // Validate that stored position is still within current viewport
        const constraints = this.getViewportConstraints(320, 200); // Default card size
        const validatedPosition = this.constrainToViewport(stored, constraints);

        this.logger.debug('Retrieved stored position:', validatedPosition);
        return validatedPosition;
      }
    } catch (error) {
      this.logger.warn('Failed to retrieve stored position:', error);
    }

    return null;
  }

  public async savePosition(position: Position): Promise<void> {
    try {
      await chrome.storage.session.set({
        [this.storageKey]: {
          x: Math.round(position.x),
          y: Math.round(position.y),
          timestamp: Date.now()
        }
      });

      this.logger.debug('Position saved:', position);
    } catch (error) {
      this.logger.warn('Failed to save position:', error);
    }
  }

  public getViewportConstraints(cardWidth: number, cardHeight: number): ViewportConstraints {
    const margin = 10; // Minimum margin from edges

    return {
      width: window.innerWidth,
      height: window.innerHeight,
      minX: margin,
      minY: margin,
      maxX: Math.max(margin, window.innerWidth - cardWidth - margin),
      maxY: Math.max(margin, window.innerHeight - cardHeight - margin)
    };
  }

  public constrainToViewport(position: Position, constraints: ViewportConstraints): Position {
    return {
      x: Math.max(constraints.minX, Math.min(position.x, constraints.maxX)),
      y: Math.max(constraints.minY, Math.min(position.y, constraints.maxY))
    };
  }

  public snapToEdges(position: Position, constraints: ViewportConstraints, threshold: number = 20): Position {
    let { x, y } = position;

    // Snap to left edge
    if (x <= threshold) {
      x = constraints.minX;
    }
    // Snap to right edge
    else if (x >= constraints.maxX - threshold) {
      x = constraints.maxX;
    }

    // Snap to top edge
    if (y <= threshold) {
      y = constraints.minY;
    }
    // Snap to bottom edge
    else if (y >= constraints.maxY - threshold) {
      y = constraints.maxY;
    }

    return { x, y };
  }

  public getSmartPosition(cardWidth: number, cardHeight: number): Position {
    const constraints = this.getViewportConstraints(cardWidth, cardHeight);

    // Try different smart positions based on available space
    const positions = [
      // Top-right corner
      { x: constraints.maxX, y: constraints.minY },
      // Top-left corner
      { x: constraints.minX, y: constraints.minY },
      // Bottom-right corner
      { x: constraints.maxX, y: constraints.maxY },
      // Bottom-left corner
      { x: constraints.minX, y: constraints.maxY },
      // Center
      {
        x: (constraints.width - cardWidth) / 2,
        y: (constraints.height - cardHeight) / 2
      }
    ];

    // Return the first position that doesn't overlap with critical page elements
    for (const pos of positions) {
      const constrainedPos = this.constrainToViewport(pos, constraints);
      if (this.isPositionClearOfObstructions(constrainedPos, cardWidth, cardHeight)) {
        return constrainedPos;
      }
    }

    // Fallback to default position
    return this.getDefaultPosition();
  }

  private isPositionClearOfObstructions(position: Position, width: number, height: number): boolean {
    // Check if position would overlap with critical page elements

    // Check for overlapping elements with high z-index
    const elements = document.elementsFromPoint(
      position.x + width / 2,
      position.y + height / 2
    );

    for (const element of elements) {
      if (element !== document.body && element !== document.documentElement) {
        const style = window.getComputedStyle(element);
        const zIndex = parseInt(style.zIndex || '0');

        // If element has high z-index, consider it an obstruction
        if (zIndex > 1000000) {
          return false;
        }
      }
    }

    return true;
  }

  public handleViewportResize(currentPosition: Position, cardWidth: number, cardHeight: number): Position {
    const constraints = this.getViewportConstraints(cardWidth, cardHeight);
    let adjustedPosition = this.constrainToViewport(currentPosition, constraints);

    // Handle responsive breakpoints
    const isMobile = window.innerWidth <= 480;
    const isTablet = window.innerWidth > 480 && window.innerWidth <= 768;

    if (isMobile) {
      // On mobile, position card at top with margin
      adjustedPosition = {
        x: Math.max(10, Math.min(adjustedPosition.x, window.innerWidth - cardWidth - 10)),
        y: Math.max(10, Math.min(adjustedPosition.y, 80)) // Keep near top on mobile
      };
    } else if (isTablet) {
      // On tablet, ensure card doesn't go too far from edges
      adjustedPosition = {
        x: Math.max(20, Math.min(adjustedPosition.x, window.innerWidth - cardWidth - 20)),
        y: Math.max(20, adjustedPosition.y)
      };
    }

    this.logger.debug('Viewport resized, adjusted position:', adjustedPosition);
    return adjustedPosition;
  }

  public getResponsiveCardDimensions(): { width: number; height: number } {
    const isMobile = window.innerWidth <= 480;
    const isTablet = window.innerWidth > 480 && window.innerWidth <= 768;

    if (isMobile) {
      return {
        width: Math.min(280, window.innerWidth - 40),
        height: Math.min(400, window.innerHeight * 0.6)
      };
    } else if (isTablet) {
      return {
        width: 300,
        height: Math.min(500, window.innerHeight * 0.8)
      };
    } else {
      return {
        width: 320,
        height: 600
      };
    }
  }

  public isMobileViewport(): boolean {
    return window.innerWidth <= 480;
  }

  public isTabletViewport(): boolean {
    return window.innerWidth > 480 && window.innerWidth <= 768;
  }
}