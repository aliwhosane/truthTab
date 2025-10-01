import { Logger } from '@/shared/logger';
import { MessageType } from '@/shared/types';
import { FloatingCard } from '@/components/FloatingCard';

class ContentScript {
  private logger: Logger;
  private floatingCard: FloatingCard;

  constructor() {
    this.logger = new Logger('ContentScript');
    this.floatingCard = new FloatingCard();
    this.init();
  }

  private init(): void {
    this.logger.info('Initializing content script on:', window.location.href);

    this.setupMessageListener();
    this.setupTextSelectionListener();

    this.logger.info('Content script initialized successfully');
  }

  private setupMessageListener(): void {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      this.logger.debug('Received message:', message);

      switch (message.type) {
        case MessageType.PING:
          sendResponse({ status: 'ready' });
          break;

        case MessageType.START_ANALYSIS:
          this.handleStartAnalysis(message);
          sendResponse({ status: 'analysis_started' });
          break;

        case MessageType.FACT_CHECK_TEXT:
          this.handleFactCheckText(message.text);
          sendResponse({ status: 'fact_check_started' });
          break;

        case MessageType.TOGGLE_FLOATING_CARD:
          this.floatingCard.toggle();
          sendResponse({ status: 'toggled', visible: this.floatingCard.getState().isVisible });
          break;

        case MessageType.SHOW_FLOATING_CARD:
          this.floatingCard.show();
          sendResponse({ status: 'shown' });
          break;

        case MessageType.HIDE_FLOATING_CARD:
          this.floatingCard.hide();
          sendResponse({ status: 'hidden' });
          break;

        default:
          this.logger.warn('Unknown message type:', message.type);
          sendResponse({ status: 'unknown_message_type' });
      }

      return true; // Keep message channel open for async response
    });
  }

  private setupTextSelectionListener(): void {
    document.addEventListener('mouseup', () => {
      const selectedText = window.getSelection()?.toString().trim();

      if (selectedText && selectedText.length > 10) {
        this.logger.debug('Text selected:', selectedText.substring(0, 50) + '...');
        this.showFactCheckOption(selectedText);
      }
    });

    // Hide fact-check option when clicking elsewhere
    document.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.truthtab-fact-check-popup')) {
        this.hideFactCheckOption();
      }
    });
  }

  private handleStartAnalysis(message: any): void {
    this.logger.info('Starting page analysis from:', message.source);

    // Extract main content from the page
    const mainContent = this.extractMainContent();

    if (mainContent.length > 0) {
      this.logger.info(`Extracted ${mainContent.length} content blocks for analysis`);

      // Send content to background script for processing
      chrome.runtime.sendMessage({
        type: MessageType.ANALYZE_CONTENT,
        content: mainContent,
        url: window.location.href,
        timestamp: Date.now()
      });
    } else {
      this.logger.warn('No analyzable content found on page');
    }
  }

  private extractMainContent(): string[] {
    const contentSelectors = [
      'article',
      'main',
      '[role="main"]',
      '.content',
      '.post-content',
      '.article-content',
      '.entry-content'
    ];

    const contentBlocks: string[] = [];

    for (const selector of contentSelectors) {
      const elements = document.querySelectorAll(selector);

      for (const element of elements) {
        const text = element.textContent?.trim();
        if (text && text.length > 100) {
          // Split into paragraphs and filter meaningful content
          const paragraphs = text.split('\n')
            .map(p => p.trim())
            .filter(p => p.length > 50 && !this.isNavigationText(p));

          contentBlocks.push(...paragraphs);
        }
      }
    }

    // Fallback: extract from paragraphs if no main content found
    if (contentBlocks.length === 0) {
      const paragraphs = document.querySelectorAll('p');
      for (const p of paragraphs) {
        const text = p.textContent?.trim();
        if (text && text.length > 50 && !this.isNavigationText(text)) {
          contentBlocks.push(text);
        }
      }
    }

    return contentBlocks.slice(0, 20); // Limit to first 20 content blocks
  }

  private isNavigationText(text: string): boolean {
    const navKeywords = [
      'menu', 'navigation', 'subscribe', 'newsletter', 'advertisement',
      'cookie', 'privacy policy', 'terms of service', 'follow us',
      'share this', 'related articles', 'trending now'
    ];

    const lowerText = text.toLowerCase();
    return navKeywords.some(keyword => lowerText.includes(keyword));
  }

  private handleFactCheckText(text: string): void {
    this.logger.info('Starting fact-check for selected text');

    // Send text to background script for fact-checking
    chrome.runtime.sendMessage({
      type: MessageType.FACT_CHECK_REQUEST,
      text: text,
      url: window.location.href,
      timestamp: Date.now()
    });
  }

  private showFactCheckOption(selectedText: string): void {
    // Remove any existing popup
    this.hideFactCheckOption();

    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    const popup = document.createElement('div');
    popup.className = 'truthtab-fact-check-popup';
    popup.innerHTML = `
      <button class="truthtab-fact-check-btn" type="button">
        🔍 Fact-check this
      </button>
    `;

    // Position popup near selection
    popup.style.cssText = `
      position: fixed;
      top: ${rect.bottom + window.scrollY + 5}px;
      left: ${rect.left + window.scrollX}px;
      z-index: 10000;
      background: #1a73e8;
      color: white;
      border: none;
      border-radius: 6px;
      padding: 8px 12px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    const button = popup.querySelector('.truthtab-fact-check-btn') as HTMLButtonElement;
    button.addEventListener('click', () => {
      this.handleFactCheckText(selectedText);
      this.hideFactCheckOption();
    });

    document.body.appendChild(popup);

    // Auto-hide after 5 seconds
    setTimeout(() => {
      this.hideFactCheckOption();
    }, 5000);
  }

  private hideFactCheckOption(): void {
    const existingPopup = document.querySelector('.truthtab-fact-check-popup');
    if (existingPopup) {
      existingPopup.remove();
    }
  }
}

// Initialize content script
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new ContentScript();
  });
} else {
  new ContentScript();
}