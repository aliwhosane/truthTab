/**
 * Breaking News Detection Utility for TruthTab
 * Detects rapidly updating stories and determines when disclaimers should be shown
 */

import { Logger } from '@/shared/logger';
import { DOMUtils } from '@/content-scripts/dom-utils';

export interface BreakingNewsAnalysis {
  isBreakingNews: boolean;
  isRapidlyUpdating: boolean;
  publishedDate?: Date;
  hoursOld?: number;
  confidence: number;
  reasons: string[];
  category: 'developing' | 'breaking' | 'live' | 'standard';
}

export interface BreakingNewsConfig {
  rapidlyUpdatingThresholdHours: number;
  breakingNewsKeywords: string[];
  developingStoryKeywords: string[];
  liveUpdateKeywords: string[];
  newsSourcePatterns: RegExp[];
}

export class BreakingNewsDetector {
  private static logger = new Logger('BreakingNewsDetector');

  private static readonly DEFAULT_CONFIG: BreakingNewsConfig = {
    rapidlyUpdatingThresholdHours: 6,
    breakingNewsKeywords: [
      'breaking', 'urgent', 'live', 'developing', 'just in', 'latest',
      'update', 'alert', 'bulletin', 'flash', 'now', 'moments ago',
      'minutes ago', 'hours ago', 'recently', 'ongoing'
    ],
    developingStoryKeywords: [
      'developing story', 'developing news', 'story developing',
      'updates to follow', 'more details', 'details emerging',
      'story continues', 'ongoing coverage', 'live coverage'
    ],
    liveUpdateKeywords: [
      'live updates', 'live blog', 'live coverage', 'as it happens',
      'minute by minute', 'real time', 'live feed', 'ticker'
    ],
    newsSourcePatterns: [
      /.*news.*/i,
      /.*times.*/i,
      /.*post.*/i,
      /.*herald.*/i,
      /.*tribune.*/i,
      /.*reuters.*/i,
      /.*ap\.org.*/i,
      /.*bbc.*/i,
      /.*cnn.*/i,
      /.*npr.*/i,
      /.*politico.*/i,
      /.*reuters.*/i
    ]
  };

  /**
   * Analyze the current page to determine if it contains breaking news
   */
  static analyzeBreakingNews(config: Partial<BreakingNewsConfig> = {}): BreakingNewsAnalysis {
    const finalConfig = { ...this.DEFAULT_CONFIG, ...config };

    try {
      this.logger.debug('Starting breaking news analysis');

      const metadata = DOMUtils.extractPageMetadata();
      const contentAnalysis = DOMUtils.analyzeContent();

      const result: BreakingNewsAnalysis = {
        isBreakingNews: false,
        isRapidlyUpdating: false,
        confidence: 0,
        reasons: [],
        category: 'standard'
      };

      // Extract and analyze published date
      const dateAnalysis = this.analyzeDateRecency(metadata.publishedDate, finalConfig);
      result.publishedDate = dateAnalysis.publishedDate;
      result.hoursOld = dateAnalysis.hoursOld;
      result.isRapidlyUpdating = dateAnalysis.isRapidlyUpdating;

      // Analyze text content for breaking news indicators
      const textAnalysis = this.analyzeTextContent(finalConfig);

      // Analyze URL and domain for news patterns
      const urlAnalysis = this.analyzeUrlPatterns(finalConfig);

      // Analyze page structure for live/updating indicators
      const structureAnalysis = this.analyzePageStructure();

      // Calculate confidence and determine category
      let confidence = 0;
      const reasons: string[] = [];

      // Date recency factor (40% weight)
      if (dateAnalysis.isRapidlyUpdating) {
        confidence += 40;
        reasons.push(`Article published ${dateAnalysis.hoursOld?.toFixed(1)} hours ago`);
      } else if (dateAnalysis.hoursOld !== undefined && dateAnalysis.hoursOld < 24) {
        confidence += 20;
        reasons.push(`Recent article from ${dateAnalysis.hoursOld?.toFixed(1)} hours ago`);
      }

      // Text content indicators (30% weight)
      if (textAnalysis.hasBreakingKeywords) {
        confidence += 20;
        reasons.push('Contains breaking news keywords');
      }
      if (textAnalysis.hasDevelopingKeywords) {
        confidence += 15;
        reasons.push('Contains developing story indicators');
      }
      if (textAnalysis.hasLiveKeywords) {
        confidence += 25;
        reasons.push('Contains live update indicators');
      }

      // URL and domain patterns (20% weight)
      if (urlAnalysis.isNewsSource) {
        confidence += 10;
        reasons.push('Published on news website');
      }
      if (urlAnalysis.hasBreakingPath) {
        confidence += 15;
        reasons.push('URL indicates breaking news');
      }

      // Page structure indicators (10% weight)
      if (structureAnalysis.hasLiveIndicators) {
        confidence += 10;
        reasons.push('Page has live update structure');
      }
      if (structureAnalysis.hasTimestamps) {
        confidence += 5;
        reasons.push('Page contains recent timestamps');
      }

      // Determine final classification
      result.confidence = Math.min(confidence, 100);
      result.reasons = reasons;

      // Classify based on confidence and specific indicators
      if (textAnalysis.hasLiveKeywords || structureAnalysis.hasLiveIndicators) {
        result.category = 'live';
        result.isBreakingNews = true;
      } else if (textAnalysis.hasBreakingKeywords && confidence > 50) {
        result.category = 'breaking';
        result.isBreakingNews = true;
      } else if (textAnalysis.hasDevelopingKeywords || (dateAnalysis.isRapidlyUpdating && confidence > 40)) {
        result.category = 'developing';
        result.isBreakingNews = true;
      } else {
        result.category = 'standard';
        result.isBreakingNews = confidence > 60; // High threshold for standard classification
      }

      this.logger.debug('Breaking news analysis complete', {
        isBreakingNews: result.isBreakingNews,
        category: result.category,
        confidence: result.confidence,
        isRapidlyUpdating: result.isRapidlyUpdating,
        hoursOld: result.hoursOld
      });

      return result;

    } catch (error) {
      this.logger.error('Failed to analyze breaking news', { error });
      return {
        isBreakingNews: false,
        isRapidlyUpdating: false,
        confidence: 0,
        reasons: ['Analysis failed due to error'],
        category: 'standard'
      };
    }
  }

