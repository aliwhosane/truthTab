import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DOMUtils } from '@/content-scripts/dom-utils';

// Mock Chrome APIs
global.chrome = {
  runtime: {
    sendMessage: vi.fn(),
  },
} as any;

describe('DOMUtils', () => {
  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';
    document.head.innerHTML = '';

    // Reset window location
    Object.defineProperty(window, 'location', {
      value: {
        href: 'https://example.com/test-article',
        hostname: 'example.com',
        protocol: 'https:'
      },
      writable: true
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('extractTextContent', () => {
    it('should extract text content from element', () => {
      const div = document.createElement('div');
      div.textContent = 'Test content';
      document.body.appendChild(div);

      const text = DOMUtils.extractTextContent(div);
      expect(text).toBe('Test content');
    });

    it('should handle empty elements', () => {
      const div = document.createElement('div');
      const text = DOMUtils.extractTextContent(div);
      expect(text).toBe('');
    });

    it('should skip script and style elements', () => {
      const script = document.createElement('script');
      script.textContent = 'console.log("test")';

      const text = DOMUtils.extractTextContent(script);
      expect(text).toBe('');
    });

    it('should handle text nodes', () => {
      const textNode = document.createTextNode('Direct text');
      const text = DOMUtils.extractTextContent(textNode as any);
      expect(text).toBe('Direct text');
    });
  });

  describe('findMainContent', () => {
    it('should find main content using semantic selectors', () => {
      document.body.innerHTML = `
        <header>Header content</header>
        <main>
          <p>This is the main content of the article.</p>
          <p>Another paragraph with substantial text content.</p>
        </main>
        <aside>Sidebar content</aside>
      `;

      const mainContent = DOMUtils.findMainContent();
      expect(mainContent?.tagName).toBe('MAIN');
    });

    it('should find article content', () => {
      document.body.innerHTML = `
        <div class="header">Header</div>
        <article>
          <h1>Article Title</h1>
          <p>This is article content with enough text to be considered significant.</p>
        </article>
      `;

      const mainContent = DOMUtils.findMainContent();
      expect(mainContent?.tagName).toBe('ARTICLE');
    });

    it('should find content by class names', () => {
      document.body.innerHTML = `
        <div class="navigation">Nav</div>
        <div class="main-content">
          <p>Main content area with substantial text that should be detected as the primary content.</p>
        </div>
      `;

      const mainContent = DOMUtils.findMainContent();
      expect(mainContent?.className).toBe('main-content');
    });

    it('should find largest text container as fallback', () => {
      document.body.innerHTML = `
        <div class="small">Short text</div>
        <div class="large">
          <p>This is a much longer piece of content that contains substantial text.</p>
          <p>Multiple paragraphs with enough content to be considered the main content area.</p>
          <p>Even more text to ensure this is selected as the primary content.</p>
        </div>
      `;

      const mainContent = DOMUtils.findMainContent();
      expect(mainContent?.className).toBe('large');
    });
  });

  describe('extractPageMetadata', () => {
    it('should extract basic metadata', () => {
      document.title = 'Test Article Title';

      const metadata = DOMUtils.extractPageMetadata();

      expect(metadata.title).toBe('Test Article Title');
      expect(metadata.url).toBe('https://example.com/test-article');
      expect(metadata.domain).toBe('example.com');
    });

    it('should extract Open Graph title', () => {
      const ogTitle = document.createElement('meta');
      ogTitle.setAttribute('property', 'og:title');
      ogTitle.setAttribute('content', 'OG Title');
      document.head.appendChild(ogTitle);

      const metadata = DOMUtils.extractPageMetadata();
      expect(metadata.title).toBe('OG Title');
    });

    it('should extract author from meta tag', () => {
      const authorMeta = document.createElement('meta');
      authorMeta.setAttribute('name', 'author');
      authorMeta.setAttribute('content', 'John Doe');
      document.head.appendChild(authorMeta);

      const metadata = DOMUtils.extractPageMetadata();
      expect(metadata.author).toBe('John Doe');
    });

    it('should extract published date', () => {
      const dateMeta = document.createElement('meta');
      dateMeta.setAttribute('property', 'article:published_time');
      dateMeta.setAttribute('content', '2023-01-01T12:00:00Z');
      document.head.appendChild(dateMeta);

      const metadata = DOMUtils.extractPageMetadata();
      expect(metadata.publishedDate).toEqual(new Date('2023-01-01T12:00:00Z'));
    });

    it('should extract site name', () => {
      const siteMeta = document.createElement('meta');
      siteMeta.setAttribute('property', 'og:site_name');
      siteMeta.setAttribute('content', 'Example News');
      document.head.appendChild(siteMeta);

      const metadata = DOMUtils.extractPageMetadata();
      expect(metadata.siteName).toBe('Example News');
    });
  });

  describe('analyzeContent', () => {
    it('should analyze article content', () => {
      document.body.innerHTML = `
        <article>
          <h1>Breaking News: Major Discovery</h1>
          <p>Scientists have made a groundbreaking discovery that could change everything.</p>
          <p>The research, published in Nature journal, shows significant evidence.</p>
          <p>Dr. Smith stated that the findings are unprecedented in the field.</p>
          <p>This discovery has implications for future research and development.</p>
        </article>
      `;

      const analysis = DOMUtils.analyzeContent();

      expect(analysis.isArticle).toBe(true);
      expect(analysis.wordCount).toBeGreaterThan(20);
      expect(analysis.hasStructuredContent).toBe(true);
      expect(analysis.confidence).toBeGreaterThan(50);
      expect(analysis.contentType).toBe('article');
    });

    it('should detect insufficient content', () => {
      document.body.innerHTML = `
        <div>
          <p>Short text.</p>
        </div>
      `;

      const analysis = DOMUtils.analyzeContent();

      expect(analysis.isArticle).toBe(false);
      expect(analysis.wordCount).toBeLessThan(10);
      expect(analysis.confidence).toBeLessThan(50);
    });

    it('should analyze text density', () => {
      document.body.innerHTML = `
        <div>
          <p>This is a paragraph with substantial text content for analysis.</p>
          <p>Another paragraph with more text to increase the text density ratio.</p>
        </div>
      `;

      const analysis = DOMUtils.analyzeContent();
      expect(analysis.textDensity).toBeGreaterThan(0);
    });

    it('should detect structured content', () => {
      document.body.innerHTML = `
        <article>
          <h1>Article Title</h1>
          <h2>Section Header</h2>
          <p>Article content paragraph.</p>
          <section>
            <h3>Subsection</h3>
            <p>More content text.</p>
          </section>
        </article>
      `;

      const analysis = DOMUtils.analyzeContent();
      expect(analysis.hasStructuredContent).toBe(true);
    });
  });

  describe('getSelectedTextNodes', () => {
    it('should return empty array for no selection', () => {
      const mockSelection = {
        rangeCount: 0,
        getRangeAt: vi.fn()
      } as any;

      const textNodes = DOMUtils.getSelectedTextNodes(mockSelection);
      expect(textNodes).toEqual([]);
    });

    it('should handle selection with text nodes', () => {
      document.body.innerHTML = '<p>Test text content</p>';

      const mockRange = {
        commonAncestorContainer: document.body,
        intersectsNode: vi.fn().mockReturnValue(true)
      };

      const mockSelection = {
        rangeCount: 1,
        getRangeAt: vi.fn().mockReturnValue(mockRange)
      } as any;

      // Mock TreeWalker
      const mockTreeWalker = {
        nextNode: vi.fn()
          .mockReturnValueOnce(document.createTextNode('Test text'))
          .mockReturnValueOnce(null)
      };

      vi.spyOn(document, 'createTreeWalker').mockReturnValue(mockTreeWalker as any);

      const textNodes = DOMUtils.getSelectedTextNodes(mockSelection);
      expect(textNodes.length).toBeGreaterThan(0);
    });
  });

  describe('detectContentRestrictions', () => {
    it('should detect paywall restrictions', () => {
      document.body.innerHTML = `
        <div class="paywall">Subscribe to continue reading</div>
        <article>Article content</article>
      `;

      const restrictions = DOMUtils.detectContentRestrictions();
      expect(restrictions).toContain('paywall');
    });

    it('should detect content gating', () => {
      document.body.innerHTML = `
        <div class="login-required">Please log in to view this content</div>
        <article>Article content</article>
      `;

      const restrictions = DOMUtils.detectContentRestrictions();
      expect(restrictions).toContain('content-gate');
    });

    it('should detect loading states', () => {
      document.body.innerHTML = `
        <div class="loading">Loading content...</div>
        <article>Article content</article>
      `;

      const restrictions = DOMUtils.detectContentRestrictions();
      expect(restrictions).toContain('loading');
    });

    it('should return empty array for no restrictions', () => {
      document.body.innerHTML = `
        <article>
          <h1>Free Article</h1>
          <p>This content is freely accessible.</p>
        </article>
      `;

      const restrictions = DOMUtils.detectContentRestrictions();
      expect(restrictions).toEqual([]);
    });
  });

  describe('createElement', () => {
    it('should create element with attributes', () => {
      const element = DOMUtils.createElement('div', {
        'class': 'test-class',
        'id': 'test-id',
        'data-test': 'test-value'
      });

      expect(element.tagName).toBe('DIV');
      expect(element.className).toBe('test-class');
      expect(element.id).toBe('test-id');
      expect(element.getAttribute('data-test')).toBe('test-value');
    });

    it('should create element without attributes', () => {
      const element = DOMUtils.createElement('span');
      expect(element.tagName).toBe('SPAN');
    });
  });

  describe('addEventListener', () => {
    it('should add and remove event listener', () => {
      const element = document.createElement('div');
      const handler = vi.fn();

      const cleanup = DOMUtils.addEventListener(element, 'click', handler);

      element.click();
      expect(handler).toHaveBeenCalledTimes(1);

      cleanup();
      element.click();
      expect(handler).toHaveBeenCalledTimes(1); // Should not be called again
    });

    it('should handle addEventListener errors gracefully', () => {
      const element = {
        addEventListener: vi.fn().mockImplementation(() => {
          throw new Error('Event listener error');
        }),
        removeEventListener: vi.fn()
      } as any;

      expect(() => {
        DOMUtils.addEventListener(element, 'click', vi.fn());
      }).not.toThrow();
    });
  });
});