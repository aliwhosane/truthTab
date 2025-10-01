/**
 * TruthTab Fact-Check Mode Manager
 * Handles click-to-select fact-checking mode functionality
 */

import { Logger } from '@/shared/logger';
import { MessageType } from '@/shared/types';
import { DOMUtils } from './dom-utils';

interface FactCheckModeConfig {
  enableVisualIndicators: boolean;
  enableHoverEffects: boolean;
  autoExitTimeout: number; // milliseconds
  clickableElements: string[];
}

interface ModeState {
  isActive: boolean;
  startTime: number | null;
  exitTimer: number | null;
  selectedElement: HTMLElement | null;
}

export class FactCheckModeManager {
  private logger: Logger;
  private config: FactCheckModeConfig;
  private state: ModeState;
  private modeOverlay: HTMLElement | null = null;
  private modeInstructions: HTMLElement | null = null;
  private eventListeners: (() => void)[] = [];

  // Default configuration
  private readonly DEFAULT_CONFIG: FactCheckModeConfig = {
    enableVisualIndicators: true,
    enableHoverEffects: true,
    autoExitTimeout: 300000, // 5 minutes
    clickableElements: [
      'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'li', 'span', 'div', 'blockquote', 'article',
      '[data-factcheckable]'
    ]
  };

  constructor(config?: Partial<FactCheckModeConfig>) {
    this.logger = new Logger('FactCheckModeManager');
    this.config = { ...this.DEFAULT_CONFIG, ...config };
    this.state = {
      isActive: false,
      startTime: null,
      exitTimer: null,
      selectedElement: null
    };
  }

  /**
   * Initialize the fact-check mode manager
   */
  public initialize(): void {
    try {
      this.injectStyles();
      this.setupGlobalEventListeners();
      this.logger.info('FactCheckModeManager initialized');
    } catch (error) {
      this.logger.error('Failed to initialize FactCheckModeManager', { error });
      throw error;
    }
  }

  /**
   * Activate fact-checking mode
   */
  public activateMode(source: string = 'unknown'): void {
    if (this.state.isActive) {
      this.logger.debug('Fact-check mode already active');
      return;
    }

    try {
      this.state.isActive = true;
      this.state.startTime = Date.now();

      this.createModeOverlay();
      this.showModeInstructions();
      this.addTextElementListeners();
      this.updateCursorStyle();
      this.startAutoExitTimer();

      // Notify content script manager
      this.notifyModeChange('activated', source);

      this.logger.info('Fact-check mode activated', { source });

    } catch (error) {
      this.logger.error('Failed to activate fact-check mode', { error });
      this.deactivateMode('error');
    }
  }

  /**
   * Deactivate fact-checking mode
   */
  public deactivateMode(reason: string = 'manual'): void {
    if (!this.state.isActive) {
      this.logger.debug('Fact-check mode already inactive');
      return;
    }

    try {
      this.state.isActive = false;
      const duration = this.state.startTime ? Date.now() - this.state.startTime : 0;

      this.removeModeOverlay();
      this.hideInstructions();
      this.removeTextElementListeners();
      this.resetCursorStyle();
      this.clearAutoExitTimer();
      this.clearSelection();

      // Reset state
      this.state.startTime = null;
      this.state.selectedElement = null;

      // Notify content script manager
      this.notifyModeChange('deactivated', reason);

      this.logger.info('Fact-check mode deactivated', {
        reason,
        duration: Math.round(duration / 1000) + 's'
      });

    } catch (error) {
      this.logger.error('Failed to deactivate fact-check mode', { error });
    }
  }

  /**
   * Toggle fact-checking mode
   */
  public toggleMode(source: string = 'unknown'): boolean {
    if (this.state.isActive) {
      this.deactivateMode('toggle');
      return false;
    } else {
      this.activateMode(source);
      return true;
    }
  }

  /**
   * Check if mode is currently active
   */
  public isActive(): boolean {
    return this.state.isActive;
  }

  /**
   * Get current mode state
   */
  public getState(): ModeState {
    return { ...this.state };
  }

  /**
   * Cleanup and destroy the mode manager
   */
  public destroy(): void {
    try {
      this.deactivateMode('destroy');
      this.removeGlobalEventListeners();
      this.removeStyles();
      this.logger.info('FactCheckModeManager destroyed');
    } catch (error) {
      this.logger.error('Failed to destroy FactCheckModeManager', { error });
    }
  }

