/**
 * DOM utilities for safe content manipulation in TruthTab content scripts
 * Provides robust DOM interaction patterns for cross-site compatibility
 */

import { Logger } from '@/shared/logger';

export interface TextNode {
  text: string;
  element: HTMLElement;
  offset: number;
  length: number;
}

export interface ContentMetadata {
  title: string;
  url: string;
  domain: string;
  publishedDate?: Date;
  author?: string;
  siteName?: string;
  description?: string;
}

export interface ContentAnalysis {
  isArticle: boolean;
  textDensity: number;
  wordCount: number;
  hasStructuredContent: boolean;
  confidence: number;
  contentType: 'article' | 'blog' | 'news' | 'social' | 'other';
}

export class DOMUtils {
  private static logger = new Logger('DOMUtils');

  /**
   * Safely extract text content from an element, handling various edge cases
   */
  static extractTextContent(element: Element): string {
    try {
      if (!element) return '';

      // Handle different node types
      if (element.nodeType === Node.TEXT_NODE) {
        return element.textContent?.trim() || '';
      }

      // Skip script and style elements
      if (element.tagName === 'SCRIPT' || element.tagName === 'STYLE') {
        return '';
      }

      // Use innerText for better whitespace handling when available
      if ('innerText' in element) {
        return (element as HTMLElement).innerText.trim();
      }

      return element.textContent?.trim() || '';
    } catch (error) {
      this.logger.warn('Failed to extract text content', { error });
      return '';
    }
  }

  /**
   * Find the main content area of a webpage using multiple strategies
   */
  static findMainContent(): HTMLElement | null {
    try {
      // Strategy 1: Look for semantic HTML5 elements
      const semanticSelectors = [
        'main',
        'article',
        '[role="main"]',
        '.main-content',
        '.content',
        '.post-content',
        '.article-content',
        '.entry-content'
      ];

      for (const selector of semanticSelectors) {
        const element = document.querySelector(selector) as HTMLElement;
        if (element && this.hasSignificantTextContent(element)) {
          return element;
        }
      }

      // Strategy 2: Find largest text container
      const allElements = document.querySelectorAll('div, section, article');
      let bestElement: HTMLElement | null = null;
      let maxTextLength = 0;

      for (const element of allElements) {
        const htmlElement = element as HTMLElement;
        const textContent = this.extractTextContent(htmlElement);

        if (textContent.length > maxTextLength &&
            this.isValidContentContainer(htmlElement)) {
          maxTextLength = textContent.length;
          bestElement = htmlElement;
        }
      }

      return bestElement;
    } catch (error) {
      this.logger.error('Failed to find main content', { error });
      return document.body;
    }
  }

  /**
   * Extract comprehensive metadata from the current page
   */
  static extractPageMetadata(): ContentMetadata {
    try {
      const metadata: ContentMetadata = {
        title: this.extractTitle(),
        url: window.location.href,
        domain: window.location.hostname
      };

      // Extract published date
      const publishedDate = this.extractPublishedDate();
      if (publishedDate) {
        metadata.publishedDate = publishedDate;
      }

      // Extract author
      const author = this.extractAuthor();
      if (author) {
        metadata.author = author;
      }

      // Extract site name
      const siteName = this.extractSiteName();
      if (siteName) {
        metadata.siteName = siteName;
      }

      // Extract description
      const description = this.extractDescription();
      if (description) {
        metadata.description = description;
      }

      return metadata;
    } catch (error) {
      this.logger.warn('Failed to extract page metadata', { error });
      return {
        title: document.title || '',
        url: window.location.href,
        domain: window.location.hostname
      };
    }
  }

  /**
   * Analyze content to determine if it's suitable for fact-checking
   */
  static analyzeContent(element?: HTMLElement): ContentAnalysis {
    const targetElement = element || this.findMainContent() || document.body;

    try {
      const textContent = this.extractTextContent(targetElement);
      const wordCount = this.countWords(textContent);
      const textDensity = this.calculateTextDensity(targetElement);
      const hasStructuredContent = this.hasStructuredContent(targetElement);
      const contentType = this.detectContentType();

      // Calculate confidence based on multiple factors
      let confidence = 0;

      // Word count factor (optimal range: 300-3000 words)
      if (wordCount >= 300 && wordCount <= 3000) {
        confidence += 40;
      } else if (wordCount >= 100) {
        confidence += 20;
      }

      // Text density factor (higher is better)
      confidence += Math.min(textDensity * 30, 30);

      // Structured content bonus
      if (hasStructuredContent) {
        confidence += 20;
      }

      // Content type bonus
      if (contentType === 'article' || contentType === 'news') {
        confidence += 10;
      }

      const isArticle = confidence > 50 && wordCount > 100;

      return {
        isArticle,
        textDensity,
        wordCount,
        hasStructuredContent,
        confidence: Math.min(confidence, 100),
        contentType
      };
    } catch (error) {
      this.logger.warn('Failed to analyze content', { error });
      return {
        isArticle: false,
        textDensity: 0,
        wordCount: 0,
        hasStructuredContent: false,
        confidence: 0,
        contentType: 'other'
      };
    }
  }