  /**
   * Get appropriate disclaimer message based on breaking news analysis
   */
  static getDisclaimerMessage(analysis: BreakingNewsAnalysis): string {
    if (!analysis.isBreakingNews && !analysis.isRapidlyUpdating) {
      return '';
    }

    switch (analysis.category) {
      case 'live':
        return 'Live Story - Information is being updated in real-time and may change rapidly.';

      case 'breaking':
        return 'Breaking News - This is a developing story. Facts may be changing quickly.';

      case 'developing':
        return 'Developing Story - Information may be incomplete as this story continues to evolve.';

      default:
        if (analysis.isRapidlyUpdating) {
          const hours = analysis.hoursOld?.toFixed(1) || 'few';
          return `Rapidly Updating Story - Published ${hours} hours ago. Information may be changing as the story develops.`;
        }
        return 'Recent Story - Information reflects available details at time of verification.';
    }
  }

  /**
   * Check if verification should include timestamp warnings
   */
  static shouldShowTimestamp(analysis: BreakingNewsAnalysis): boolean {
    return analysis.isBreakingNews || analysis.isRapidlyUpdating;
  }

  /**
   * Get recommended re-verification interval in minutes
   */
  static getReVerificationInterval(analysis: BreakingNewsAnalysis): number {
    switch (analysis.category) {
      case 'live':
        return 5; // 5 minutes for live stories
      case 'breaking':
        return 15; // 15 minutes for breaking news
      case 'developing':
        return 30; // 30 minutes for developing stories
      default:
        return analysis.isRapidlyUpdating ? 60 : 0; // 1 hour for rapidly updating, none for standard
    }
  }

  // Private helper methods

  private static analyzeDateRecency(publishedDate: Date | undefined, config: BreakingNewsConfig): {
    publishedDate?: Date;
    hoursOld?: number;
    isRapidlyUpdating: boolean;
  } {
    if (!publishedDate) {
      // Try to extract date from page if not provided
      publishedDate = DOMUtils.extractPageMetadata().publishedDate;
    }

    if (!publishedDate || isNaN(publishedDate.getTime())) {
      return { isRapidlyUpdating: false };
    }

    const now = new Date();
    const diffMs = now.getTime() - publishedDate.getTime();
    const hoursOld = diffMs / (1000 * 60 * 60);

    return {
      publishedDate,
      hoursOld,
      isRapidlyUpdating: hoursOld <= config.rapidlyUpdatingThresholdHours
    };
  }

  private static analyzeTextContent(config: BreakingNewsConfig): {
    hasBreakingKeywords: boolean;
    hasDevelopingKeywords: boolean;
    hasLiveKeywords: boolean;
  } {
    const pageText = document.body.textContent?.toLowerCase() || '';
    const title = document.title.toLowerCase();
    const fullText = `${title} ${pageText}`;

    const hasBreakingKeywords = config.breakingNewsKeywords.some(keyword =>
      fullText.includes(keyword.toLowerCase())
    );

    const hasDevelopingKeywords = config.developingStoryKeywords.some(keyword =>
      fullText.includes(keyword.toLowerCase())
    );

    const hasLiveKeywords = config.liveUpdateKeywords.some(keyword =>
      fullText.includes(keyword.toLowerCase())
    );

    return {
      hasBreakingKeywords,
      hasDevelopingKeywords,
      hasLiveKeywords
    };
  }

  private static analyzeUrlPatterns(config: BreakingNewsConfig): {
    isNewsSource: boolean;
    hasBreakingPath: boolean;
  } {
    const url = window.location.href.toLowerCase();
    const hostname = window.location.hostname.toLowerCase();

    const isNewsSource = config.newsSourcePatterns.some(pattern =>
      pattern.test(hostname)
    );

    const hasBreakingPath = url.includes('breaking') ||
                           url.includes('live') ||
                           url.includes('developing') ||
                           url.includes('urgent');

    return {
      isNewsSource,
      hasBreakingPath
    };
  }

  private static analyzePageStructure(): {
    hasLiveIndicators: boolean;
    hasTimestamps: boolean;
  } {
    // Look for live update indicators in the DOM
    const liveIndicators = [
      '.live-updates',
      '.live-blog',
      '.live-feed',
      '.real-time',
      '.ticker',
      '[data-live]',
      '.updating'
    ];

    const hasLiveIndicators = liveIndicators.some(selector =>
      document.querySelector(selector) !== null
    );

    // Look for recent timestamps
    const timestampSelectors = [
      'time[datetime]',
      '.timestamp',
      '.time-ago',
      '.posted-time',
      '.update-time'
    ];

    let hasTimestamps = false;
    for (const selector of timestampSelectors) {
      const elements = document.querySelectorAll(selector);
      for (const element of elements) {
        const timeText = element.textContent?.toLowerCase() || '';
        if (timeText.includes('ago') || timeText.includes('minutes') || timeText.includes('hours')) {
          hasTimestamps = true;
          break;
        }
      }
      if (hasTimestamps) break;
    }

    return {
      hasLiveIndicators,
      hasTimestamps
    };
  }
}