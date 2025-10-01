/**
 * Unit tests for BreakingNewsDetector
 * Testing breaking news detection across different scenarios and news sources
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { BreakingNewsDetector, BreakingNewsAnalysis } from '@/utils/breaking-news-detector';

// Mock DOMUtils
vi.mock('@/content-scripts/dom-utils', () => ({
  DOMUtils: {
    extractPageMetadata: vi.fn(),
    analyzeContent: vi.fn()
  }
}));

// Mock DOM and window objects
const mockWindow = {
  location: {
    href: 'https://example.com/news/breaking-story',
    hostname: 'example.com'
  }
};

const mockDocument = {
  title: 'Breaking News Test',
  body: {
    textContent: 'This is a breaking news story about recent developments.'
  },
  querySelector: vi.fn(),
  querySelectorAll: vi.fn()
};

// Define global DOM mocks
global.window = mockWindow as any;
global.document = mockDocument as any;

// Import the mocked DOMUtils to control its behavior
import { DOMUtils } from '@/content-scripts/dom-utils';

describe('BreakingNewsDetector', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Set up default mock responses
    vi.mocked(DOMUtils.extractPageMetadata).mockReturnValue({
      title: mockDocument.title,
      url: mockWindow.location.href,
      domain: mockWindow.location.hostname
    });

    vi.mocked(DOMUtils.analyzeContent).mockReturnValue({
      isArticle: true,
      textDensity: 0.8,
      wordCount: 200,
      hasStructuredContent: true,
      confidence: 85,
      contentType: 'news'
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('analyzeBreakingNews', () => {
    it('should detect breaking news from keywords in title', () => {
      mockDocument.title = 'BREAKING: Major incident occurs downtown';
      mockDocument.body.textContent = 'Details are still emerging about this developing story.';

      const result = BreakingNewsDetector.analyzeBreakingNews();

      expect(result.isBreakingNews).toBe(true);
      expect(result.category).toBe('breaking');
      expect(result.confidence).toBeGreaterThan(50);
      expect(result.reasons).toContain('Contains breaking news keywords');
    });

    it('should detect rapidly updating story from recent publication date', () => {
      const recentDate = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2 hours ago

      // Update the mock to return a recent publication date
      vi.mocked(DOMUtils.extractPageMetadata).mockReturnValue({
        title: 'Test Article',
        url: mockWindow.location.href,
        domain: mockWindow.location.hostname,
        publishedDate: recentDate
      });

      const result = BreakingNewsDetector.analyzeBreakingNews();

      expect(result.isRapidlyUpdating).toBe(true);
      expect(result.hoursOld).toBeLessThan(6);
      expect(result.reasons).toContain('Article published 2.0 hours ago');
    });

    it('should detect live coverage indicators', () => {
      mockDocument.title = 'Live Updates: Election Results Coming In';
      mockDocument.body.textContent = 'Follow our live blog for real-time updates as results are announced.';
      mockDocument.querySelector.mockImplementation((selector) => {
        if (selector === '.live-updates' || selector === '.live-blog') {
          return { textContent: 'Live updates section' };
        }
        return null;
      });

      const result = BreakingNewsDetector.analyzeBreakingNews();

      expect(result.isBreakingNews).toBe(true);
      expect(result.category).toBe('live');
      expect(result.reasons).toContain('Contains live update indicators');
      expect(result.reasons).toContain('Page has live update structure');
    });

    it('should detect developing story indicators', () => {
      mockDocument.title = 'Developing Story: Situation continues to unfold';
      mockDocument.body.textContent = 'This is a developing news story. Updates to follow as more details emerge.';

      const result = BreakingNewsDetector.analyzeBreakingNews();

      expect(result.isBreakingNews).toBe(true);
      expect(result.category).toBe('developing');
      expect(result.reasons).toContain('Contains developing story indicators');
    });

    it('should identify news sources correctly', () => {
      mockWindow.location.hostname = 'cnn.com';
      mockWindow.location.href = 'https://cnn.com/breaking/major-event';

      const result = BreakingNewsDetector.analyzeBreakingNews();

      expect(result.reasons).toContain('Published on news website');
      expect(result.reasons).toContain('URL indicates breaking news');
    });

    it('should not flag standard articles as breaking news', () => {
      mockDocument.title = 'Analysis: Understanding the Economic Impact';
      mockDocument.body.textContent = 'This analysis piece examines the long-term economic implications of recent policy changes.';
      mockWindow.location.hostname = 'example.com';
      mockWindow.location.href = 'https://example.com/analysis/economic-impact';

      const result = BreakingNewsDetector.analyzeBreakingNews();

      expect(result.isBreakingNews).toBe(false);
      expect(result.category).toBe('standard');
      expect(result.confidence).toBeLessThan(60);
    });

    it('should handle missing publication dates gracefully', () => {
      // Update the mock to return no publication date
      vi.mocked(DOMUtils.extractPageMetadata).mockReturnValue({
        title: 'Test Article',
        url: mockWindow.location.href,
        domain: mockWindow.location.hostname
        // No publishedDate
      });

      vi.mocked(DOMUtils.analyzeContent).mockReturnValue({
        isArticle: true,
        textDensity: 0.6,
        wordCount: 150,
        hasStructuredContent: false,
        confidence: 60,
        contentType: 'other'
      });

      const result = BreakingNewsDetector.analyzeBreakingNews();

      expect(result.publishedDate).toBeUndefined();
      expect(result.hoursOld).toBeUndefined();
      expect(result.isRapidlyUpdating).toBe(false);
    });
  });

  describe('getDisclaimerMessage', () => {
    it('should return appropriate message for live stories', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: true,
        isRapidlyUpdating: false,
        category: 'live',
        confidence: 85,
        reasons: ['Live coverage detected']
      };

      const message = BreakingNewsDetector.getDisclaimerMessage(analysis);

      expect(message).toContain('Live Story');
      expect(message).toContain('real-time');
    });

    it('should return appropriate message for breaking news', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: true,
        isRapidlyUpdating: false,
        category: 'breaking',
        confidence: 75,
        reasons: ['Breaking news keywords found']
      };

      const message = BreakingNewsDetector.getDisclaimerMessage(analysis);

      expect(message).toContain('Breaking News');
      expect(message).toContain('developing story');
    });

    it('should return appropriate message for developing stories', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: true,
        isRapidlyUpdating: false,
        category: 'developing',
        confidence: 65,
        reasons: ['Developing story indicators']
      };

      const message = BreakingNewsDetector.getDisclaimerMessage(analysis);

      expect(message).toContain('Developing Story');
      expect(message).toContain('incomplete');
    });

    it('should return appropriate message for rapidly updating stories', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: false,
        isRapidlyUpdating: true,
        category: 'standard',
        confidence: 45,
        reasons: ['Recent publication'],
        hoursOld: 3.5
      };

      const message = BreakingNewsDetector.getDisclaimerMessage(analysis);

      expect(message).toContain('Rapidly Updating Story');
      expect(message).toContain('3.5 hours ago');
    });

    it('should return empty string for standard articles', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: false,
        isRapidlyUpdating: false,
        category: 'standard',
        confidence: 30,
        reasons: []
      };

      const message = BreakingNewsDetector.getDisclaimerMessage(analysis);

      expect(message).toBe('');
    });
  });

  describe('shouldShowTimestamp', () => {
    it('should return true for breaking news', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: true,
        isRapidlyUpdating: false,
        category: 'breaking',
        confidence: 75,
        reasons: []
      };

      expect(BreakingNewsDetector.shouldShowTimestamp(analysis)).toBe(true);
    });

    it('should return true for rapidly updating stories', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: false,
        isRapidlyUpdating: true,
        category: 'standard',
        confidence: 45,
        reasons: []
      };

      expect(BreakingNewsDetector.shouldShowTimestamp(analysis)).toBe(true);
    });

    it('should return false for standard articles', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: false,
        isRapidlyUpdating: false,
        category: 'standard',
        confidence: 30,
        reasons: []
      };

      expect(BreakingNewsDetector.shouldShowTimestamp(analysis)).toBe(false);
    });
  });

  describe('getReVerificationInterval', () => {
    it('should return 5 minutes for live stories', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: true,
        isRapidlyUpdating: false,
        category: 'live',
        confidence: 85,
        reasons: []
      };

      expect(BreakingNewsDetector.getReVerificationInterval(analysis)).toBe(5);
    });

    it('should return 15 minutes for breaking news', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: true,
        isRapidlyUpdating: false,
        category: 'breaking',
        confidence: 75,
        reasons: []
      };

      expect(BreakingNewsDetector.getReVerificationInterval(analysis)).toBe(15);
    });

    it('should return 30 minutes for developing stories', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: true,
        isRapidlyUpdating: false,
        category: 'developing',
        confidence: 65,
        reasons: []
      };

      expect(BreakingNewsDetector.getReVerificationInterval(analysis)).toBe(30);
    });

    it('should return 60 minutes for rapidly updating standard stories', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: false,
        isRapidlyUpdating: true,
        category: 'standard',
        confidence: 45,
        reasons: []
      };

      expect(BreakingNewsDetector.getReVerificationInterval(analysis)).toBe(60);
    });

    it('should return 0 for standard articles', () => {
      const analysis: BreakingNewsAnalysis = {
        isBreakingNews: false,
        isRapidlyUpdating: false,
        category: 'standard',
        confidence: 30,
        reasons: []
      };

      expect(BreakingNewsDetector.getReVerificationInterval(analysis)).toBe(0);
    });
  });

  describe('News Source Detection', () => {
    const testCases = [
      {
        name: 'CNN',
        hostname: 'cnn.com',
        url: 'https://cnn.com/2024/01/15/politics/breaking-news-story',
        expectedNewsSource: true
      },
      {
        name: 'BBC',
        hostname: 'bbc.com',
        url: 'https://bbc.com/news/world-12345678',
        expectedNewsSource: true
      },
      {
        name: 'Reuters',
        hostname: 'reuters.com',
        url: 'https://reuters.com/world/breaking-news',
        expectedNewsSource: true
      },
      {
        name: 'Local News',
        hostname: 'localnews.com',
        url: 'https://localnews.com/breaking/incident',
        expectedNewsSource: true
      },
      {
        name: 'Non-news site',
        hostname: 'example.com',
        url: 'https://example.com/blog/post',
        expectedNewsSource: false
      }
    ];

    testCases.forEach(({ name, hostname, url, expectedNewsSource }) => {
      it(`should ${expectedNewsSource ? 'detect' : 'not detect'} ${name} as news source`, () => {
        mockWindow.location.hostname = hostname;
        mockWindow.location.href = url;

        const result = BreakingNewsDetector.analyzeBreakingNews();

        if (expectedNewsSource) {
          expect(result.reasons).toContain('Published on news website');
        } else {
          expect(result.reasons).not.toContain('Published on news website');
        }
      });
    });
  });

  describe('URL Pattern Detection', () => {
    const urlPatterns = [
      {
        url: 'https://news.com/breaking/major-incident',
        shouldDetect: true,
        reason: 'Contains breaking in URL'
      },
      {
        url: 'https://example.com/live/election-results',
        shouldDetect: true,
        reason: 'Contains live in URL'
      },
      {
        url: 'https://news.com/developing/story-unfolds',
        shouldDetect: true,
        reason: 'Contains developing in URL'
      },
      {
        url: 'https://news.com/urgent/alert',
        shouldDetect: true,
        reason: 'Contains urgent in URL'
      },
      {
        url: 'https://news.com/politics/analysis',
        shouldDetect: false,
        reason: 'Standard URL pattern'
      }
    ];

    urlPatterns.forEach(({ url, shouldDetect, reason }) => {
      it(`should ${shouldDetect ? 'detect' : 'not detect'} breaking news from URL: ${reason}`, () => {
        mockWindow.location.href = url;

        const result = BreakingNewsDetector.analyzeBreakingNews();

        if (shouldDetect) {
          expect(result.reasons).toContain('URL indicates breaking news');
        } else {
          expect(result.reasons).not.toContain('URL indicates breaking news');
        }
      });
    });
  });
});