  /**
   * Get text nodes within a selection range
   */
  static getSelectedTextNodes(selection: Selection): TextNode[] {
    const textNodes: TextNode[] = [];

    try {
      if (!selection.rangeCount) return textNodes;

      const range = selection.getRangeAt(0);
      const walker = document.createTreeWalker(
        range.commonAncestorContainer,
        NodeFilter.SHOW_TEXT,
        {
          acceptNode: (node) => {
            if (range.intersectsNode(node)) {
              return NodeFilter.FILTER_ACCEPT;
            }
            return NodeFilter.FILTER_REJECT;
          }
        }
      );

      let node;
      while (node = walker.nextNode()) {
        const textNode = node as Text;
        const parentElement = textNode.parentElement;

        if (parentElement && textNode.textContent) {
          textNodes.push({
            text: textNode.textContent,
            element: parentElement,
            offset: 0, // Will be calculated by selection handling
            length: textNode.textContent.length
          });
        }
      }
    } catch (error) {
      this.logger.warn('Failed to get selected text nodes', { error });
    }

    return textNodes;
  }

  /**
   * Find elements that might be restricting content access
   */
  static detectContentRestrictions(): string[] {
    const restrictions: string[] = [];

    try {
      // Check for paywall indicators
      const paywallSelectors = [
        '.paywall',
        '.subscription-required',
        '.premium-content',
        '[data-paywall]',
        '.registration-required'
      ];

      for (const selector of paywallSelectors) {
        if (document.querySelector(selector)) {
          restrictions.push('paywall');
          break;
        }
      }

      // Check for content gating
      const gatingSelectors = [
        '.content-gate',
        '.login-required',
        '.signup-wall',
        '.newsletter-gate'
      ];

      for (const selector of gatingSelectors) {
        if (document.querySelector(selector)) {
          restrictions.push('content-gate');
          break;
        }
      }

      // Check for dynamic loading indicators
      const loadingSelectors = [
        '.loading',
        '.skeleton',
        '.placeholder',
        '[data-loading]'
      ];

      for (const selector of loadingSelectors) {
        if (document.querySelector(selector)) {
          restrictions.push('loading');
          break;
        }
      }
    } catch (error) {
      this.logger.warn('Failed to detect content restrictions', { error });
    }

    return restrictions;
  }

  /**
   * Safe element creation with namespace handling
   */
  static createElement(tagName: string, attributes?: Record<string, string>): HTMLElement {
    try {
      const element = document.createElement(tagName);

      if (attributes) {
        for (const [key, value] of Object.entries(attributes)) {
          element.setAttribute(key, value);
        }
      }

      return element;
    } catch (error) {
      this.logger.error('Failed to create element', { tagName, attributes, error });
      throw error;
    }
  }

  /**
   * Safe event listener management
   */
  static addEventListener(
    element: Element | Document | Window,
    event: string,
    handler: EventListener,
    options?: AddEventListenerOptions
  ): () => void {
    try {
      element.addEventListener(event, handler, options);

      // Return cleanup function
      return () => {
        try {
          element.removeEventListener(event, handler, options);
        } catch (error) {
          this.logger.warn('Failed to remove event listener', { event, error });
        }
      };
    } catch (error) {
      this.logger.error('Failed to add event listener', { event, error });
      return () => {}; // No-op cleanup
    }
  }

  // Private helper methods

  private static hasSignificantTextContent(element: HTMLElement): boolean {
    const text = this.extractTextContent(element);
    return text.length > 200 && this.countWords(text) > 50;
  }

  private static isValidContentContainer(element: HTMLElement): boolean {
    // Skip navigation, ads, and other non-content areas
    const excludeClasses = [
      'nav', 'navigation', 'menu', 'sidebar', 'footer', 'header',
      'ad', 'ads', 'advertisement', 'sponsored', 'promo',
      'comment', 'comments', 'share', 'social'
    ];

    const className = element.className.toLowerCase();
    const id = element.id.toLowerCase();

    return !excludeClasses.some(exclude =>
      className.includes(exclude) || id.includes(exclude)
    );
  }

