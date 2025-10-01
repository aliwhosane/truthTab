import { Logger } from '@/shared/logger';
import { MessageType, FactCheckResult } from '@/shared/types';
import { CardHeader } from './CardHeader';
import { PositionManager } from './PositionManager';
import { VerificationResults } from './VerificationResults';
import { SettingsPanel } from '@/components/SettingsPanel';

export interface FloatingCardPosition {
  x: number;
  y: number;
}

export interface FloatingCardState {
  isVisible: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  position: FloatingCardPosition;
}

export class FloatingCard {
  private element: HTMLElement;
  private logger: Logger;
  private state: FloatingCardState;
  private cardHeader: CardHeader;
  private positionManager: PositionManager;
  private verificationResults: VerificationResults;
  private settingsPanel: SettingsPanel;
  private dragHandle: HTMLElement | null = null;
  private isDragging: boolean = false;
  private dragOffset: { x: number; y: number } = { x: 0, y: 0 };

  // Performance optimization components
  private memoryProfiler: any = null;
  private performanceDashboard: any = null;
  private gracefulErrorHandler: any = null;

  // Performance metrics and caching
  private renderCache = new Map<string, HTMLElement>();
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private lastRenderTime = 0;
  private readonly RENDER_THROTTLE_MS = 16; // 60fps

  constructor() {
    this.logger = new Logger('FloatingCard');
    this.positionManager = new PositionManager();

    this.state = {
      isVisible: false,
      isMinimized: false,
      isMaximized: false,
      position: { x: 50, y: 50 }
    };

    this.initializePerformanceComponents();
    this.element = this.createCardElement();
    this.cardHeader = new CardHeader(this.handleHeaderAction.bind(this));
    this.verificationResults = new VerificationResults();
    this.settingsPanel = new SettingsPanel();
    this.injectStyles();
    this.setupEventListeners();
    this.setupExtensionMessaging();
    this.initializePosition();
    this.setupVerificationResults();
    this.setupPerformanceObservers();

    this.logger.info('FloatingCard component initialized');
  }

  private initializePerformanceComponents(): void {
    try {
      if (typeof window !== 'undefined' && (window as any).truthTabPerformance) {
        this.memoryProfiler = (window as any).truthTabPerformance.memoryProfiler;
        this.performanceDashboard = (window as any).truthTabPerformance.dashboard;
        this.gracefulErrorHandler = (window as any).truthTabPerformance.gracefulErrorHandler;
        this.logger.debug('Performance components initialized');
      }
    } catch (error) {
      this.logger.warn('Failed to initialize performance components', { error });
    }
  }

  private setupPerformanceObservers(): void {
    try {
      // Setup resize observer for responsive performance tracking
      if ('ResizeObserver' in window) {
        this.resizeObserver = new ResizeObserver(this.handleResize.bind(this));
        this.resizeObserver.observe(this.element);
      }

      // Setup intersection observer for visibility tracking
      if ('IntersectionObserver' in window) {
        this.intersectionObserver = new IntersectionObserver(
          this.handleVisibilityChange.bind(this),
          { threshold: 0.1 }
        );
        this.intersectionObserver.observe(this.element);
      }
    } catch (error) {
      this.logger.warn('Failed to setup performance observers', { error });
    }
  }

  private handleResize(entries: ResizeObserverEntry[]): void {
    if (this.memoryProfiler) {
      try {
        for (const entry of entries) {
          this.memoryProfiler.trackOperation({
            component: 'FloatingCard',
            operation: 'resize',
            duration: performance.now(),
            metadata: {
              width: entry.contentRect.width,
              height: entry.contentRect.height
            }
          });
        }
      } catch (error) {
        // Silently fail performance tracking
      }
    }
  }

  private handleVisibilityChange(entries: IntersectionObserverEntry[]): void {
    if (this.memoryProfiler) {
      try {
        for (const entry of entries) {
          this.memoryProfiler.trackOperation({
            component: 'FloatingCard',
            operation: 'visibility_change',
            duration: performance.now(),
            metadata: {
              isVisible: entry.isIntersecting,
              intersectionRatio: entry.intersectionRatio
            }
          });
        }
      } catch (error) {
        // Silently fail performance tracking
      }
    }
  }

  private createCardElement(): HTMLElement {
    const card = document.createElement('div');
    card.className = 'truthtab-floating-card';
    card.innerHTML = this.getCardTemplate();

    // Apply initial positioning and styling
    this.applyInitialStyles(card);

    // Inject into DOM
    document.body.appendChild(card);

    return card;
  }

