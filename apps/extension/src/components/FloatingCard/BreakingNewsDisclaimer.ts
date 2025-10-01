/**
 * Breaking News Disclaimer Component for TruthTab FloatingCard
 * Displays appropriate disclaimers for rapidly updating stories
 */

import { Logger } from '@/shared/logger';
import { BreakingNewsAnalysis } from '@/utils/breaking-news-detector';

export interface DisclaimerState {
  isVisible: boolean;
  message: string;
  category: 'live' | 'breaking' | 'developing' | 'rapidly-updating';
  timestamp: Date;
  reVerificationInterval?: number;
}

export class BreakingNewsDisclaimer {
  private element: HTMLElement;
  private logger: Logger;
  private state: DisclaimerState;
  private reVerificationTimer?: NodeJS.Timeout;

  constructor() {
    this.logger = new Logger('BreakingNewsDisclaimer');

    this.state = {
      isVisible: false,
      message: '',
      category: 'rapidly-updating',
      timestamp: new Date()
    };

    this.element = this.createDisclaimerElement();
    this.injectStyles();

    this.logger.debug('BreakingNewsDisclaimer component initialized');
  }

  private createDisclaimerElement(): HTMLElement {
    const disclaimer = document.createElement('div');
    disclaimer.className = 'truthtab-breaking-news-disclaimer';
    disclaimer.style.display = 'none';
    disclaimer.innerHTML = this.getDisclaimerTemplate();
    return disclaimer;
  }

  private getDisclaimerTemplate(): string {
    return `
      <div class="truthtab-disclaimer-content">
        <div class="truthtab-disclaimer-header">
          <div class="truthtab-disclaimer-icon">
            <span class="truthtab-disclaimer-pulse"></span>
            <span class="truthtab-disclaimer-symbol">⚡</span>
          </div>
          <div class="truthtab-disclaimer-title">
            <span class="truthtab-disclaimer-title-text">Rapidly Updating Story</span>
            <span class="truthtab-disclaimer-timestamp"></span>
          </div>
          <button class="truthtab-disclaimer-dismiss" aria-label="Dismiss disclaimer" data-action="dismiss">
            <span class="truthtab-dismiss-icon">×</span>
          </button>
        </div>
        <div class="truthtab-disclaimer-message">
          Information may be changing as this story develops. Verification reflects current available sources.
        </div>
        <div class="truthtab-disclaimer-actions">
          <button class="truthtab-reverify-btn" data-action="reverify">
            <span class="truthtab-reverify-icon">🔄</span>
            <span class="truthtab-reverify-text">Re-verify Now</span>
          </button>
          <span class="truthtab-next-check">Next auto-check in <span class="truthtab-countdown">5:00</span></span>
        </div>
      </div>
    `;
  }

