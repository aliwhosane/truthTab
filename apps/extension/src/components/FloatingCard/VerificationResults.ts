import { Logger } from '@/shared/logger';
import { FactCheckResult, FactCheckSource } from '@/shared/types';
import { BreakingNewsDetector, BreakingNewsAnalysis } from '@/utils/breaking-news-detector';
import { BreakingNewsDisclaimer } from './BreakingNewsDisclaimer';

export interface VerificationResultsState {
  isLoading: boolean;
  hasError: boolean;
  errorMessage?: string;
  result?: FactCheckResult | undefined;
  breakingNewsAnalysis?: BreakingNewsAnalysis;
  showTimestamps: boolean;
}

export class VerificationResults {
  private element: HTMLElement;
  private logger: Logger;
  private state: VerificationResultsState;
  private breakingNewsDisclaimer: BreakingNewsDisclaimer;

  constructor() {
    this.logger = new Logger('VerificationResults');
    this.state = {
      isLoading: false,
      hasError: false,
      showTimestamps: false
    };

    this.element = this.createResultsElement();
    this.breakingNewsDisclaimer = new BreakingNewsDisclaimer();
    this.injectStyles();

    this.logger.debug('VerificationResults component initialized');
  }

  private createResultsElement(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'truthtab-verification-results';
    container.innerHTML = this.getDefaultTemplate();

    // Add breaking news disclaimer at the top
    container.insertBefore(this.breakingNewsDisclaimer.getElement(), container.firstChild);

    return container;
  }

  private getDefaultTemplate(): string {
    return `
      <div class="truthtab-verification-placeholder">
        <div class="truthtab-verification-icon">🔍</div>
        <p class="truthtab-verification-message">Select text to verify claims</p>
        <p class="truthtab-verification-subtitle">Right-click selected text and choose "Fact-check this text"</p>
      </div>
    `;
  }

  private getLoadingTemplate(): string {
    return `
      <div class="truthtab-verification-loading">
        <div class="truthtab-loading-spinner"></div>
        <p class="truthtab-loading-message">Verifying claims...</p>
        <div class="truthtab-loading-progress">
          <div class="truthtab-progress-bar">
            <div class="truthtab-progress-fill"></div>
          </div>
          <p class="truthtab-progress-text">Analyzing sources and consensus</p>
        </div>
      </div>
    `;
  }

  private getErrorTemplate(message: string): string {
    return `
      <div class="truthtab-verification-error">
        <div class="truthtab-error-icon">⚠️</div>
        <p class="truthtab-error-title">Verification Failed</p>
        <p class="truthtab-error-message">${this.escapeHtml(message)}</p>
        <button class="truthtab-retry-btn" data-action="retry">Try Again</button>
      </div>
    `;
  }

  private getResultTemplate(result: FactCheckResult): string {
    const confidenceLevel = this.getConfidenceLevel(result.confidence);
    const verdictDisplay = this.getVerdictDisplay(result.verdict);

    return `
      <div class="truthtab-verification-result">
        ${this.getClaimDisplayTemplate(result.text)}
        ${this.state.showTimestamps ? this.getTimestampTemplate(result.timestamp) : ''}
        ${this.getConfidenceIndicatorTemplate(result.confidence, confidenceLevel)}
        ${this.getVerificationSummaryTemplate(result.verdict, verdictDisplay, result.reasoning)}
        ${this.getSourcesTemplate(result.sources)}
      </div>
    `;
  }

  private getClaimDisplayTemplate(claimText: string): string {
    return `
      <div class="truthtab-claim-display">
        <h4 class="truthtab-claim-title">Claim Being Verified</h4>
        <blockquote class="truthtab-claim-text">"${this.escapeHtml(claimText)}"</blockquote>
      </div>
    `;
  }

  private getTimestampTemplate(timestamp: number): string {
    const verificationDate = new Date(timestamp);
    const formattedTime = this.formatVerificationTimestamp(verificationDate);

    return `
      <div class="truthtab-verification-timestamp">
        <div class="truthtab-timestamp-icon">🕒</div>
        <div class="truthtab-timestamp-info">
          <span class="truthtab-timestamp-label">Verified:</span>
          <span class="truthtab-timestamp-value">${formattedTime}</span>
        </div>
        ${this.state.breakingNewsAnalysis?.isBreakingNews ? `
          <div class="truthtab-timestamp-warning">
            <span class="truthtab-warning-icon">⚠️</span>
            <span class="truthtab-warning-text">Information may be changing</span>
          </div>
        ` : ''}
      </div>
    `;
  }