  private getCardTemplate(): string {
    return `
      <div class="truthtab-card-header" data-drag-handle="true">
        <div class="truthtab-card-title">
          <span class="truthtab-logo">🔍</span>
          <span class="truthtab-title-text">TruthTab</span>
        </div>
        <div class="truthtab-card-controls">
          <button class="truthtab-btn truthtab-btn-settings" aria-label="Settings" data-action="settings">
            <span class="truthtab-icon">⚙️</span>
          </button>
          <button class="truthtab-btn truthtab-btn-minimize" aria-label="Minimize" data-action="minimize">
            <span class="truthtab-icon">−</span>
          </button>
          <button class="truthtab-btn truthtab-btn-maximize" aria-label="Maximize" data-action="maximize">
            <span class="truthtab-icon">□</span>
          </button>
          <button class="truthtab-btn truthtab-btn-close" aria-label="Close" data-action="close">
            <span class="truthtab-icon">×</span>
          </button>
        </div>
      </div>
      <div class="truthtab-card-content">
        <!-- Verification results will be injected here -->
      </div>
    `;
  }

  private applyInitialStyles(card: HTMLElement): void {
    card.style.cssText = `
      position: fixed;
      top: ${this.state.position.y}px;
      left: ${this.state.position.x}px;
      width: 320px;
      min-height: 200px;
      max-height: 600px;
      background: white;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.08);
      border: 1px solid rgba(0, 0, 0, 0.08);
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      line-height: 1.4;
      color: #333;
      display: none;
      resize: none;
      overflow: hidden;
    `;
  }

  private injectStyles(): void {
    const styleId = 'truthtab-floating-card-styles';

    // Don't inject styles if already present
    if (document.getElementById(styleId)) {
      return;
    }

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .truthtab-floating-card * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      .truthtab-card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 16px;
        background: linear-gradient(135deg, #1a73e8 0%, #4285f4 100%);
        color: white;
        border-radius: 12px 12px 0 0;
        cursor: move;
        user-select: none;
      }

      .truthtab-card-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
        font-size: 16px;
      }

      .truthtab-logo {
        font-size: 18px;
      }

      .truthtab-card-controls {
        display: flex;
        gap: 4px;
      }

      .truthtab-btn {
        width: 24px;
        height: 24px;
        border: none;
        border-radius: 4px;
        background: rgba(255, 255, 255, 0.2);
        color: white;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        font-weight: bold;
        transition: background-color 0.2s ease;
      }

      .truthtab-btn:hover {
        background: rgba(255, 255, 255, 0.3);
      }

      .truthtab-btn:active {
        background: rgba(255, 255, 255, 0.4);
      }

      .truthtab-btn-close:hover {
        background: #ea4335;
      }

      .truthtab-card-content {
        padding: 20px;
        background: white;
        border-radius: 0 0 12px 12px;
        max-height: 500px;
        overflow-y: auto;
      }

      .truthtab-placeholder {
        text-align: center;
        color: #666;
      }

      .truthtab-placeholder-subtitle {
        font-size: 12px;
        margin-top: 8px;
        color: #999;
      }

      /* Responsive design */
      @media (max-width: 480px) {
        .truthtab-floating-card {
          width: calc(100vw - 40px) !important;
          max-width: 280px !important;
          max-height: 60vh !important;
        }

        .truthtab-card-header {
          padding: 8px 12px;
        }

        .truthtab-card-title {
          font-size: 14px;
        }

        .truthtab-card-content {
          padding: 12px;
          font-size: 13px;
        }

        .truthtab-btn {
          width: 20px;
          height: 20px;
          font-size: 12px;
        }
      }

      @media (max-width: 360px) {
        .truthtab-floating-card {
          width: calc(100vw - 20px) !important;
          max-width: 260px !important;
        }
      }

      /* Tablet adjustments */
      @media (min-width: 481px) and (max-width: 768px) {
        .truthtab-floating-card {
          width: 300px !important;
          max-height: 500px !important;
        }
      }

      /* Minimized state */
      .truthtab-floating-card.truthtab-minimized .truthtab-card-content {
        display: none;
      }

      .truthtab-floating-card.truthtab-minimized {
        min-height: auto;
        height: auto !important;
      }

      /* Maximized state */
      .truthtab-floating-card.truthtab-maximized {
        width: min(600px, 90vw) !important;
        max-height: 80vh !important;
        min-height: 300px;
      }