  /**
   * Create visual mode overlay
   */
  private createModeOverlay(): void {
    this.removeModeOverlay(); // Remove existing if any

    this.modeOverlay = document.createElement('div');
    this.modeOverlay.className = 'truthtab-fact-check-mode-overlay';
    this.modeOverlay.innerHTML = `
      <div class="truthtab-mode-indicator">
        <span class="truthtab-mode-icon">🔍</span>
        <span class="truthtab-mode-text">Fact-check Mode Active</span>
        <button class="truthtab-mode-exit" title="Exit fact-check mode (Esc)">×</button>
      </div>
    `;

    // Add exit button handler
    const exitButton = this.modeOverlay.querySelector('.truthtab-mode-exit') as HTMLButtonElement;
    if (exitButton) {
      exitButton.addEventListener('click', () => this.deactivateMode('exit-button'));
    }

    document.body.appendChild(this.modeOverlay);
  }

  /**
   * Remove mode overlay
   */
  private removeModeOverlay(): void {
    if (this.modeOverlay) {
      this.modeOverlay.remove();
      this.modeOverlay = null;
    }
  }

  /**
   * Show mode instructions
   */
  private showModeInstructions(): void {
    this.hideInstructions(); // Remove existing if any

    this.modeInstructions = document.createElement('div');
    this.modeInstructions.className = 'truthtab-mode-instructions';
    this.modeInstructions.innerHTML = `
      <div class="truthtab-instructions-content">
        <h4>Fact-Check Mode</h4>
        <p>Click on any text to fact-check it</p>
        <div class="truthtab-instructions-shortcuts">
          <kbd>Esc</kbd> Exit mode
          <kbd>Ctrl+Shift+T</kbd> Toggle mode
        </div>
      </div>
    `;

    document.body.appendChild(this.modeInstructions);

    // Auto-hide after 5 seconds
    setTimeout(() => {
      if (this.modeInstructions && this.state.isActive) {
        this.modeInstructions.style.opacity = '0';
        setTimeout(() => this.hideInstructions(), 300);
      }
    }, 5000);
  }

  /**
   * Hide mode instructions
   */
  private hideInstructions(): void {
    if (this.modeInstructions) {
      this.modeInstructions.remove();
      this.modeInstructions = null;
    }
  }

  /**
   * Add event listeners for text element interactions
   */
  private addTextElementListeners(): void {
    // Click handler for text selection
    const clickHandler = this.handleTextClick.bind(this);
    document.addEventListener('click', clickHandler, true);
    this.eventListeners.push(() => document.removeEventListener('click', clickHandler, true));

    // Hover handler for visual feedback
    if (this.config.enableHoverEffects) {
      const hoverInHandler = this.handleTextHoverIn.bind(this);
      const hoverOutHandler = this.handleTextHoverOut.bind(this);

      document.addEventListener('mouseover', hoverInHandler, true);
      document.addEventListener('mouseout', hoverOutHandler, true);

      this.eventListeners.push(() => {
        document.removeEventListener('mouseover', hoverInHandler, true);
        document.removeEventListener('mouseout', hoverOutHandler, true);
      });
    }
  }

  /**
   * Remove text element event listeners
   */
  private removeTextElementListeners(): void {
    this.eventListeners.forEach(cleanup => cleanup());
    this.eventListeners = [];
  }

  /**
   * Handle text element click
   */
  private handleTextClick = (event: MouseEvent): void => {
    if (!this.state.isActive) return;

    const target = event.target as HTMLElement;

    // Skip if clicking on mode UI elements
    if (target.closest('.truthtab-fact-check-mode-overlay') ||
        target.closest('.truthtab-mode-instructions')) {
      return;
    }

    if (this.isFactCheckableElement(target)) {
      event.preventDefault();
      event.stopPropagation();

      this.selectElementText(target);
      this.triggerFactCheck(target);
    }
  };

  /**
   * Handle text element hover in
   */
  private handleTextHoverIn = (event: MouseEvent): void => {
    if (!this.state.isActive) return;

    const target = event.target as HTMLElement;

    if (this.isFactCheckableElement(target)) {
      target.classList.add('truthtab-fact-check-hoverable');
    }
  };

  /**
   * Handle text element hover out
   */
  private handleTextHoverOut = (event: MouseEvent): void => {
    const target = event.target as HTMLElement;
    target.classList.remove('truthtab-fact-check-hoverable');
  };

