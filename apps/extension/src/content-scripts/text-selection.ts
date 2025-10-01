/**
 * Text selection detection and handling for TruthTab content scripts
 * Manages user text selection events and provides context for fact-checking
 */

import { Logger } from '@/shared/logger';
import { MessageType } from '@/shared/types';
import { DOMUtils, ContentMetadata, TextNode } from './dom-utils';

export interface SelectionContext {
  selectedText: string;
  surroundingText: string;
  selectionStart: number;
  selectionEnd: number;
  pageMetadata: ContentMetadata;
  selectionRect: DOMRect;
  textNodes: TextNode[];
  timestamp: number;
}

export interface SelectionValidation {
  isValid: boolean;
  reason?: string;
  confidence: number;
  wordCount: number;
  hasFactualContent: boolean;
}

export interface SelectionEvent {
  type: 'selection_made' | 'selection_cleared' | 'selection_changed';
  context?: SelectionContext;
  validation?: SelectionValidation;
}

export class TextSelectionManager {
  private logger: Logger;
  private isActive: boolean = false;
  private currentSelection: Selection | null = null;
  private selectionTimeout: number | null = null;
  private lastValidSelection: SelectionContext | null = null;
  private eventListeners: (() => void)[] = [];

  // Visual feedback elements
  private selectionIndicator: HTMLElement | null = null;
  private hoverTimeout: number | null = null;

  // Performance optimization components
  private memoryProfiler: any = null;
  private responseOptimizer: any = null;

  // Configuration
  private readonly MIN_SELECTION_LENGTH = 10;
  private readonly MAX_SELECTION_LENGTH = 5000;
  private readonly SELECTION_DEBOUNCE_MS = 300;
  private readonly MIN_WORD_COUNT = 3;

  // Performance metrics
  private validationCache = new Map<string, SelectionValidation>();
  private lastCacheCleanup = Date.now();
  private readonly CACHE_CLEANUP_INTERVAL = 5 * 60 * 1000; // 5 minutes
  private readonly CACHE_MAX_SIZE = 100;

  constructor() {
    this.logger = new Logger('TextSelectionManager');
    this.initializePerformanceComponents();
  }

  private initializePerformanceComponents(): void {
    try {
      if (typeof window !== 'undefined' && (window as any).truthTabPerformance) {
        this.memoryProfiler = (window as any).truthTabPerformance.memoryProfiler;
        this.responseOptimizer = (window as any).truthTabPerformance.responseTimeOptimizer;
        this.logger.debug('Performance components initialized');
      }
    } catch (error) {
      this.logger.warn('Failed to initialize performance components', { error });
    }
  }

  /**
   * Initialize text selection detection
   */
  public initialize(): void {
    if (this.isActive) {
      this.logger.warn('TextSelectionManager already initialized');
      return;
    }

    try {
      this.injectStyles();
      this.setupEventListeners();
      this.isActive = true;
      this.logger.info('TextSelectionManager initialized');
    } catch (error) {
      this.logger.error('Failed to initialize TextSelectionManager', { error });
      throw error;
    }
  }

  /**
   * Cleanup and destroy the text selection manager
   */
  public destroy(): void {
    if (!this.isActive) return;

    try {
      this.clearSelectionTimeout();
      this.cleanup();
      this.isActive = false;
      this.logger.info('TextSelectionManager destroyed');
    } catch (error) {
      this.logger.error('Failed to destroy TextSelectionManager', { error });
    }
  }

  /**
   * Get the current valid selection context
   */
  public getCurrentSelection(): SelectionContext | null {
    return this.lastValidSelection;
  }

  /**
   * Check if there's a valid text selection
   */
  public hasValidSelection(): boolean {
    return this.lastValidSelection !== null;
  }