  private getConfidenceIndicatorTemplate(confidence: number, level: string): string {
    const percentage = Math.round(confidence * 100);
    const colorClass = this.getConfidenceColorClass(confidence);

    return `
      <div class="truthtab-confidence-indicator">
        <div class="truthtab-confidence-header">
          <span class="truthtab-confidence-label">Confidence Level</span>
          <span class="truthtab-confidence-percentage ${colorClass}">${percentage}%</span>
        </div>
        <div class="truthtab-confidence-bar">
          <div class="truthtab-confidence-fill ${colorClass}" style="width: ${percentage}%"></div>
        </div>
        <p class="truthtab-confidence-description">${level}</p>
      </div>
    `;
  }

  private getVerificationSummaryTemplate(verdict: string, verdictDisplay: string, reasoning?: string): string {
    const verdictClass = this.getVerdictColorClass(verdict);

    return `
      <div class="truthtab-verification-summary">
        <div class="truthtab-verdict-indicator ${verdictClass}">
          <span class="truthtab-verdict-icon">${this.getVerdictIcon(verdict)}</span>
          <span class="truthtab-verdict-text">${verdictDisplay}</span>
        </div>
        ${reasoning ? `<p class="truthtab-reasoning">${this.escapeHtml(reasoning)}</p>` : ''}
      </div>
    `;
  }

  private getSourcesTemplate(sources: FactCheckSource[]): string {
    if (!sources || sources.length === 0) {
      return '<div class="truthtab-no-sources">No sources available</div>';
    }

    // Sort sources by relevance and credibility
    const sortedSources = this.sortSourcesByRelevanceAndCredibility(sources);
    const limitedSources = sortedSources.slice(0, 7); // Maximum 7 sources as per requirements

    const sourceItems = limitedSources.map((source, index) => this.getSourceItemTemplate(source, index)).join('');

    return `
      <div class="truthtab-sources-section">
        <div class="truthtab-sources-header">
          <h5 class="truthtab-sources-title">Sources (${sortedSources.length})</h5>
          <button class="truthtab-sources-toggle" data-action="toggle-sources" aria-expanded="true">
            <span class="truthtab-toggle-icon">▼</span>
            <span class="truthtab-toggle-text">Collapse</span>
          </button>
        </div>
        <div class="truthtab-sources-list" data-sources-list="true">
          ${sourceItems}
        </div>
      </div>
    `;
  }

  private sortSourcesByRelevanceAndCredibility(sources: FactCheckSource[]): FactCheckSource[] {
    return [...sources].sort((a, b) => {
      // Combined score with 60% weight on relevance, 40% on credibility
      const scoreA = (a.relevance * 0.6) + (a.credibility * 0.4);
      const scoreB = (b.relevance * 0.6) + (b.credibility * 0.4);
      return scoreB - scoreA; // Sort descending (highest score first)
    });
  }