  /**
   * Check if element is fact-checkable
   */
  private isFactCheckableElement(element: HTMLElement): boolean {
    // Check if element matches clickable selectors
    const matchesSelector = this.config.clickableElements.some(selector => {
      try {
        return element.matches(selector);
      } catch {
        return false;
      }
    });

    if (!matchesSelector) return false;

    // Check if element has meaningful text content
    const text = DOMUtils.extractTextContent(element).trim();
    return text.length >= 20; // Minimum text length
  }

  /**
   * Select text from element for fact-checking
   */
  private selectElementText(element: HTMLElement): void {
    try {
      const selection = window.getSelection();
      if (!selection) return;

      // Clear existing selection
      selection.removeAllRanges();

      // Create range for element content
      const range = document.createRange();
      range.selectNodeContents(element);

      // Add range to selection
      selection.addRange(range);

      this.state.selectedElement = element;

      // Visual feedback
      element.classList.add('truthtab-selected-for-factcheck');

      this.logger.debug('Text selected for fact-checking', {
        text: DOMUtils.extractTextContent(element).substring(0, 100) + '...',
        tagName: element.tagName
      });

    } catch (error) {
      this.logger.warn('Failed to select element text', { error });
    }
  }

  /**
   * Trigger fact-check for selected element
   */
  private triggerFactCheck(element: HTMLElement): void {
    try {
      const text = DOMUtils.extractTextContent(element);

      if (text.length < 10) {
        this.logger.warn('Selected text too short for fact-checking');
        return;
      }

      // Send fact-check request
      chrome.runtime.sendMessage({
        type: MessageType.FACT_CHECK_TEXT,
        payload: {
          text: text,
          context: {
            sourceUrl: window.location.href,
            title: document.title,
            domain: window.location.hostname,
            element: {
              tagName: element.tagName,
              className: element.className,
              id: element.id
            }
          },
          source: 'fact-check-mode',
          requestId: this.generateRequestId()
        }
      });

      this.logger.info('Fact-check triggered from mode', {
        textLength: text.length,
        element: element.tagName
      });

      // Auto-exit mode after triggering fact-check
      setTimeout(() => {
        if (this.state.isActive) {
          this.deactivateMode('fact-check-completed');
        }
      }, 1000);

    } catch (error) {
      this.logger.error('Failed to trigger fact-check', { error });
    }
  }