  /**
   * Manually validate a text selection with performance optimizations
   */
  public validateSelection(text: string): SelectionValidation {
    const startTime = performance.now();

    try {
      const trimmedText = text.trim();

      // Check cache first for performance optimization
      const cacheKey = this.generateCacheKey(trimmedText);
      const cached = this.validationCache.get(cacheKey);
      if (cached) {
        this.logPerformanceMetric('validateSelection', performance.now() - startTime, true);
        return cached;
      }

      // Cleanup cache periodically
      this.cleanupCacheIfNeeded();

      const wordCount = this.countWords(trimmedText);

      // Length validation
      if (trimmedText.length < this.MIN_SELECTION_LENGTH) {
        const result = {
          isValid: false,
          reason: 'Selection too short',
          confidence: 0,
          wordCount,
          hasFactualContent: false
        };
        this.cacheValidationResult(cacheKey, result);
        this.logPerformanceMetric('validateSelection', performance.now() - startTime, false);
        return result;
      }

      if (trimmedText.length > this.MAX_SELECTION_LENGTH) {
        const result = {
          isValid: false,
          reason: 'Selection too long',
          confidence: 0,
          wordCount,
          hasFactualContent: false
        };
        this.cacheValidationResult(cacheKey, result);
        this.logPerformanceMetric('validateSelection', performance.now() - startTime, false);
        return result;
      }

      // Word count validation
      if (wordCount < this.MIN_WORD_COUNT) {
        const result = {
          isValid: false,
          reason: 'Not enough words',
          confidence: 0,
          wordCount,
          hasFactualContent: false
        };
        this.cacheValidationResult(cacheKey, result);
        this.logPerformanceMetric('validateSelection', performance.now() - startTime, false);
        return result;
      }

      // Content analysis
      const hasFactualContent = this.analyzeFacualContent(trimmedText);
      const confidence = this.calculateConfidence(trimmedText, wordCount, hasFactualContent);

      const isValid = confidence > 50 && hasFactualContent;

      const result = {
        isValid,
        reason: isValid ? undefined : 'Low confidence for fact-checking',
        confidence,
        wordCount,
        hasFactualContent
      } as SelectionValidation;

      // Cache the result for future use
      this.cacheValidationResult(cacheKey, result);
      this.logPerformanceMetric('validateSelection', performance.now() - startTime, false);

      return result;
    } catch (error) {
      this.logger.warn('Failed to validate selection', { error });
      this.logPerformanceMetric('validateSelection', performance.now() - startTime, false);
      return {
        isValid: false,
        reason: 'Validation error',
        confidence: 0,
        wordCount: 0,
        hasFactualContent: false
      };
    }
  }