  private getSourceItemTemplate(source: FactCheckSource, index: number): string {
    const biasLabel = this.getBiasLabel(source.bias);
    const biasClass = this.getBiasClass(source.bias);
    const supportIcon = this.getSupportIcon(source.supportsClaim);
    const supportClass = this.getSupportClass(source.supportsClaim);
    const publishedDate = this.formatPublishedDate(source.publishedDate);

    return `
      <div class="truthtab-source-item ${supportClass}" data-source-rank="${index + 1}">
        <div class="truthtab-source-header">
          <div class="truthtab-source-title-row">
            <a href="${this.escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer" class="truthtab-source-title">
              ${supportIcon}
              ${this.escapeHtml(source.title)}
            </a>
            <div class="truthtab-source-badges">
              ${biasLabel ? `<span class="truthtab-bias-badge ${biasClass}">${biasLabel}</span>` : ''}
            </div>
          </div>
          <div class="truthtab-source-meta">
            <span class="truthtab-source-domain">${this.escapeHtml(source.domain)}</span>
            ${publishedDate ? `<span class="truthtab-source-date">${publishedDate}</span>` : ''}
          </div>
        </div>
        ${source.excerpt ? `
          <div class="truthtab-source-excerpt">
            <p>${this.escapeHtml(source.excerpt)}</p>
          </div>
        ` : ''}
        <div class="truthtab-source-metrics">
          <div class="truthtab-metric">
            <span class="truthtab-metric-label">Credibility</span>
            <div class="truthtab-metric-bar">
              <div class="truthtab-metric-fill" style="width: ${Math.round(source.credibility * 100)}%"></div>
            </div>
            <span class="truthtab-metric-value">${Math.round(source.credibility * 100)}%</span>
          </div>
          <div class="truthtab-metric">
            <span class="truthtab-metric-label">Relevance</span>
            <div class="truthtab-metric-bar">
              <div class="truthtab-metric-fill" style="width: ${Math.round(source.relevance * 100)}%"></div>
            </div>
            <span class="truthtab-metric-value">${Math.round(source.relevance * 100)}%</span>
          </div>
        </div>
      </div>
    `;
  }

  private getBiasLabel(bias?: string): string {
    if (!bias || bias === 'Unknown') return '';
    return bias;
  }

  private getBiasClass(bias?: string): string {
    const classMap: Record<string, string> = {
      'Left-Leaning': 'truthtab-bias-left',
      'Center': 'truthtab-bias-center',
      'Right-Leaning': 'truthtab-bias-right',
      'Mixed': 'truthtab-bias-mixed',
      'Unknown': 'truthtab-bias-unknown'
    };
    return bias ? classMap[bias] || 'truthtab-bias-unknown' : 'truthtab-bias-unknown';
  }

  private getSupportIcon(supportsClaim?: boolean): string {
    if (supportsClaim === true) return '<span class="truthtab-support-icon truthtab-supports">✓</span>';
    if (supportsClaim === false) return '<span class="truthtab-support-icon truthtab-contradicts">✗</span>';
    return '<span class="truthtab-support-icon truthtab-neutral">•</span>';
  }

  private getSupportClass(supportsClaim?: boolean): string {
    if (supportsClaim === true) return 'truthtab-source-supports';
    if (supportsClaim === false) return 'truthtab-source-contradicts';
    return 'truthtab-source-neutral';
  }