  private injectStyles(): void {
    const styleId = 'truthtab-breaking-news-disclaimer-styles';

    if (document.getElementById(styleId)) {
      return;
    }

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .truthtab-breaking-news-disclaimer {
        margin-bottom: 16px;
        border-radius: 8px;
        overflow: hidden;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        border: 1px solid #ffd54f;
        background: linear-gradient(135deg, #fff3e0 0%, #fff8e1 100%);
        position: relative;
      }

      .truthtab-breaking-news-disclaimer::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        background: linear-gradient(90deg, #ff9800, #ffc107, #ffeb3b);
        animation: truthtab-disclaimer-pulse 2s ease-in-out infinite;
      }

      @keyframes truthtab-disclaimer-pulse {
        0%, 100% { opacity: 0.6; }
        50% { opacity: 1; }
      }

      .truthtab-disclaimer-content {
        padding: 12px 16px;
        position: relative;
      }

      .truthtab-disclaimer-header {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        margin-bottom: 8px;
      }

      .truthtab-disclaimer-icon {
        position: relative;
        width: 20px;
        height: 20px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .truthtab-disclaimer-pulse {
        position: absolute;
        width: 20px;
        height: 20px;
        background: rgba(255, 152, 0, 0.3);
        border-radius: 50%;
        animation: truthtab-pulse-ring 2s ease-out infinite;
      }

      @keyframes truthtab-pulse-ring {
        0% {
          transform: scale(0.8);
          opacity: 1;
        }
        100% {
          transform: scale(2);
          opacity: 0;
        }
      }

      .truthtab-disclaimer-symbol {
        font-size: 14px;
        position: relative;
        z-index: 1;
      }

      .truthtab-disclaimer-title {
        flex: 1;
        min-width: 0;
      }

      .truthtab-disclaimer-title-text {
        font-size: 13px;
        font-weight: 600;
        color: #e65100;
        display: block;
        line-height: 1.2;
      }

      .truthtab-disclaimer-timestamp {
        font-size: 11px;
        color: #f57c00;
        display: block;
        margin-top: 2px;
        font-weight: normal;
      }

      .truthtab-disclaimer-dismiss {
        width: 18px;
        height: 18px;
        border: none;
        background: rgba(0, 0, 0, 0.1);
        border-radius: 50%;
        color: #666;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        flex-shrink: 0;
        transition: all 0.2s ease;
      }

      .truthtab-disclaimer-dismiss:hover {
        background: rgba(0, 0, 0, 0.2);
        color: #333;
      }

      .truthtab-disclaimer-message {
        font-size: 12px;
        line-height: 1.4;
        color: #bf360c;
        margin-bottom: 10px;
        padding-left: 30px;
      }

      .truthtab-disclaimer-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding-left: 30px;
        flex-wrap: wrap;
      }

      .truthtab-reverify-btn {
        background: #ff9800;
        color: white;
        border: none;
        border-radius: 6px;
        padding: 6px 12px;
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 6px;
        transition: all 0.2s ease;
        flex-shrink: 0;
      }

      .truthtab-reverify-btn:hover {
        background: #f57c00;
        transform: translateY(-1px);
      }

      .truthtab-reverify-btn:active {
        transform: translateY(0);
      }

      .truthtab-reverify-icon {
        font-size: 10px;
        animation: truthtab-spin-slow 2s linear infinite;
      }

      @keyframes truthtab-spin-slow {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      .truthtab-next-check {
        font-size: 10px;
        color: #8d6e63;
        flex: 1;
        text-align: right;
        min-width: 100px;
      }

      .truthtab-countdown {
        font-weight: 600;
        color: #6d4c41;
      }

      /* Category-specific styling */
      .truthtab-disclaimer-live {
        border-color: #f44336;
        background: linear-gradient(135deg, #ffebee 0%, #fce4ec 100%);
      }

      .truthtab-disclaimer-live::before {
        background: linear-gradient(90deg, #f44336, #e91e63, #9c27b0);
      }

      .truthtab-disclaimer-live .truthtab-disclaimer-title-text {
        color: #c62828;
      }

      .truthtab-disclaimer-live .truthtab-disclaimer-timestamp,
      .truthtab-disclaimer-live .truthtab-disclaimer-message {
        color: #ad1457;
      }

      .truthtab-disclaimer-live .truthtab-reverify-btn {
        background: #f44336;
      }

      .truthtab-disclaimer-live .truthtab-reverify-btn:hover {
        background: #d32f2f;
      }

      .truthtab-disclaimer-breaking {
        border-color: #ff5722;
        background: linear-gradient(135deg, #fff3e0 0%, #fbe9e7 100%);
      }

      .truthtab-disclaimer-breaking::before {
        background: linear-gradient(90deg, #ff5722, #ff9800, #ffc107);
      }

      .truthtab-disclaimer-breaking .truthtab-disclaimer-title-text {
        color: #d84315;
      }

      .truthtab-disclaimer-breaking .truthtab-disclaimer-timestamp,
      .truthtab-disclaimer-breaking .truthtab-disclaimer-message {
        color: #bf360c;
      }

      .truthtab-disclaimer-breaking .truthtab-reverify-btn {
        background: #ff5722;
      }

      .truthtab-disclaimer-breaking .truthtab-reverify-btn:hover {
        background: #e64a19;
      }

      .truthtab-disclaimer-developing {
        border-color: #2196f3;
        background: linear-gradient(135deg, #e3f2fd 0%, #e1f5fe 100%);
      }

      .truthtab-disclaimer-developing::before {
        background: linear-gradient(90deg, #2196f3, #03a9f4, #00bcd4);
      }

      .truthtab-disclaimer-developing .truthtab-disclaimer-title-text {
        color: #1565c0;
      }

      .truthtab-disclaimer-developing .truthtab-disclaimer-timestamp,
      .truthtab-disclaimer-developing .truthtab-disclaimer-message {
        color: #0277bd;
      }

      .truthtab-disclaimer-developing .truthtab-reverify-btn {
        background: #2196f3;
      }

      .truthtab-disclaimer-developing .truthtab-reverify-btn:hover {
        background: #1976d2;
      }

      /* Responsive design */
      @media (max-width: 480px) {
        .truthtab-disclaimer-content {
          padding: 10px 12px;
        }

        .truthtab-disclaimer-header {
          gap: 8px;
        }

        .truthtab-disclaimer-message {
          padding-left: 26px;
          font-size: 11px;
        }

        .truthtab-disclaimer-actions {
          padding-left: 26px;
          flex-direction: column;
          align-items: flex-start;
          gap: 6px;
        }

        .truthtab-next-check {
          text-align: left;
          width: 100%;
        }
      }

      /* Dark mode support */
      @media (prefers-color-scheme: dark) {
        .truthtab-breaking-news-disclaimer {
          background: linear-gradient(135deg, #2d2d2d 0%, #383838 100%);
          border-color: #555;
        }

        .truthtab-disclaimer-title-text,
        .truthtab-disclaimer-message {
          color: #ffcc02;
        }

        .truthtab-disclaimer-timestamp {
          color: #ffa726;
        }

        .truthtab-disclaimer-dismiss {
          background: rgba(255, 255, 255, 0.1);
          color: #bbb;
        }

        .truthtab-disclaimer-dismiss:hover {
          background: rgba(255, 255, 255, 0.2);
          color: #fff;
        }

        .truthtab-next-check {
          color: #999;
        }

        .truthtab-countdown {
          color: #bbb;
        }
      }

      /* Reduced motion support */
      @media (prefers-reduced-motion: reduce) {
        .truthtab-breaking-news-disclaimer::before,
        .truthtab-disclaimer-pulse,
        .truthtab-reverify-icon {
          animation: none !important;
        }
      }
    `;

    document.head.appendChild(style);
  }

  public show(analysis: BreakingNewsAnalysis, message: string): void {
    this.state = {
      isVisible: true,
      message,
      category: analysis.category as DisclaimerState['category'],
      timestamp: new Date(),
      reVerificationInterval: this.getReVerificationInterval(analysis.category)
    };

    this.updateContent();
    this.element.style.display = 'block';
    this.setupEventListeners();

    if (this.state.reVerificationInterval && this.state.reVerificationInterval > 0) {
      this.startCountdown();
    }

    this.logger.debug('Breaking news disclaimer shown', {
      category: this.state.category,
      message: this.state.message,
      reVerificationInterval: this.state.reVerificationInterval
    });
  }

  public hide(): void {
    this.state.isVisible = false;
    this.element.style.display = 'none';
    this.clearTimers();
    this.logger.debug('Breaking news disclaimer hidden');
  }

  public updateMessage(message: string): void {
    this.state.message = message;
    this.state.timestamp = new Date();
    this.updateContent();
  }

  private updateContent(): void {
    const { category, message, timestamp } = this.state;

    // Update category class
    this.element.className = `truthtab-breaking-news-disclaimer truthtab-disclaimer-${category}`;

    // Update title based on category
    const titleText = this.element.querySelector('.truthtab-disclaimer-title-text');
    if (titleText) {
      const titles = {
        live: 'Live Story',
        breaking: 'Breaking News',
        developing: 'Developing Story',
        'rapidly-updating': 'Rapidly Updating Story'
      };
      titleText.textContent = titles[category] || titles['rapidly-updating'];
    }

    // Update timestamp
    const timestampElement = this.element.querySelector('.truthtab-disclaimer-timestamp');
    if (timestampElement) {
      timestampElement.textContent = `Verified ${this.formatTimestamp(timestamp)}`;
    }

    // Update message
    const messageElement = this.element.querySelector('.truthtab-disclaimer-message');
    if (messageElement) {
      messageElement.textContent = message;
    }

    // Update icon based on category
    const symbolElement = this.element.querySelector('.truthtab-disclaimer-symbol');
    if (symbolElement) {
      const icons = {
        live: '🔴',
        breaking: '⚡',
        developing: '📰',
        'rapidly-updating': '⚡'
      };
      symbolElement.textContent = icons[category] || icons['rapidly-updating'];
    }
  }

  private setupEventListeners(): void {
    // Dismiss button
    const dismissBtn = this.element.querySelector('[data-action="dismiss"]');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        this.hide();
      });
    }

    // Re-verify button
    const reverifyBtn = this.element.querySelector('[data-action="reverify"]');
    if (reverifyBtn) {
      reverifyBtn.addEventListener('click', () => {
        this.handleReVerifyClick();
      });
    }
  }

  private handleReVerifyClick(): void {
    this.logger.debug('Re-verification requested from disclaimer');

    // Emit custom event for re-verification
    const reverifyEvent = new CustomEvent('truthtab:reverify-breaking-news', {
      bubbles: true,
      detail: {
        category: this.state.category,
        timestamp: this.state.timestamp
      }
    });

    this.element.dispatchEvent(reverifyEvent);

    // Reset countdown
    if (this.state.reVerificationInterval && this.state.reVerificationInterval > 0) {
      this.startCountdown();
    }
  }

  private startCountdown(): void {
    if (!this.state.reVerificationInterval) return;

    this.clearTimers();

    const intervalMs = this.state.reVerificationInterval * 60 * 1000; // Convert minutes to milliseconds
    let remainingMs = intervalMs;

    const countdownElement = this.element.querySelector('.truthtab-countdown');
    if (!countdownElement) return;

    // Update countdown every second
    this.reVerificationTimer = setInterval(() => {
      remainingMs -= 1000;

      if (remainingMs <= 0) {
        // Trigger automatic re-verification
        this.handleReVerifyClick();
        remainingMs = intervalMs; // Reset countdown
      }

      // Update display
      const minutes = Math.floor(remainingMs / 60000);
      const seconds = Math.floor((remainingMs % 60000) / 1000);
      countdownElement.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }, 1000);

    // Initial display
    const minutes = Math.floor(remainingMs / 60000);
    const seconds = Math.floor((remainingMs % 60000) / 1000);
    countdownElement.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  private clearTimers(): void {
    if (this.reVerificationTimer) {
      clearInterval(this.reVerificationTimer);
      this.reVerificationTimer = undefined;
    }
  }

  private formatTimestamp(timestamp: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - timestamp.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);

    if (diffMinutes < 1) return 'just now';
    if (diffMinutes === 1) return '1 minute ago';
    if (diffMinutes < 60) return `${diffMinutes} minutes ago`;

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours === 1) return '1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;

    return timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  private getReVerificationInterval(category: string): number {
    const intervals = {
      live: 5,        // 5 minutes for live stories
      breaking: 15,   // 15 minutes for breaking news
      developing: 30, // 30 minutes for developing stories
      'rapidly-updating': 60 // 60 minutes for rapidly updating
    };
    return intervals[category as keyof typeof intervals] || 0;
  }

  public getElement(): HTMLElement {
    return this.element;
  }

  public getState(): DisclaimerState {
    return { ...this.state };
  }

  public destroy(): void {
    this.clearTimers();

    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }

    const styleElement = document.getElementById('truthtab-breaking-news-disclaimer-styles');
    if (styleElement) {
      styleElement.remove();
    }

    this.logger.debug('BreakingNewsDisclaimer destroyed');
  }
}