  /**
   * Force refresh of current selection
   */
  public refreshSelection(): void {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) {
      this.handleSelectionChange();
    }
  }

  // Private methods

  private setupEventListeners(): void {
    // Selection change events
    this.eventListeners.push(
      DOMUtils.addEventListener(document, 'selectionchange', this.handleSelectionChange.bind(this))
    );

    // Mouse events for selection tracking
    this.eventListeners.push(
      DOMUtils.addEventListener(document, 'mouseup', this.handleMouseUp.bind(this) as EventListener)
    );

    // Keyboard events for selection
    this.eventListeners.push(
      DOMUtils.addEventListener(document, 'keyup', this.handleKeyUp.bind(this) as EventListener)
    );

    // Touch events for mobile
    this.eventListeners.push(
      DOMUtils.addEventListener(document, 'touchend', this.handleTouchEnd.bind(this) as EventListener)
    );

    // Window blur to clear selection context
    this.eventListeners.push(
      DOMUtils.addEventListener(window, 'blur', this.handleWindowBlur.bind(this))
    );

    this.logger.debug('Text selection event listeners set up');
  }

  private handleSelectionChange(): void {
    this.clearSelectionTimeout();

    // Debounce selection changes to avoid excessive processing
    this.selectionTimeout = window.setTimeout(() => {
      this.processSelectionChange();
    }, this.SELECTION_DEBOUNCE_MS);
  }

  private handleMouseUp(_event: MouseEvent): void {
    // Allow some time for selection to settle
    setTimeout(() => {
      this.processSelectionChange();
    }, 50);
  }

  private handleKeyUp(event: KeyboardEvent): void {
    // Only process certain keys that might affect selection
    const relevantKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Shift'];
    if (relevantKeys.includes(event.key)) {
      setTimeout(() => {
        this.processSelectionChange();
      }, 50);
    }
  }

  private handleTouchEnd(_event: TouchEvent): void {
    // Handle touch selection on mobile devices
    setTimeout(() => {
      this.processSelectionChange();
    }, 100);
  }

  private handleWindowBlur(): void {
    // Clear selection context when window loses focus
    this.clearCurrentSelection();
  }

  private processSelectionChange(): void {
    try {
      const selection = window.getSelection();
      this.currentSelection = selection;

      if (!selection || selection.isCollapsed) {
        this.clearCurrentSelection();
        return;
      }

      const selectedText = selection.toString().trim();
      if (!selectedText) {
        this.clearCurrentSelection();
        return;
      }

      // Validate the selection
      const validation = this.validateSelection(selectedText);

      if (validation.isValid) {
        const context = this.createSelectionContext(selection, selectedText);
        this.lastValidSelection = context;

        // Show visual feedback for valid selection
        this.showSelectionFeedback(selection);

        this.notifySelectionMade(context, validation);
        this.logger.debug('Valid selection detected', {
          text: selectedText.substring(0, 50) + '...',
          wordCount: validation.wordCount,
          confidence: validation.confidence
        });
      } else {
        this.lastValidSelection = null;

        // Show visual feedback for invalid selection
        if (validation.reason) {
          this.showInvalidSelectionFeedback(validation.reason);
        }

        this.notifySelectionCleared();
        this.logger.debug('Invalid selection', {
          reason: validation.reason,
          text: selectedText.substring(0, 50) + '...'
        });
      }
    } catch (error) {
      this.logger.error('Failed to process selection change', { error });
      this.clearCurrentSelection();
    }
  }

  private createSelectionContext(selection: Selection, selectedText: string): SelectionContext {
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const pageMetadata = DOMUtils.extractPageMetadata();
    const textNodes = DOMUtils.getSelectedTextNodes(selection);
    const surroundingText = this.extractSurroundingText(range);

    return {
      selectedText,
      surroundingText,
      selectionStart: range.startOffset,
      selectionEnd: range.endOffset,
      pageMetadata,
      selectionRect: rect,
      textNodes,
      timestamp: Date.now()
    };
  }

  private extractSurroundingText(range: Range): string {
    try {
      // Extract surrounding text context

      // Get surrounding container
      const container = range.commonAncestorContainer;
      const containerText = DOMUtils.extractTextContent(
        container.nodeType === Node.TEXT_NODE
          ? container.parentElement!
          : container as Element
      );

      const selectionText = range.toString();
      const selectionIndex = containerText.indexOf(selectionText);

      if (selectionIndex === -1) {
        return containerText.substring(0, 200); // Fallback
      }

      // Extract 100 characters before and after
      const start = Math.max(0, selectionIndex - 100);
      const end = Math.min(containerText.length, selectionIndex + selectionText.length + 100);

      return containerText.substring(start, end);
    } catch (error) {
      this.logger.warn('Failed to extract surrounding text', { error });
      return '';
    }
  }

  private analyzeFacualContent(text: string): boolean {
    // Keywords that often indicate factual content
    const factualIndicators = [
      // Numbers and statistics
      /\d+(?:\.\d+)?[%]?/,
      // Dates
      /\b\d{4}\b|\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
      // Scientific terms
      /\b(?:study|research|data|evidence|according to|report|survey|analysis)\b/i,
      // Proper nouns (organizations, places, people)
      /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/,
      // Claims and statements
      /\b(?:claims?|stated?|said|reported|announced|declared)\b/i,
      // Measurements and quantities
      /\b\d+(?:\.\d+)?\s*(?:million|billion|thousand|percent|miles|kilometers|years|months|days)\b/i
    ];

    // Opinion indicators (reduce factual score)
    const opinionIndicators = [
      /\b(?:i think|i believe|in my opinion|personally|feels? like|seems? to|might be)\b/i,
      /\b(?:probably|maybe|perhaps|possibly|likely)\b/i
    ];

    let factualScore = 0;
    let opinionScore = 0;

    // Count factual indicators
    for (const pattern of factualIndicators) {
      const matches = text.match(pattern);
      if (matches) {
        factualScore += matches.length;
      }
    }

    // Count opinion indicators
    for (const pattern of opinionIndicators) {
      const matches = text.match(pattern);
      if (matches) {
        opinionScore += matches.length * 2; // Weight opinions higher
      }
    }

    // Require some factual indicators and not too many opinion indicators
    return factualScore > 0 && factualScore > opinionScore;
  }

  private calculateConfidence(text: string, wordCount: number, hasFactualContent: boolean): number {
    let confidence = 0;

    // Word count factor (optimal range: 5-50 words)
    if (wordCount >= 5 && wordCount <= 50) {
      confidence += 40;
    } else if (wordCount >= 3) {
      confidence += 20;
    }

    // Length factor (optimal range: 50-500 characters)
    const length = text.length;
    if (length >= 50 && length <= 500) {
      confidence += 30;
    } else if (length >= 20) {
      confidence += 15;
    }

    // Factual content bonus
    if (hasFactualContent) {
      confidence += 30;
    }

    // Sentence structure bonus (has proper punctuation)
    if (/[.!?]/.test(text)) {
      confidence += 10;
    }

    // Penalize very short or very long selections
    if (length < 20 || length > 1000) {
      confidence -= 20;
    }

    return Math.max(0, Math.min(100, confidence));
  }

  private countWords(text: string): number {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  }

  private clearCurrentSelection(): void {
    if (this.lastValidSelection) {
      this.lastValidSelection = null;
      this.notifySelectionCleared();
    }
  }

  private clearSelectionTimeout(): void {
    if (this.selectionTimeout) {
      clearTimeout(this.selectionTimeout);
      this.selectionTimeout = null;
    }
  }

  private notifySelectionMade(context: SelectionContext, validation: SelectionValidation): void {
    try {
      // Send message to background script
      chrome.runtime.sendMessage({
        type: MessageType.TEXT_SELECTED,
        payload: {
          context,
          validation
        }
      }).catch(error => {
        this.logger.warn('Failed to notify selection made', { error });
      });

      // Dispatch custom event for other components
      const event = new CustomEvent('truthtab:selection-made', {
        detail: { context, validation }
      });
      document.dispatchEvent(event);
    } catch (error) {
      this.logger.warn('Failed to notify selection made', { error });
    }
  }

  private notifySelectionCleared(): void {
    try {
      // Send message to background script
      chrome.runtime.sendMessage({
        type: MessageType.TEXT_SELECTION_CLEARED
      }).catch(error => {
        this.logger.warn('Failed to notify selection cleared', { error });
      });

      // Dispatch custom event
      const event = new CustomEvent('truthtab:selection-cleared');
      document.dispatchEvent(event);
    } catch (error) {
      this.logger.warn('Failed to notify selection cleared', { error });
    }
  }

  private cleanup(): void {
    // Remove all event listeners
    this.eventListeners.forEach(cleanup => cleanup());
    this.eventListeners = [];

    // Clear visual feedback
    this.clearVisualFeedback();

    // Clear performance caches
    this.validationCache.clear();

    // Clear state
    this.currentSelection = null;
    this.lastValidSelection = null;
    this.clearSelectionTimeout();
  }

  // Performance optimization methods

  private generateCacheKey(text: string): string {
    // Use a simple hash of normalized text for cache key
    return `sel_${text.toLowerCase().replace(/\s+/g, ' ').substring(0, 100)}_${text.length}`;
  }

  private cacheValidationResult(key: string, result: SelectionValidation): void {
    // Prevent cache from growing too large
    if (this.validationCache.size >= this.CACHE_MAX_SIZE) {
      const firstKey = this.validationCache.keys().next().value;
      this.validationCache.delete(firstKey);
    }
    this.validationCache.set(key, result);
  }

  private cleanupCacheIfNeeded(): void {
    const now = Date.now();
    if (now - this.lastCacheCleanup > this.CACHE_CLEANUP_INTERVAL) {
      // Clear cache periodically to prevent memory leaks
      this.validationCache.clear();
      this.lastCacheCleanup = now;
      this.logger.debug('Validation cache cleaned up');
    }
  }

  private logPerformanceMetric(operation: string, duration: number, cacheHit: boolean): void {
    if (this.memoryProfiler) {
      try {
        this.memoryProfiler.trackOperation({
          component: 'TextSelectionManager',
          operation,
          duration,
          cacheHit,
          timestamp: Date.now()
        });
      } catch (error) {
        // Silently fail performance tracking
      }
    }
  }

  /**
   * Show visual feedback for valid text selection
   */
  private showSelectionFeedback(selection: Selection): void {
    try {
      this.clearVisualFeedback();

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      // Create selection indicator
      this.selectionIndicator = document.createElement('div');
      this.selectionIndicator.className = 'truthtab-selection-indicator';
      this.selectionIndicator.innerHTML = `
        <div class="truthtab-indicator-content">
          <span class="truthtab-indicator-icon">🔍</span>
          <span class="truthtab-indicator-text">Fact-checkable</span>
        </div>
      `;

      // Position near selection
      this.selectionIndicator.style.cssText = `
        position: fixed;
        top: ${rect.bottom + window.scrollY + 5}px;
        left: ${rect.left + window.scrollX}px;
        z-index: 10000;
        background: #1a73e8;
        color: white;
        border-radius: 6px;
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 500;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        pointer-events: none;
        opacity: 0;
        transform: translateY(-5px);
        transition: opacity 0.2s ease, transform 0.2s ease;
      `;

      document.body.appendChild(this.selectionIndicator);

      // Animate in
      setTimeout(() => {
        if (this.selectionIndicator) {
          this.selectionIndicator.style.opacity = '1';
          this.selectionIndicator.style.transform = 'translateY(0)';
        }
      }, 10);

      // Auto-hide after 3 seconds
      setTimeout(() => {
        this.clearVisualFeedback();
      }, 3000);

    } catch (error) {
      this.logger.warn('Failed to show selection feedback', { error });
    }
  }

  /**
   * Show visual feedback for invalid selections
   */
  private showInvalidSelectionFeedback(reason: string): void {
    try {
      this.clearVisualFeedback();

      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      // Create invalid selection indicator
      this.selectionIndicator = document.createElement('div');
      this.selectionIndicator.className = 'truthtab-invalid-selection-indicator';
      this.selectionIndicator.innerHTML = `
        <div class="truthtab-indicator-content">
          <span class="truthtab-indicator-icon">⚠️</span>
          <span class="truthtab-indicator-text">${reason}</span>
        </div>
      `;

      // Position near selection
      this.selectionIndicator.style.cssText = `
        position: fixed;
        top: ${rect.bottom + window.scrollY + 5}px;
        left: ${rect.left + window.scrollX}px;
        z-index: 10000;
        background: #ea4335;
        color: white;
        border-radius: 6px;
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 500;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        pointer-events: none;
        opacity: 0;
        transform: translateY(-5px);
        transition: opacity 0.2s ease, transform 0.2s ease;
      `;

      document.body.appendChild(this.selectionIndicator);

      // Animate in
      setTimeout(() => {
        if (this.selectionIndicator) {
          this.selectionIndicator.style.opacity = '1';
          this.selectionIndicator.style.transform = 'translateY(0)';
        }
      }, 10);

      // Auto-hide after 2 seconds
      setTimeout(() => {
        this.clearVisualFeedback();
      }, 2000);

    } catch (error) {
      this.logger.warn('Failed to show invalid selection feedback', { error });
    }
  }

  /**
   * Clear all visual feedback elements
   */
  private clearVisualFeedback(): void {
    if (this.selectionIndicator) {
      this.selectionIndicator.remove();
      this.selectionIndicator = null;
    }

    if (this.hoverTimeout) {
      clearTimeout(this.hoverTimeout);
      this.hoverTimeout = null;
    }
  }

  /**
   * Add CSS styles for visual feedback
   */
  private injectStyles(): void {
    const styleId = 'truthtab-selection-styles';
    if (document.getElementById(styleId)) return;

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .truthtab-selection-indicator,
      .truthtab-invalid-selection-indicator {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      }

      .truthtab-indicator-content {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .truthtab-indicator-icon {
        font-size: 14px;
        line-height: 1;
      }

      .truthtab-indicator-text {
        font-size: 12px;
        font-weight: 500;
        line-height: 1;
      }

      /* Hover effect for fact-checkable content */
      .truthtab-factcheckable-content {
        cursor: help !important;
        background-color: rgba(26, 115, 232, 0.05) !important;
        border-radius: 2px !important;
        transition: background-color 0.2s ease !important;
      }

      .truthtab-factcheckable-content:hover {
        background-color: rgba(26, 115, 232, 0.1) !important;
      }
    `;

    document.head.appendChild(style);
  }
}