  private formatPublishedDate(dateString?: string): string {
    if (!dateString) return '';

    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffTime = Math.abs(now.getTime() - date.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) return '1 day ago';
      if (diffDays < 30) return `${diffDays} days ago`;
      if (diffDays < 365) {
        const months = Math.floor(diffDays / 30);
        return months === 1 ? '1 month ago' : `${months} months ago`;
      }

      const years = Math.floor(diffDays / 365);
      return years === 1 ? '1 year ago' : `${years} years ago`;
    } catch (error) {
      return dateString; // Return original string if parsing fails
    }
  }

  private getConfidenceLevel(confidence: number): string {
    if (confidence >= 0.8) return 'High Confidence';
    if (confidence >= 0.6) return 'Moderate Confidence';
    if (confidence >= 0.4) return 'Low Confidence';
    return 'Very Low Confidence';
  }

  private getVerdictDisplay(verdict: string): string {
    const verdictMap: Record<string, string> = {
      'true': 'Verified as True',
      'false': 'Verified as False',
      'partially_true': 'Partially True',
      'needs_verification': 'Needs Further Verification',
      'disputed': 'Disputed Information'
    };
    return verdictMap[verdict] || 'Unknown Status';
  }

  private getConfidenceColorClass(confidence: number): string {
    if (confidence >= 0.8) return 'truthtab-high-confidence';
    if (confidence >= 0.6) return 'truthtab-moderate-confidence';
    if (confidence >= 0.4) return 'truthtab-low-confidence';
    return 'truthtab-very-low-confidence';
  }

  private getVerdictColorClass(verdict: string): string {
    const classMap: Record<string, string> = {
      'true': 'truthtab-verdict-true',
      'false': 'truthtab-verdict-false',
      'partially_true': 'truthtab-verdict-partial',
      'needs_verification': 'truthtab-verdict-uncertain',
      'disputed': 'truthtab-verdict-disputed'
    };
    return classMap[verdict] || 'truthtab-verdict-unknown';
  }

  private getVerdictIcon(verdict: string): string {
    const iconMap: Record<string, string> = {
      'true': '✓',
      'false': '✗',
      'partially_true': '◒',
      'needs_verification': '?',
      'disputed': '⚠'
    };
    return iconMap[verdict] || '•';
  }

  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  private formatVerificationTimestamp(timestamp: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - timestamp.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMinutes / 60);

    if (diffMinutes < 1) return 'just now';
    if (diffMinutes === 1) return '1 minute ago';
    if (diffMinutes < 60) return `${diffMinutes} minutes ago`;
    if (diffHours === 1) return '1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;

    // For older timestamps, show date and time
    return timestamp.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  private setupBreakingNewsEventListeners(): void {
    // Listen for re-verification requests from the disclaimer
    this.breakingNewsDisclaimer.getElement().addEventListener('truthtab:reverify-breaking-news', (event: Event) => {
      const customEvent = event as CustomEvent;
      this.logger.debug('Breaking news re-verification requested:', customEvent.detail);

      // Emit re-verification event to the parent component
      const reverifyEvent = new CustomEvent('truthtab:retry-verification', {
        bubbles: true,
        detail: {
          ...customEvent.detail,
          isBreakingNewsRetry: true,
          originalText: this.state.result?.text
        }
      });

      this.element.dispatchEvent(reverifyEvent);
    });
  }

  private injectStyles(): void {
    const styleId = 'truthtab-verification-results-styles';

    if (document.getElementById(styleId)) {
      return;
    }

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .truthtab-verification-results {
        width: 100%;
        font-family: inherit;
      }

      /* Placeholder state */
      .truthtab-verification-placeholder {
        text-align: center;
        padding: 40px 20px;
        color: #666;
      }

      .truthtab-verification-icon {
        font-size: 48px;
        margin-bottom: 16px;
        opacity: 0.6;
      }

      .truthtab-verification-message {
        font-size: 16px;
        font-weight: 500;
        margin-bottom: 8px;
        color: #333;
      }

      .truthtab-verification-subtitle {
        font-size: 13px;
        color: #666;
        line-height: 1.4;
      }

      /* Loading state */
      .truthtab-verification-loading {
        text-align: center;
        padding: 30px 20px;
      }

      .truthtab-loading-spinner {
        width: 32px;
        height: 32px;
        border: 3px solid #e0e0e0;
        border-top: 3px solid #1a73e8;
        border-radius: 50%;
        animation: truthtab-spin 1s linear infinite;
        margin: 0 auto 16px;
      }

      @keyframes truthtab-spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }

      .truthtab-loading-message {
        font-size: 16px;
        font-weight: 500;
        margin-bottom: 20px;
        color: #333;
      }

      .truthtab-loading-progress {
        max-width: 250px;
        margin: 0 auto;
      }

      .truthtab-progress-bar {
        width: 100%;
        height: 6px;
        background: #e0e0e0;
        border-radius: 3px;
        overflow: hidden;
        margin-bottom: 8px;
      }

      .truthtab-progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #1a73e8, #4285f4);
        border-radius: 3px;
        animation: truthtab-progress 2s ease-in-out infinite;
      }

      @keyframes truthtab-progress {
        0% { width: 0%; }
        50% { width: 70%; }
        100% { width: 100%; }
      }

      .truthtab-progress-text {
        font-size: 12px;
        color: #666;
      }

      /* Error state */
      .truthtab-verification-error {
        text-align: center;
        padding: 30px 20px;
      }

      .truthtab-error-icon {
        font-size: 40px;
        margin-bottom: 16px;
      }

      .truthtab-error-title {
        font-size: 16px;
        font-weight: 600;
        color: #d93025;
        margin-bottom: 8px;
      }

      .truthtab-error-message {
        font-size: 14px;
        color: #666;
        margin-bottom: 20px;
        line-height: 1.4;
      }

      .truthtab-retry-btn {
        background: #1a73e8;
        color: white;
        border: none;
        padding: 8px 16px;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.2s ease;
      }

      .truthtab-retry-btn:hover {
        background: #1557b0;
      }

      /* Results display */
      .truthtab-verification-result {
        padding: 20px;
      }

      .truthtab-claim-display {
        margin-bottom: 20px;
        padding: 16px;
        background: #f8f9fa;
        border-radius: 8px;
        border-left: 4px solid #1a73e8;
      }

      .truthtab-claim-title {
        font-size: 14px;
        font-weight: 600;
        color: #333;
        margin-bottom: 8px;
      }

      .truthtab-claim-text {
        font-size: 15px;
        line-height: 1.5;
        color: #555;
        margin: 0;
        font-style: italic;
      }

      /* Verification timestamp */
      .truthtab-verification-timestamp {
        margin-bottom: 16px;
        padding: 12px 16px;
        background: #f8f9fa;
        border-radius: 6px;
        border: 1px solid #e9ecef;
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 12px;
      }

      .truthtab-timestamp-icon {
        font-size: 14px;
        opacity: 0.7;
      }

      .truthtab-timestamp-info {
        display: flex;
        align-items: center;
        gap: 6px;
        flex: 1;
      }

      .truthtab-timestamp-label {
        color: #666;
        font-weight: 500;
      }

      .truthtab-timestamp-value {
        color: #333;
        font-weight: 600;
      }

      .truthtab-timestamp-warning {
        display: flex;
        align-items: center;
        gap: 4px;
        color: #f57c00;
        font-size: 11px;
        font-weight: 500;
        padding: 2px 6px;
        background: rgba(255, 193, 7, 0.1);
        border-radius: 10px;
        border: 1px solid rgba(255, 193, 7, 0.3);
      }

      .truthtab-warning-icon {
        font-size: 10px;
      }

      /* Confidence indicator */
      .truthtab-confidence-indicator {
        margin-bottom: 20px;
        padding: 16px;
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
      }

      .truthtab-confidence-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }

      .truthtab-confidence-label {
        font-size: 14px;
        font-weight: 500;
        color: #333;
      }

      .truthtab-confidence-percentage {
        font-size: 16px;
        font-weight: 600;
      }

      .truthtab-confidence-bar {
        width: 100%;
        height: 8px;
        background: #e0e0e0;
        border-radius: 4px;
        overflow: hidden;
        margin-bottom: 8px;
      }

      .truthtab-confidence-fill {
        height: 100%;
        border-radius: 4px;
        transition: width 0.5s ease;
      }

      .truthtab-confidence-description {
        font-size: 12px;
        color: #666;
        margin: 0;
      }

      /* Confidence level colors */
      .truthtab-high-confidence {
        color: #137333;
        background: #137333;
      }

      .truthtab-moderate-confidence {
        color: #f57c00;
        background: #f57c00;
      }

      .truthtab-low-confidence {
        color: #d93025;
        background: #d93025;
      }

      .truthtab-very-low-confidence {
        color: #5f6368;
        background: #5f6368;
      }

      /* Verification summary */
      .truthtab-verification-summary {
        margin-bottom: 20px;
        padding: 16px;
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
      }

      .truthtab-verdict-indicator {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
      }

      .truthtab-verdict-icon {
        font-size: 18px;
        font-weight: bold;
      }

      .truthtab-verdict-text {
        font-size: 16px;
        font-weight: 600;
      }

      .truthtab-reasoning {
        font-size: 14px;
        line-height: 1.5;
        color: #555;
        margin: 0;
      }

      /* Verdict colors */
      .truthtab-verdict-true {
        color: #137333;
      }

      .truthtab-verdict-false {
        color: #d93025;
      }

      .truthtab-verdict-partial {
        color: #f57c00;
      }

      .truthtab-verdict-uncertain {
        color: #1a73e8;
      }

      .truthtab-verdict-disputed {
        color: #a142f4;
      }

      .truthtab-verdict-unknown {
        color: #5f6368;
      }

      /* Sources section */
      .truthtab-sources-section {
        border-top: 1px solid #e0e0e0;
        padding-top: 16px;
      }

      .truthtab-sources-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
      }

      .truthtab-sources-title {
        font-size: 14px;
        font-weight: 600;
        color: #333;
        margin: 0;
      }

      .truthtab-sources-toggle {
        background: none;
        border: 1px solid #e0e0e0;
        border-radius: 4px;
        padding: 4px 8px;
        font-size: 12px;
        color: #666;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 4px;
        transition: all 0.2s ease;
      }

      .truthtab-sources-toggle:hover {
        background: #f5f5f5;
        border-color: #ccc;
      }

      .truthtab-toggle-icon {
        transition: transform 0.2s ease;
      }

      .truthtab-sources-toggle[aria-expanded="false"] .truthtab-toggle-icon {
        transform: rotate(-90deg);
      }

      .truthtab-sources-list {
        transition: all 0.3s ease;
        overflow: hidden;
      }

      .truthtab-sources-list.truthtab-collapsed {
        max-height: 0;
        opacity: 0;
        margin: 0;
        padding: 0;
      }

      .truthtab-source-item {
        padding: 12px;
        border: 1px solid #e0e0e0;
        border-radius: 6px;
        margin-bottom: 8px;
        background: #fafafa;
        transition: all 0.2s ease;
        position: relative;
      }

      .truthtab-source-item:last-child {
        margin-bottom: 0;
      }

      .truthtab-source-item::before {
        content: attr(data-source-rank);
        position: absolute;
        top: -6px;
        left: 8px;
        background: #1a73e8;
        color: white;
        font-size: 10px;
        font-weight: 600;
        padding: 2px 6px;
        border-radius: 10px;
        line-height: 1;
      }

      /* Source support indicators */
      .truthtab-source-supports {
        border-left: 4px solid #137333;
      }

      .truthtab-source-contradicts {
        border-left: 4px solid #d93025;
      }

      .truthtab-source-neutral {
        border-left: 4px solid #9aa0a6;
      }

      .truthtab-source-supports::before {
        background: #137333;
      }

      .truthtab-source-contradicts::before {
        background: #d93025;
      }

      .truthtab-source-neutral::before {
        background: #9aa0a6;
      }

      .truthtab-source-header {
        margin-bottom: 12px;
      }

      .truthtab-source-title-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        margin-bottom: 6px;
      }

      .truthtab-source-title {
        font-size: 14px;
        font-weight: 500;
        color: #1a73e8;
        text-decoration: none;
        line-height: 1.3;
        flex: 1;
        display: flex;
        align-items: flex-start;
        gap: 6px;
      }

      .truthtab-source-title:hover {
        text-decoration: underline;
      }

      .truthtab-support-icon {
        font-size: 12px;
        font-weight: bold;
        margin-top: 1px;
        flex-shrink: 0;
      }

      .truthtab-supports {
        color: #137333;
      }

      .truthtab-contradicts {
        color: #d93025;
      }

      .truthtab-neutral {
        color: #9aa0a6;
      }

      .truthtab-source-badges {
        display: flex;
        gap: 4px;
        flex-shrink: 0;
      }

      .truthtab-bias-badge {
        font-size: 10px;
        font-weight: 600;
        padding: 2px 6px;
        border-radius: 10px;
        line-height: 1.2;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      .truthtab-bias-left {
        background: #e3f2fd;
        color: #1565c0;
        border: 1px solid #bbdefb;
      }

      .truthtab-bias-center {
        background: #f3e5f5;
        color: #7b1fa2;
        border: 1px solid #e1bee7;
      }

      .truthtab-bias-right {
        background: #ffebee;
        color: #c62828;
        border: 1px solid #ffcdd2;
      }

      .truthtab-bias-mixed {
        background: #fff3e0;
        color: #f57c00;
        border: 1px solid #ffcc02;
      }

      .truthtab-bias-unknown {
        background: #f5f5f5;
        color: #666;
        border: 1px solid #e0e0e0;
      }

      .truthtab-source-meta {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 12px;
        color: #666;
      }

      .truthtab-source-domain {
        font-weight: 500;
      }

      .truthtab-source-date {
        color: #999;
      }

      .truthtab-source-excerpt {
        margin: 12px 0;
        padding: 8px 12px;
        background: white;
        border-radius: 4px;
        border-left: 3px solid #e0e0e0;
      }

      .truthtab-source-excerpt p {
        font-size: 13px;
        line-height: 1.4;
        color: #555;
        margin: 0;
        font-style: italic;
      }

      .truthtab-source-metrics {
        display: flex;
        gap: 16px;
        margin-top: 8px;
      }

      .truthtab-metric {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 11px;
      }

      .truthtab-metric-label {
        font-weight: 500;
        color: #666;
        min-width: 60px;
      }

      .truthtab-metric-bar {
        flex: 1;
        height: 4px;
        background: #e0e0e0;
        border-radius: 2px;
        overflow: hidden;
      }

      .truthtab-metric-fill {
        height: 100%;
        background: linear-gradient(90deg, #1a73e8, #4285f4);
        border-radius: 2px;
        transition: width 0.5s ease;
      }

      .truthtab-metric-value {
        font-weight: 600;
        color: #333;
        min-width: 30px;
        text-align: right;
      }

      .truthtab-no-sources {
        text-align: center;
        padding: 20px;
        color: #666;
        font-style: italic;
      }

      /* Dark mode support */
      @media (prefers-color-scheme: dark) {
        .truthtab-verification-placeholder,
        .truthtab-verification-loading,
        .truthtab-verification-error {
          color: #e0e0e0;
        }

        .truthtab-verification-message,
        .truthtab-claim-title,
        .truthtab-confidence-label,
        .truthtab-sources-title {
          color: #e0e0e0;
        }

        .truthtab-claim-display {
          background: #3c4043;
          border-left-color: #4285f4;
        }

        .truthtab-claim-text {
          color: #bdc1c6;
        }

        .truthtab-confidence-indicator,
        .truthtab-verification-summary {
          background: #3c4043;
          border-color: #5f6368;
        }

        .truthtab-source-item {
          background: #3c4043;
          border-color: #5f6368;
        }

        .truthtab-sources-toggle {
          border-color: #5f6368;
          color: #bdc1c6;
        }

        .truthtab-sources-toggle:hover {
          background: #5f6368;
          border-color: #80868b;
        }

        .truthtab-source-excerpt {
          background: #2d2d2d;
          border-left-color: #5f6368;
        }

        .truthtab-source-excerpt p {
          color: #bdc1c6;
        }

        .truthtab-reasoning {
          color: #bdc1c6;
        }

        .truthtab-source-meta,
        .truthtab-metric-label,
        .truthtab-metric-value {
          color: #9aa0a6;
        }

        .truthtab-bias-left {
          background: #1a237e;
          color: #90caf9;
          border-color: #3f51b5;
        }

        .truthtab-bias-center {
          background: #4a148c;
          color: #ce93d8;
          border-color: #7b1fa2;
        }

        .truthtab-bias-right {
          background: #b71c1c;
          color: #ef9a9a;
          border-color: #d32f2f;
        }

        .truthtab-bias-mixed {
          background: #e65100;
          color: #ffcc02;
          border-color: #ff9800;
        }

        .truthtab-bias-unknown {
          background: #424242;
          color: #bdbdbd;
          border-color: #616161;
        }
      }

      /* Responsive design */
      @media (max-width: 480px) {
        .truthtab-verification-result {
          padding: 16px;
        }

        .truthtab-claim-display,
        .truthtab-confidence-indicator,
        .truthtab-verification-summary {
          padding: 12px;
        }

        .truthtab-source-header {
          flex-direction: column;
          align-items: flex-start;
          gap: 4px;
        }

        .truthtab-source-metrics {
          flex-direction: column;
          gap: 4px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  public showLoading(): void {
    this.state.isLoading = true;
    this.state.hasError = false;
    this.state.result = undefined as FactCheckResult | undefined;
    this.element.innerHTML = this.getLoadingTemplate();
    this.logger.debug('Showing loading state');
  }

  public showError(message: string): void {
    this.state.isLoading = false;
    this.state.hasError = true;
    this.state.errorMessage = message;
    this.state.result = undefined as FactCheckResult | undefined;
    this.element.innerHTML = this.getErrorTemplate(message);
    this.setupErrorEventListeners();
    this.logger.debug('Showing error state:', message);
  }

  public showResult(result: FactCheckResult): void {
    // Analyze breaking news status
    const breakingNewsAnalysis = BreakingNewsDetector.analyzeBreakingNews();

    this.state.isLoading = false;
    this.state.hasError = false;
    this.state.result = result;
    this.state.breakingNewsAnalysis = breakingNewsAnalysis;
    this.state.showTimestamps = BreakingNewsDetector.shouldShowTimestamp(breakingNewsAnalysis);

    // Show or hide breaking news disclaimer
    if (breakingNewsAnalysis.isBreakingNews || breakingNewsAnalysis.isRapidlyUpdating) {
      const disclaimerMessage = BreakingNewsDetector.getDisclaimerMessage(breakingNewsAnalysis);
      this.breakingNewsDisclaimer.show(breakingNewsAnalysis, disclaimerMessage);
    } else {
      this.breakingNewsDisclaimer.hide();
    }

    this.element.innerHTML = this.getResultTemplate(result);
    this.setupResultEventListeners();
    this.setupBreakingNewsEventListeners();
    this.logger.debug('Showing verification result for:', result.text, {
      isBreakingNews: breakingNewsAnalysis.isBreakingNews,
      showTimestamps: this.state.showTimestamps
    });
  }

  public showDefault(): void {
    this.state.isLoading = false;
    this.state.hasError = false;
    this.state.result = undefined as FactCheckResult | undefined;
    this.element.innerHTML = this.getDefaultTemplate();
    this.logger.debug('Showing default state');
  }

  private setupErrorEventListeners(): void {
    const retryBtn = this.element.querySelector('[data-action="retry"]') as HTMLElement;
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        this.logger.debug('Retry button clicked');
        // Emit custom event for retry action
        const retryEvent = new CustomEvent('truthtab:retry-verification', {
          bubbles: true,
          detail: { errorMessage: this.state.errorMessage }
        });
        this.element.dispatchEvent(retryEvent);
      });
    }
  }

  private setupResultEventListeners(): void {
    // Setup sources toggle functionality
    const sourcesToggle = this.element.querySelector('[data-action="toggle-sources"]') as HTMLElement;
    const sourcesList = this.element.querySelector('[data-sources-list]') as HTMLElement;

    if (sourcesToggle && sourcesList) {
      sourcesToggle.addEventListener('click', () => {
        const isExpanded = sourcesToggle.getAttribute('aria-expanded') === 'true';
        const newExpandedState = !isExpanded;

        // Update aria-expanded attribute
        sourcesToggle.setAttribute('aria-expanded', newExpandedState.toString());

        // Update toggle text and icon
        const toggleText = sourcesToggle.querySelector('.truthtab-toggle-text');
        if (toggleText) {
          toggleText.textContent = newExpandedState ? 'Collapse' : 'Expand';
        }

        // Toggle the collapsed class
        if (newExpandedState) {
          sourcesList.classList.remove('truthtab-collapsed');
        } else {
          sourcesList.classList.add('truthtab-collapsed');
        }

        this.logger.debug('Sources section toggled:', newExpandedState ? 'expanded' : 'collapsed');
      });

      // Setup keyboard navigation for toggle button
      sourcesToggle.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          sourcesToggle.click();
        }
      });
    }

    // Prevent clicks on source links from triggering parent events
    const sourceLinks = this.element.querySelectorAll('.truthtab-source-title');
    sourceLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        // Allow the link to open normally
        e.stopPropagation();
        this.logger.debug('Source link clicked:', (e.target as HTMLElement).textContent);
      });
    });
  }

  public getElement(): HTMLElement {
    return this.element;
  }

  public getState(): VerificationResultsState {
    return { ...this.state };
  }

  public destroy(): void {
    // Clean up breaking news disclaimer
    if (this.breakingNewsDisclaimer) {
      this.breakingNewsDisclaimer.destroy();
    }

    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }

    const styleElement = document.getElementById('truthtab-verification-results-styles');
    if (styleElement) {
      styleElement.remove();
    }

    this.logger.debug('VerificationResults destroyed');
  }
}