  /**
   * Clear current selection
   */
  private clearSelection(): void {
    if (this.state.selectedElement) {
      this.state.selectedElement.classList.remove('truthtab-selected-for-factcheck');
      this.state.selectedElement = null;
    }

    // Clear text selection
    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
    }
  }

  /**
   * Update cursor style for mode
   */
  private updateCursorStyle(): void {
    document.body.classList.add('truthtab-fact-check-mode-active');
  }

  /**
   * Reset cursor style
   */
  private resetCursorStyle(): void {
    document.body.classList.remove('truthtab-fact-check-mode-active');

    // Remove hover classes from all elements
    const hoveredElements = document.querySelectorAll('.truthtab-fact-check-hoverable');
    hoveredElements.forEach(el => el.classList.remove('truthtab-fact-check-hoverable'));
  }

  /**
   * Set up global event listeners (escape key, etc.)
   */
  private setupGlobalEventListeners(): void {
    const escapeHandler = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && this.state.isActive) {
        this.deactivateMode('escape-key');
      }
    };

    document.addEventListener('keydown', escapeHandler);
    this.eventListeners.push(() => document.removeEventListener('keydown', escapeHandler));
  }

  /**
   * Remove global event listeners
   */
  private removeGlobalEventListeners(): void {
    // Cleanup handled by removeTextElementListeners
  }

  /**
   * Start auto-exit timer
   */
  private startAutoExitTimer(): void {
    this.clearAutoExitTimer();

    this.state.exitTimer = window.setTimeout(() => {
      if (this.state.isActive) {
        this.deactivateMode('auto-timeout');
      }
    }, this.config.autoExitTimeout);
  }

  /**
   * Clear auto-exit timer
   */
  private clearAutoExitTimer(): void {
    if (this.state.exitTimer) {
      clearTimeout(this.state.exitTimer);
      this.state.exitTimer = null;
    }
  }

  /**
   * Notify content script manager of mode changes
   */
  private notifyModeChange(action: string, source: string): void {
    try {
      const customEvent = new CustomEvent('truthtab:fact-check-mode-change', {
        detail: {
          action,
          source,
          isActive: this.state.isActive,
          timestamp: Date.now()
        }
      });

      document.dispatchEvent(customEvent);

    } catch (error) {
      this.logger.warn('Failed to notify mode change', { error });
    }
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(): string {
    return `fcm_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Inject CSS styles for fact-check mode
   */
  private injectStyles(): void {
    const styleId = 'truthtab-fact-check-mode-styles';
    if (document.getElementById(styleId)) return;

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      /* Fact-check mode overlay */
      .truthtab-fact-check-mode-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        z-index: 10001;
        pointer-events: none;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }

      .truthtab-mode-indicator {
        display: flex;
        align-items: center;
        gap: 8px;
        background: #1a73e8;
        color: white;
        padding: 8px 16px;
        margin: 12px;
        border-radius: 6px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        font-size: 14px;
        font-weight: 500;
        pointer-events: auto;
        max-width: 300px;
      }

      .truthtab-mode-icon {
        font-size: 16px;
      }

      .truthtab-mode-exit {
        background: none;
        border: none;
        color: white;
        font-size: 18px;
        font-weight: bold;
        cursor: pointer;
        padding: 0;
        margin-left: auto;
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 3px;
      }

      .truthtab-mode-exit:hover {
        background: rgba(255,255,255,0.1);
      }

      /* Mode instructions */
      .truthtab-mode-instructions {
        position: fixed;
        top: 60px;
        left: 12px;
        z-index: 10001;
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        box-shadow: 0 4px 16px rgba(0,0,0,0.15);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        pointer-events: auto;
        transition: opacity 0.3s ease;
      }

      .truthtab-instructions-content {
        padding: 16px;
        max-width: 250px;
      }

      .truthtab-instructions-content h4 {
        margin: 0 0 8px 0;
        font-size: 14px;
        font-weight: 600;
        color: #1a73e8;
      }

      .truthtab-instructions-content p {
        margin: 0 0 12px 0;
        font-size: 13px;
        color: #666;
      }

      .truthtab-instructions-shortcuts {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .truthtab-instructions-shortcuts kbd {
        display: inline-block;
        padding: 2px 6px;
        font-size: 11px;
        background: #f5f5f5;
        border: 1px solid #ccc;
        border-radius: 3px;
        margin-right: 6px;
      }

      /* Fact-check mode cursor */
      .truthtab-fact-check-mode-active {
        cursor: help !important;
      }

      .truthtab-fact-check-mode-active * {
        cursor: help !important;
      }

      /* Hoverable elements */
      .truthtab-fact-check-hoverable {
        background-color: rgba(26, 115, 232, 0.1) !important;
        border-radius: 2px !important;
        cursor: pointer !important;
        transition: background-color 0.2s ease !important;
      }

      .truthtab-fact-check-hoverable:hover {
        background-color: rgba(26, 115, 232, 0.15) !important;
      }

      /* Selected element */
      .truthtab-selected-for-factcheck {
        background-color: rgba(26, 115, 232, 0.2) !important;
        border-radius: 3px !important;
        animation: truthtab-pulse 1s ease-in-out;
      }

      @keyframes truthtab-pulse {
        0%, 100% { background-color: rgba(26, 115, 232, 0.2); }
        50% { background-color: rgba(26, 115, 232, 0.3); }
      }

      /* Override clickable elements in fact-check mode */
      .truthtab-fact-check-mode-active p:hover,
      .truthtab-fact-check-mode-active h1:hover,
      .truthtab-fact-check-mode-active h2:hover,
      .truthtab-fact-check-mode-active h3:hover,
      .truthtab-fact-check-mode-active h4:hover,
      .truthtab-fact-check-mode-active h5:hover,
      .truthtab-fact-check-mode-active h6:hover,
      .truthtab-fact-check-mode-active li:hover,
      .truthtab-fact-check-mode-active blockquote:hover {
        background-color: rgba(26, 115, 232, 0.1) !important;
        border-radius: 2px !important;
        cursor: pointer !important;
      }
    `;

    document.head.appendChild(style);
  }

  /**
   * Remove injected styles
   */
  private removeStyles(): void {
    const style = document.getElementById('truthtab-fact-check-mode-styles');
    if (style) {
      style.remove();
    }
  }
}