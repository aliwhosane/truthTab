import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ContentScriptManager } from '@/content-scripts/content-script-manager';
import { SPAHandler } from '@/content-scripts/spa-handler';
import { TextSelectionManager } from '@/content-scripts/text-selection';
import { ContextMenuManager } from '@/content-scripts/context-menu';
import { ContentDetector } from '@/content-scripts/content-detector';
import { DOMUtils } from '@/content-scripts/dom-utils';

// Mock Chrome APIs
global.chrome = {
  runtime: {
    sendMessage: vi.fn().mockResolvedValue({}),
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn()
    }
  },
  storage: {
    local: {
      get: vi.fn().mockResolvedValue({}),
      set: vi.fn().mockResolvedValue(undefined)
    }
  },
  contextMenus: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    removeAll: vi.fn()
  }
} as any;

// Mock global observers
global.MutationObserver = vi.fn().mockImplementation((callback) => ({
  observe: vi.fn(),
  disconnect: vi.fn(),
  takeRecords: vi.fn().mockReturnValue([])
}));

global.IntersectionObserver = vi.fn().mockImplementation((callback) => ({
  observe: vi.fn(),
  disconnect: vi.fn(),
  unobserve: vi.fn()
}));

describe('Content Scripts Integration', () => {
  let contentScriptManager: ContentScriptManager;
  let spaHandler: SPAHandler;

  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    document.title = 'Test Article';

    // Set up realistic article page
    document.body.innerHTML = `
      <header>
        <nav>Navigation</nav>
      </header>
      <main>
        <article>
          <h1>Breaking News: Major Scientific Discovery</h1>
          <div class="byline">
            <span class="author">Dr. Jane Smith</span>
            <time datetime="2023-12-01">December 1, 2023</time>
          </div>
          <div class="article-content">
            <p>Scientists at the University of Example have made a groundbreaking discovery that could revolutionize our understanding of quantum physics. The research, published in Nature journal, demonstrates a new method for quantum entanglement that is 50% more efficient than previous techniques.</p>
            <p>According to lead researcher Dr. Jane Smith, "This discovery opens up new possibilities for quantum computing and could lead to significant advances in cryptography and telecommunications." The team spent three years developing and testing their methodology.</p>
            <p>The study involved 200 participants across multiple research institutions and was peer-reviewed by leading experts in the field. Initial tests show promising results with potential applications in various industries.</p>
            <p>Future research will focus on scaling the technology for commercial applications. The team expects to publish additional findings within the next six months.</p>
          </div>
        </article>
      </main>
      <aside>
        <div class="related-articles">Related Articles</div>
      </aside>
      <footer>Footer content</footer>
    `;

    // Set up meta tags
    const metaTags = [
      { property: 'og:title', content: 'Breaking News: Major Scientific Discovery' },
      { name: 'author', content: 'Dr. Jane Smith' },
      { property: 'article:published_time', content: '2023-12-01T10:00:00Z' },
      { property: 'og:site_name', content: 'Science News' }
    ];

    metaTags.forEach(tag => {
      const meta = document.createElement('meta');
      if (tag.property) {
        meta.setAttribute('property', tag.property);
      } else {
        meta.setAttribute('name', tag.name);
      }
      meta.setAttribute('content', tag.content);
      document.head.appendChild(meta);
    });

    // Reset window location
    Object.defineProperty(window, 'location', {
      value: {
        href: 'https://sciencenews.com/articles/quantum-discovery-2023',
        hostname: 'sciencenews.com',
        pathname: '/articles/quantum-discovery-2023',
        protocol: 'https:'
      },
      writable: true
    });

    // Reset mocks
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (contentScriptManager) {
      contentScriptManager.destroy();
    }
    if (spaHandler) {
      spaHandler.destroy();
    }
    vi.clearAllMocks();
  });

  describe('Complete System Integration', () => {
    it('should initialize all components successfully on news article', async () => {
      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await expect(contentScriptManager.initialize()).resolves.not.toThrow();

      expect(contentScriptManager.isInitialized()).toBe(true);
      expect(contentScriptManager.isActive()).toBe(true);

      const state = contentScriptManager.getState();
      expect(state.hasValidContent).toBe(true);
      expect(state.contentAnalysis.isSupported).toBe(true);
      expect(state.contentAnalysis.contentType).toBe('article');
    });

    it('should coordinate SPA handler with content script manager', async () => {
      spaHandler = new SPAHandler({
        enableUrlMonitoring: true,
        enableMutationObserver: true,
        enableIntersectionObserver: true,
        debounceDelay: 100,
        mutationThrottle: 200
      });

      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: false, // Let SPA handler manage this
        debugMode: true
      });

      spaHandler.initialize();
      await contentScriptManager.initialize();

      const refreshSpy = vi.spyOn(contentScriptManager, 'refresh');

      // Set up SPA event handling
      spaHandler.onContentChange(() => {
        setTimeout(() => {
          contentScriptManager.refresh();
        }, 500);
      });

      // Simulate content change
      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];
      const mockMutations = [
        {
          type: 'childList',
          addedNodes: [
            {
              nodeType: Node.ELEMENT_NODE,
              tagName: 'P',
              textContent: 'New paragraph added dynamically'
            }
          ],
          removedNodes: [],
          target: document.querySelector('.article-content')
        }
      ];

      mutationObserverCallback(mockMutations);

      // Wait for debounced refresh
      await new Promise(resolve => setTimeout(resolve, 600));

      expect(refreshSpy).toHaveBeenCalled();
    });

    it('should handle complete text selection workflow', async () => {
      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await contentScriptManager.initialize();

      // Mock text selection
      const mockSelection = {
        isCollapsed: false,
        toString: vi.fn().mockReturnValue('Scientists at the University of Example have made a groundbreaking discovery'),
        getRangeAt: vi.fn().mockReturnValue({
          getBoundingClientRect: vi.fn().mockReturnValue({
            top: 200,
            left: 100,
            width: 400,
            height: 20
          }),
          startOffset: 0,
          endOffset: 80,
          commonAncestorContainer: document.querySelector('.article-content'),
          toString: vi.fn().mockReturnValue('Scientists at the University of Example have made a groundbreaking discovery')
        })
      } as any;

      vi.spyOn(window, 'getSelection').mockReturnValue(mockSelection);

      // Simulate selection change
      const selectionEvent = new Event('selectionchange');
      document.dispatchEvent(selectionEvent);

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 100));

      // Check that selection was processed and message sent
      expect(chrome.runtime.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'TEXT_SELECTED',
          payload: expect.objectContaining({
            context: expect.objectContaining({
              selectedText: 'Scientists at the University of Example have made a groundbreaking discovery'
            })
          })
        })
      );
    });

    it('should handle context menu integration with text selection', async () => {
      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await contentScriptManager.initialize();

      // Simulate valid text selection
      const selectionMadeEvent = new CustomEvent('truthtab:selection-made', {
        detail: {
          context: {
            selectedText: 'The research, published in Nature journal, demonstrates a new method for quantum entanglement',
            pageMetadata: {
              title: 'Breaking News: Major Scientific Discovery',
              url: 'https://sciencenews.com/articles/quantum-discovery-2023',
              domain: 'sciencenews.com'
            }
          },
          validation: {
            isValid: true,
            confidence: 85,
            hasFactualContent: true,
            wordCount: 12
          }
        }
      });

      document.dispatchEvent(selectionMadeEvent);

      // Simulate context menu click
      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const contextMenuMessage = {
        type: 'CONTEXT_MENU_CLICKED',
        payload: {
          menuItemId: 'fact-check-selection'
        }
      };

      const sendResponse = vi.fn();
      await messageListener(contextMenuMessage, {}, sendResponse);

      // Should send fact-check request
      expect(chrome.runtime.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'FACT_CHECK_TEXT',
          payload: expect.objectContaining({
            text: 'The research, published in Nature journal, demonstrates a new method for quantum entanglement',
            source: 'context-menu'
          })
        })
      );

      expect(sendResponse).toHaveBeenCalledWith({ status: 'handled' });
    });

    it('should handle SPA navigation and content updates', async () => {
      // Set up SPA-like page
      (window as any).React = { version: '18.0.0' };
      document.body.innerHTML = `
        <div id="app" data-reactroot>
          <div class="router-outlet">
            <article class="content">
              <h1>Initial Article</h1>
              <p>Initial content about technology trends.</p>
            </article>
          </div>
        </div>
      `;

      spaHandler = new SPAHandler({
        enableUrlMonitoring: true,
        enableMutationObserver: true,
        enableIntersectionObserver: true,
        debounceDelay: 50,
        mutationThrottle: 100
      });

      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: false,
        debugMode: true
      });

      spaHandler.initialize();
      await contentScriptManager.initialize();

      const refreshSpy = vi.spyOn(contentScriptManager, 'refresh');

      // Set up coordination
      spaHandler.onUrlChange(() => {
        contentScriptManager.refresh();
      });

      spaHandler.onContentChange((event) => {
        if (['content_added', 'lazy_loaded'].includes(event.type)) {
          setTimeout(() => {
            contentScriptManager.refresh();
          }, 500);
        }
      });

      // Detect SPA
      const spaDetection = spaHandler.detectSPA();
      expect(spaDetection.isSPA).toBe(true);
      expect(spaDetection.indicators).toContain('React detected');

      // Simulate navigation
      const popstateEvent = new PopStateEvent('popstate', {
        state: { page: 'article2' }
      });
      window.dispatchEvent(popstateEvent);

      expect(refreshSpy).toHaveBeenCalled();

      // Simulate content update
      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];
      const newContent = document.createElement('p');
      newContent.textContent = 'Updated article content with new information';

      const mockMutations = [
        {
          type: 'childList',
          addedNodes: [newContent],
          removedNodes: [],
          target: document.querySelector('.content')
        }
      ];

      mutationObserverCallback(mockMutations);

      // Wait for debounced refresh
      await new Promise(resolve => setTimeout(resolve, 600));

      expect(refreshSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('Cross-Site Compatibility', () => {
    it('should work on CNN articles', async () => {
      window.location.hostname = 'cnn.com';
      document.body.innerHTML = `
        <div class="l-container">
          <div class="article__content">
            <h1>CNN Breaking News</h1>
            <p>This is a CNN news article with substantial content for fact-checking purposes.</p>
            <p>The article contains multiple paragraphs with detailed reporting from various sources.</p>
          </div>
        </div>
      `;

      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await expect(contentScriptManager.initialize()).resolves.not.toThrow();

      const state = contentScriptManager.getState();
      expect(state.hasValidContent).toBe(true);
      expect(state.siteCompatibility.siteName).toBe('CNN');
      expect(state.siteCompatibility.confidence).toBe(95);
    });

    it('should work on BBC articles', async () => {
      window.location.hostname = 'bbc.com';
      document.body.innerHTML = `
        <div class="story-body">
          <div data-component="text-block">
            <h1>BBC News Report</h1>
            <p>BBC news article with comprehensive coverage of international events.</p>
            <p>Multiple sources confirm the details reported in this breaking news story.</p>
          </div>
        </div>
      `;

      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await expect(contentScriptManager.initialize()).resolves.not.toThrow();

      const state = contentScriptManager.getState();
      expect(state.hasValidContent).toBe(true);
      expect(state.siteCompatibility.siteName).toBe('BBC');
      expect(state.siteCompatibility.confidence).toBe(95);
    });

    it('should work on generic blog sites', async () => {
      window.location.hostname = 'techblog.example.com';
      document.body.innerHTML = `
        <article class="post">
          <header class="post-header">
            <h1>Tech Blog Post</h1>
            <div class="meta">By Tech Blogger</div>
          </header>
          <div class="entry-content">
            <p>This is a technology blog post discussing the latest trends in artificial intelligence.</p>
            <p>The post contains detailed analysis and references to recent research papers.</p>
            <p>Multiple examples and case studies are provided to support the arguments made.</p>
          </div>
        </article>
      `;

      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await expect(contentScriptManager.initialize()).resolves.not.toThrow();

      const state = contentScriptManager.getState();
      expect(state.hasValidContent).toBe(true);
      expect(state.contentAnalysis.patterns).toContain('blog');
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle Chrome extension disconnect gracefully', async () => {
      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await contentScriptManager.initialize();

      // Simulate extension disconnect
      chrome.runtime.sendMessage = vi.fn().mockRejectedValue(
        new Error('Extension context invalidated')
      );

      // Should handle gracefully
      expect(() => {
        contentScriptManager.refresh();
      }).not.toThrow();

      const state = contentScriptManager.getState();
      expect(state.lastError).toBeDefined();
    });

    it('should recover from temporary failures', async () => {
      // Start with failing DOM utils
      const originalExtractMetadata = DOMUtils.extractPageMetadata;
      DOMUtils.extractPageMetadata = vi.fn().mockImplementation(() => {
        throw new Error('Temporary DOM error');
      });

      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      // Initial initialization should fail
      await expect(contentScriptManager.initialize()).rejects.toThrow();

      // Fix the issue
      DOMUtils.extractPageMetadata = originalExtractMetadata;

      // Retry should succeed
      const retryManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await expect(retryManager.initialize()).resolves.not.toThrow();
      expect(retryManager.isActive()).toBe(true);

      retryManager.destroy();
    });

    it('should handle malformed content gracefully', async () => {
      document.body.innerHTML = `
        <div>
          <script>
            // Malicious or broken script
            throw new Error("Broken script");
          </script>
          <style>
            body { display: none !important; }
          </style>
          <p>Very little actual content</p>
        </div>
      `;

      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      // Should initialize but recognize content as unsupported
      await contentScriptManager.initialize();

      expect(contentScriptManager.isInitialized()).toBe(false);
      expect(contentScriptManager.isActive()).toBe(false);
    });
  });

  describe('Performance Integration', () => {
    it('should handle large articles efficiently', async () => {
      // Create large article content
      const largeContent = Array(100).fill(0).map((_, i) =>
        `<p>This is paragraph ${i} containing substantial content for testing performance and scalability of the content script system. Each paragraph has enough text to be meaningful for analysis.</p>`
      ).join('');

      document.body.innerHTML = `
        <article>
          <h1>Large Article for Performance Testing</h1>
          <div class="article-content">${largeContent}</div>
        </article>
      `;

      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      const startTime = performance.now();
      await contentScriptManager.initialize();
      const endTime = performance.now();

      const initTime = endTime - startTime;

      expect(contentScriptManager.isActive()).toBe(true);
      expect(initTime).toBeLessThan(200); // Should handle large content efficiently

      const state = contentScriptManager.getState();
      expect(state.contentAnalysis.wordCount).toBeGreaterThan(1000);
    });

    it('should handle rapid DOM changes efficiently', async () => {
      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      spaHandler = new SPAHandler({
        enableUrlMonitoring: true,
        enableMutationObserver: true,
        enableIntersectionObserver: true,
        debounceDelay: 16, // ~60fps
        mutationThrottle: 16
      });

      spaHandler.initialize();
      await contentScriptManager.initialize();

      const refreshSpy = vi.spyOn(contentScriptManager, 'refresh');

      // Simulate rapid DOM changes
      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];

      const startTime = performance.now();

      for (let i = 0; i < 50; i++) {
        const mockMutations = [
          {
            type: 'childList',
            addedNodes: [
              {
                nodeType: Node.ELEMENT_NODE,
                tagName: 'P',
                textContent: `Dynamic content ${i}`
              }
            ],
            removedNodes: [],
            target: document.body
          }
        ];

        mutationObserverCallback(mockMutations);
      }

      const endTime = performance.now();
      const processingTime = endTime - startTime;

      // Should handle rapid changes efficiently
      expect(processingTime).toBeLessThan(100);

      // Should be throttled
      expect(refreshSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('Configuration Integration', () => {
    it('should respect configuration changes across components', async () => {
      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await contentScriptManager.initialize();

      // Update configuration
      const newConfig = {
        enableTextSelection: false,
        enableContextMenu: false,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: false
      };

      contentScriptManager.updateConfig(newConfig);

      const currentConfig = contentScriptManager.getConfig();
      expect(currentConfig.enableTextSelection).toBe(false);
      expect(currentConfig.enableContextMenu).toBe(false);

      // Components should respect the new configuration
      const state = contentScriptManager.getState();
      expect(state.isActive).toBe(true); // Still active due to content detection
    });

    it('should handle remote configuration updates', async () => {
      contentScriptManager = new ContentScriptManager({
        enableTextSelection: true,
        enableContextMenu: true,
        enableContentDetection: true,
        enableMutationObserver: true,
        debugMode: true
      });

      await contentScriptManager.initialize();

      // Simulate configuration update from background script
      const messageListener = chrome.runtime.onMessage.addListener.mock.calls[0][0];

      const configMessage = {
        type: 'CONFIG_UPDATE',
        payload: {
          enableTextSelection: false,
          debugMode: false
        }
      };

      const sendResponse = vi.fn();
      await messageListener(configMessage, {}, sendResponse);

      expect(sendResponse).toHaveBeenCalledWith({ status: 'config_updated' });

      const config = contentScriptManager.getConfig();
      expect(config.enableTextSelection).toBe(false);
      expect(config.debugMode).toBe(false);
    });
  });
});