      @media (max-width: 768px) {
        .truthtab-floating-card.truthtab-maximized {
          width: 95vw !important;
          max-height: 75vh !important;
          top: 5vh !important;
          left: 2.5vw !important;
        }
      }

      @media (max-width: 480px) {
        .truthtab-floating-card.truthtab-maximized {
          width: 98vw !important;
          max-height: 70vh !important;
          top: 10vh !important;
          left: 1vw !important;
        }
      }

      /* High DPI displays */
      @media (-webkit-min-device-pixel-ratio: 2), (min-resolution: 192dpi) {
        .truthtab-floating-card {
          border-width: 0.5px;
        }

        .truthtab-btn {
          border-radius: 3px;
        }
      }

      /* Dark mode support */
      @media (prefers-color-scheme: dark) {
        .truthtab-floating-card {
          background: #2d2d2d;
          border-color: #444;
          color: #e0e0e0;
        }

        .truthtab-card-content {
          background: #2d2d2d;
        }

        .truthtab-placeholder {
          color: #b0b0b0;
        }

        .truthtab-placeholder-subtitle {
          color: #888;
        }
      }

      /* Reduced motion support */
      @media (prefers-reduced-motion: reduce) {
        .truthtab-floating-card * {
          transition: none !important;
          animation: none !important;
        }
      }
    `;

    document.head.appendChild(style);
  }

  private setupEventListeners(): void {
    // Drag functionality
    this.dragHandle = this.element.querySelector('[data-drag-handle]');
    if (this.dragHandle) {
      this.dragHandle.addEventListener('mousedown', this.handleDragStart.bind(this));
    }

    // Control button functionality
    const controls = this.element.querySelectorAll('[data-action]');
    controls.forEach(control => {
      control.addEventListener('click', this.handleControlClick.bind(this));
    });

    // Global mouse events for dragging
    document.addEventListener('mousemove', this.handleDragMove.bind(this));
    document.addEventListener('mouseup', this.handleDragEnd.bind(this));

    // Handle viewport resize
    window.addEventListener('resize', this.handleViewportResize.bind(this));

    // Prevent dragging when interacting with content
    const content = this.element.querySelector('.truthtab-card-content');
    if (content) {
      content.addEventListener('mousedown', (e) => e.stopPropagation());
    }
  }

  private async initializePosition(): Promise<void> {
    try {
      // Try to get stored position first
      const storedPosition = await this.positionManager.getStoredPosition();

      if (storedPosition) {
        this.setPosition(storedPosition);
      } else {
        // Use smart positioning for new instances
        const smartPosition = this.positionManager.getSmartPosition(320, 200);
        this.setPosition(smartPosition);
      }
    } catch (error) {
      this.logger.warn('Failed to initialize position, using default:', error);
      const defaultPosition = this.positionManager.getDefaultPosition();
      this.setPosition(defaultPosition);
    }
  }

  private setupExtensionMessaging(): void {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message.type === MessageType.TOGGLE_FLOATING_CARD) {
        this.toggle();
        sendResponse({ status: 'toggled', visible: this.state.isVisible });
      } else if (message.type === MessageType.FACT_CHECK_REQUEST) {
        this.handleFactCheckRequest(message.data);
        sendResponse({ status: 'processing' });
      } else if (message.type === MessageType.FACT_CHECK_COMPLETE) {
        this.handleFactCheckComplete(message.data);
        sendResponse({ status: 'displayed' });
      }
      return true;
    });
  }

  private setupVerificationResults(): void {
    const contentElement = this.element.querySelector('.truthtab-card-content');
    if (contentElement) {
      contentElement.appendChild(this.verificationResults.getElement());
    }

    // Listen for retry events from verification results
    this.verificationResults.getElement().addEventListener('truthtab:retry-verification', (event: Event) => {
      const customEvent = event as CustomEvent;
      this.logger.debug('Retry verification requested:', customEvent.detail);

      // Handle different types of retry requests
      if (customEvent.detail.isBreakingNewsRetry) {
        this.logger.debug('Breaking news re-verification requested');
        // For breaking news, re-verify the original text
        chrome.runtime.sendMessage({
          type: MessageType.FACT_CHECK_REQUEST,
          data: {
            retry: true,
            isBreakingNewsRetry: true,
            text: customEvent.detail.originalText,
            timestamp: Date.now(),
            ...customEvent.detail
          }
        });
      } else {
        // Standard retry request
        chrome.runtime.sendMessage({
          type: MessageType.FACT_CHECK_REQUEST,
          data: { retry: true, ...customEvent.detail }
        });
      }
    });
  }

  private handleFactCheckRequest(data: any): void {
    this.logger.debug('Fact check request received:', data);

    // Show the card if it's hidden
    if (!this.state.isVisible) {
      this.show();
    }

    // Show loading state
    this.verificationResults.showLoading();
  }

  private handleFactCheckComplete(data: FactCheckResult | { error: string }): void {
    this.logger.debug('Fact check complete:', data);

    // Check if it's an error response
    if ('error' in data) {
      this.verificationResults.showError(data.error);
    } else {
      // It's a successful verification result
      this.verificationResults.showResult(data);
    }
  }

  // Public methods to control verification results display
  public showVerificationLoading(): void {
    this.verificationResults.showLoading();
    if (!this.state.isVisible) {
      this.show();
    }
  }

  public showVerificationResult(result: FactCheckResult): void {
    this.verificationResults.showResult(result);
    if (!this.state.isVisible) {
      this.show();
    }
  }

  public showVerificationError(message: string): void {
    this.verificationResults.showError(message);
    if (!this.state.isVisible) {
      this.show();
    }
  }

  public resetVerificationDisplay(): void {
    this.verificationResults.showDefault();
  }

  private handleDragStart(e: MouseEvent): void {
    if (this.state.isMaximized) return; // Don't allow dragging when maximized

    this.isDragging = true;
    const rect = this.element.getBoundingClientRect();
    this.dragOffset = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };

    this.element.style.cursor = 'grabbing';
    this.element.style.userSelect = 'none';

    e.preventDefault();
  }

  private handleDragMove(e: MouseEvent): void {
    if (!this.isDragging) return;

    // Throttle drag operations for better performance
    const now = Date.now();
    if (now - this.lastRenderTime < this.RENDER_THROTTLE_MS) {
      return;
    }
    this.lastRenderTime = now;

    const x = e.clientX - this.dragOffset.x;
    const y = e.clientY - this.dragOffset.y;

    // Use position manager for viewport constraints
    const constraints = this.positionManager.getViewportConstraints(
      this.element.offsetWidth,
      this.element.offsetHeight
    );

    const constrainedPosition = this.positionManager.constrainToViewport({ x, y }, constraints);
    this.setPosition(constrainedPosition);

    // Track drag performance
    if (this.memoryProfiler) {
      try {
        this.memoryProfiler.trackOperation({
          component: 'FloatingCard',
          operation: 'drag_move',
          duration: performance.now() - now,
          metadata: { position: constrainedPosition }
        });
      } catch (error) {
        // Silently fail performance tracking
      }
    }
  }

  private async handleDragEnd(): Promise<void> {
    if (!this.isDragging) return;

    this.isDragging = false;
    this.element.style.cursor = '';
    this.element.style.userSelect = '';

    // Apply edge snapping
    const constraints = this.positionManager.getViewportConstraints(
      this.element.offsetWidth,
      this.element.offsetHeight
    );

    const snappedPosition = this.positionManager.snapToEdges(
      this.state.position,
      constraints,
      30 // Snap threshold
    );

    if (snappedPosition.x !== this.state.position.x || snappedPosition.y !== this.state.position.y) {
      this.setPosition(snappedPosition);
    }

    // Save position for session persistence
    await this.positionManager.savePosition(this.state.position);
  }

  private handleViewportResize(): void {
    // Update responsive dimensions
    const responsiveDimensions = this.positionManager.getResponsiveCardDimensions();

    if (!this.state.isMaximized) {
      // Update card width for responsive design
      this.element.style.width = `${responsiveDimensions.width}px`;
      this.element.style.maxHeight = `${responsiveDimensions.height}px`;

      // Adjust position for new dimensions
      const adjustedPosition = this.positionManager.handleViewportResize(
        this.state.position,
        responsiveDimensions.width,
        responsiveDimensions.height
      );

      if (adjustedPosition.x !== this.state.position.x || adjustedPosition.y !== this.state.position.y) {
        this.setPosition(adjustedPosition);
        // Save the adjusted position
        this.positionManager.savePosition(adjustedPosition);
      }
    }

    // Update mobile-specific behaviors
    if (this.positionManager.isMobileViewport()) {
      this.element.style.fontSize = '13px';
      // Disable dragging on very small screens for better touch interaction
      if (window.innerWidth <= 360) {
        this.cardHeader.setDraggable(false);
      }
    } else {
      this.element.style.fontSize = '14px';
      if (!this.state.isMaximized) {
        this.cardHeader.setDraggable(true);
      }
    }

    this.logger.debug('Viewport resize handled, responsive adjustments applied');
  }

  private handleControlClick(e: Event): void {
    const target = e.target as HTMLElement;
    const button = target.closest('[data-action]') as HTMLElement;
    if (!button) return;

    const action = button.getAttribute('data-action');
    this.handleHeaderAction(action as 'settings' | 'minimize' | 'maximize' | 'close');
  }

  private handleHeaderAction(action: 'settings' | 'minimize' | 'maximize' | 'close'): void {
    this.logger.debug('Header action triggered:', action);

    switch (action) {
      case 'settings':
        this.openSettings();
        break;
      case 'minimize':
        this.minimize();
        break;
      case 'maximize':
        this.toggleMaximize();
        break;
      case 'close':
        this.hide();
        break;
    }

    // Update visual state indicators
    this.updateVisualState();

    // Save state changes (except close)
    if (action !== 'close') {
      this.positionManager.savePosition(this.state.position);
    }
  }

  public show(): void {
    this.state.isVisible = true;
    this.element.style.display = 'block';
    this.element.setAttribute('aria-hidden', 'false');
    this.updateVisualState();
    this.logger.debug('FloatingCard shown');
  }

  public hide(): void {
    this.state.isVisible = false;
    this.element.style.display = 'none';
    this.element.setAttribute('aria-hidden', 'true');
    this.logger.debug('FloatingCard hidden');
  }

  public toggle(): void {
    if (this.state.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  private updateVisualState(): void {
    // Update minimize button state
    const minimizeBtn = this.element.querySelector('.truthtab-btn-minimize');
    if (minimizeBtn) {
      minimizeBtn.setAttribute('aria-pressed', this.state.isMinimized.toString());
      minimizeBtn.setAttribute('title', this.state.isMinimized ? 'Restore' : 'Minimize');
    }

    // Update maximize button state
    const maximizeBtn = this.element.querySelector('.truthtab-btn-maximize');
    const maximizeIcon = this.element.querySelector('.truthtab-btn-maximize .truthtab-icon');
    if (maximizeBtn && maximizeIcon) {
      maximizeBtn.setAttribute('aria-pressed', this.state.isMaximized.toString());
      maximizeBtn.setAttribute('title', this.state.isMaximized ? 'Restore' : 'Maximize');
      maximizeIcon.textContent = this.state.isMaximized ? '❐' : '□';
    }

    // Update draggable state based on maximized status
    this.cardHeader.setDraggable(!this.state.isMaximized);

    // Update card classes for state styling
    this.element.classList.toggle('truthtab-minimized', this.state.isMinimized);
    this.element.classList.toggle('truthtab-maximized', this.state.isMaximized);
  }

  public minimize(): void {
    this.state.isMinimized = !this.state.isMinimized;
    this.logger.debug('FloatingCard minimized:', this.state.isMinimized);

    // Visual state will be updated by updateVisualState()
  }

  public toggleMaximize(): void {
    this.state.isMaximized = !this.state.isMaximized;

    if (this.state.isMaximized) {
      // Center the card when maximized
      const centerX = (window.innerWidth - 600) / 2;
      const centerY = (window.innerHeight * 0.1);
      this.setPosition({ x: Math.max(0, centerX), y: Math.max(0, centerY) });
    }

    this.logger.debug('FloatingCard maximized:', this.state.isMaximized);

    // Visual state will be updated by updateVisualState()
  }

  public setPosition(position: FloatingCardPosition): void {
    this.state.position = position;
    this.element.style.left = `${position.x}px`;
    this.element.style.top = `${position.y}px`;
  }

  public getPosition(): FloatingCardPosition {
    return { ...this.state.position };
  }

  public getState(): FloatingCardState {
    return { ...this.state };
  }

  private openSettings(): void {
    this.settingsPanel.show();
    this.logger.debug('Settings panel opened');
  }

  public destroy(): void {
    // Clean up verification results component
    if (this.verificationResults) {
      this.verificationResults.destroy();
    }

    // Clean up settings panel
    if (this.settingsPanel) {
      this.settingsPanel.destroy();
    }

    // Clean up performance observers
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
      this.intersectionObserver = null;
    }

    // Clear render cache
    this.renderCache.clear();

    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }

    // Remove injected styles
    const styleElement = document.getElementById('truthtab-floating-card-styles');
    if (styleElement) {
      styleElement.remove();
    }

    this.logger.info('FloatingCard destroyed');
  }
}