  private static extractTitle(): string {
    // Try multiple sources for title
    const sources = [
      () => document.querySelector('meta[property="og:title"]')?.getAttribute('content'),
      () => document.querySelector('meta[name="twitter:title"]')?.getAttribute('content'),
      () => document.querySelector('h1')?.textContent?.trim(),
      () => document.querySelector('.article-title, .post-title, .entry-title')?.textContent?.trim(),
      () => document.title
    ];

    for (const source of sources) {
      try {
        const title = source();
        if (title && title.length > 0) {
          return title;
        }
      } catch (error) {
        // Continue to next source
      }
    }

    return document.title || '';
  }

  private static extractPublishedDate(): Date | undefined {
    const selectors = [
      'meta[property="article:published_time"]',
      'meta[name="article:published_time"]',
      'meta[name="pubdate"]',
      'meta[name="date"]',
      'time[datetime]',
      'time[pubdate]',
      '.published-date',
      '.post-date',
      '.article-date'
    ];

    for (const selector of selectors) {
      try {
        const element = document.querySelector(selector);
        if (element) {
          const dateStr = element.getAttribute('content') ||
                         element.getAttribute('datetime') ||
                         element.textContent;

          if (dateStr) {
            const date = new Date(dateStr);
            if (!isNaN(date.getTime())) {
              return date;
            }
          }
        }
      } catch (error) {
        // Continue to next selector
      }
    }

    return undefined;
  }

  private static extractAuthor(): string | undefined {
    const selectors = [
      'meta[name="author"]',
      'meta[property="article:author"]',
      '.author',
      '.byline',
      '.article-author',
      '.post-author'
    ];

    for (const selector of selectors) {
      try {
        const element = document.querySelector(selector);
        if (element) {
          const author = element.getAttribute('content') || element.textContent?.trim();
          if (author && author.length > 0) {
            return author;
          }
        }
      } catch (error) {
        // Continue to next selector
      }
    }

    return undefined;
  }

  private static extractSiteName(): string | undefined {
    const sources = [
      () => document.querySelector('meta[property="og:site_name"]')?.getAttribute('content'),
      () => document.querySelector('meta[name="application-name"]')?.getAttribute('content'),
      () => document.querySelector('meta[name="site_name"]')?.getAttribute('content')
    ];

    for (const source of sources) {
      try {
        const siteName = source();
        if (siteName && siteName.length > 0) {
          return siteName;
        }
      } catch (error) {
        // Continue to next source
      }
    }

    return undefined;
  }

  private static extractDescription(): string | undefined {
    const sources = [
      () => document.querySelector('meta[property="og:description"]')?.getAttribute('content'),
      () => document.querySelector('meta[name="description"]')?.getAttribute('content'),
      () => document.querySelector('meta[name="twitter:description"]')?.getAttribute('content')
    ];

    for (const source of sources) {
      try {
        const description = source();
        if (description && description.length > 0) {
          return description;
        }
      } catch (error) {
        // Continue to next source
      }
    }

    return undefined;
  }

  private static countWords(text: string): number {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  }

  private static calculateTextDensity(element: HTMLElement): number {
    try {
      const textContent = this.extractTextContent(element);
      const htmlContent = element.innerHTML;

      if (htmlContent.length === 0) return 0;

      return textContent.length / htmlContent.length;
    } catch (error) {
      return 0;
    }
  }

  private static hasStructuredContent(element: HTMLElement): boolean {
    // Check for article-like structure
    const structureIndicators = [
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', // Headings
      'p', // Paragraphs
      'article', 'section', // Semantic elements
      '.paragraph', '.heading' // Common class patterns
    ];

    let foundIndicators = 0;
    for (const indicator of structureIndicators) {
      if (element.querySelector(indicator)) {
        foundIndicators++;
      }
    }

    return foundIndicators >= 3; // At least 3 different structure types
  }

  private static detectContentType(): ContentAnalysis['contentType'] {
    const url = window.location.href.toLowerCase();
    const title = document.title.toLowerCase();
    const domain = window.location.hostname.toLowerCase();

    // Check URL patterns
    if (url.includes('/article/') || url.includes('/news/') || url.includes('/story/')) {
      return 'news';
    }

    if (url.includes('/blog/') || url.includes('/post/')) {
      return 'blog';
    }

    // Check domain patterns
    if (domain.includes('news') || domain.includes('times') || domain.includes('post')) {
      return 'news';
    }

    if (domain.includes('blog') || domain.includes('medium') || domain.includes('wordpress')) {
      return 'blog';
    }

    // Check for social media patterns
    if (domain.includes('twitter') || domain.includes('facebook') || domain.includes('reddit')) {
      return 'social';
    }

    // Check page structure
    if (document.querySelector('article, .article, .post, .news-article')) {
      return 'article';
    }

    return 'other';
  }
}