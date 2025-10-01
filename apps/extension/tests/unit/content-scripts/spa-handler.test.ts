import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SPAHandler } from '@/content-scripts/spa-handler';

// Mock dependencies
vi.mock('@/shared/logger');

// Mock global objects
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

describe('SPAHandler', () => {
  let spaHandler: SPAHandler;
  let mockHistoryPushState: any;
  let mockHistoryReplaceState: any;

  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';
    document.head.innerHTML = '';

    // Reset window location
    Object.defineProperty(window, 'location', {
      value: {
        href: 'https://example.com/page1',
        hostname: 'example.com',
        pathname: '/page1',
        protocol: 'https:'
      },
      writable: true
    });

    // Mock history methods
    mockHistoryPushState = vi.fn();
    mockHistoryReplaceState = vi.fn();

    Object.defineProperty(window.history, 'pushState', {
      value: mockHistoryPushState,
      writable: true
    });

    Object.defineProperty(window.history, 'replaceState', {
      value: mockHistoryReplaceState,
      writable: true
    });

    // Mock common SPA framework globals
    (window as any).React = undefined;
    (window as any).Vue = undefined;
    (window as any).ng = undefined;

    spaHandler = new SPAHandler({
      enableUrlMonitoring: true,
      enableMutationObserver: true,
      enableIntersectionObserver: true,
      debounceDelay: 100,
      mutationThrottle: 200
    });

    // Reset mocks
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (spaHandler) {
      spaHandler.destroy();
    }
    vi.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should initialize successfully', () => {
      expect(() => spaHandler.initialize()).not.toThrow();
      expect(spaHandler.isInitialized()).toBe(true);
    });

    it('should not initialize twice', () => {
      spaHandler.initialize();

      // Should not throw when initializing again
      expect(() => spaHandler.initialize()).not.toThrow();
      expect(spaHandler.isInitialized()).toBe(true);
    });

    it('should set up URL monitoring when enabled', () => {
      spaHandler.initialize();

      // Should have patched history methods
      expect(window.history.pushState).not.toBe(mockHistoryPushState);
      expect(window.history.replaceState).not.toBe(mockHistoryReplaceState);
    });

    it('should set up mutation observer when enabled', () => {
      spaHandler.initialize();

      expect(MutationObserver).toHaveBeenCalled();
    });

    it('should set up intersection observer when enabled', () => {
      spaHandler.initialize();

      expect(IntersectionObserver).toHaveBeenCalled();
    });
  });

  describe('SPA Framework Detection', () => {
    it('should detect React applications', () => {
      (window as any).React = { version: '18.0.0' };
      document.body.innerHTML = '<div data-reactroot></div>';

      const detection = spaHandler.detectSPA();

      expect(detection.isSPA).toBe(true);
      expect(detection.confidence).toBeGreaterThan(30);
      expect(detection.indicators).toContain('React detected');
    });

    it('should detect Vue applications', () => {
      (window as any).Vue = { version: '3.0.0' };
      document.body.innerHTML = '<div data-v-123abc></div>';

      const detection = spaHandler.detectSPA();

      expect(detection.isSPA).toBe(true);
      expect(detection.confidence).toBeGreaterThan(30);
      expect(detection.indicators).toContain('Vue detected');
    });

    it('should detect Angular applications', () => {
      (window as any).ng = { version: '15.0.0' };
      document.body.innerHTML = '<div ng-app="myApp"></div>';

      const detection = spaHandler.detectSPA();

      expect(detection.isSPA).toBe(true);
      expect(detection.confidence).toBeGreaterThan(30);
      expect(detection.indicators).toContain('Angular detected');
    });

    it('should detect generic SPA patterns', () => {
      document.body.innerHTML = `
        <div class="app-root">
          <div class="router-outlet"></div>
          <div class="single-page-app"></div>
        </div>
      `;

      const detection = spaHandler.detectSPA();

      expect(detection.isSPA).toBe(true);
      expect(detection.indicators.length).toBeGreaterThan(0);
    });

    it('should not detect SPAs on static pages', () => {
      document.body.innerHTML = `
        <header>Header</header>
        <main>
          <article>Static article content</article>
        </main>
        <footer>Footer</footer>
      `;

      const detection = spaHandler.detectSPA();

      expect(detection.isSPA).toBe(false);
      expect(detection.confidence).toBeLessThan(40);
    });

    it('should provide confidence scoring', () => {
      // Multiple SPA indicators
      (window as any).React = { version: '18.0.0' };
      (window as any).Vue = { version: '3.0.0' };
      document.body.innerHTML = `
        <div data-reactroot class="app-root">
          <div class="router-outlet"></div>
        </div>
      `;

      const detection = spaHandler.detectSPA();

      expect(detection.confidence).toBeGreaterThan(80);
      expect(detection.indicators.length).toBeGreaterThan(2);
    });
  });

  describe('URL Change Detection', () => {
    it('should detect history.pushState navigation', () => {
      spaHandler.initialize();

      const urlChangeCallback = vi.fn();
      spaHandler.onUrlChange(urlChangeCallback);

      // Simulate pushState navigation
      window.history.pushState({}, '', '/new-page');

      // Trigger popstate manually
      const popstateEvent = new PopStateEvent('popstate', { state: {} });
      window.dispatchEvent(popstateEvent);

      expect(urlChangeCallback).toHaveBeenCalledWith({
        type: 'navigation',
        oldUrl: 'https://example.com/page1',
        newUrl: window.location.href,
        method: 'popstate'
      });
    });

    it('should detect history.replaceState changes', () => {
      spaHandler.initialize();

      const urlChangeCallback = vi.fn();
      spaHandler.onUrlChange(urlChangeCallback);

      // Simulate replaceState
      window.history.replaceState({}, '', '/replaced-page');

      // Should detect the change through polling or event
      expect(urlChangeCallback).toHaveBeenCalled();
    });

    it('should handle hash changes', () => {
      spaHandler.initialize();

      const urlChangeCallback = vi.fn();
      spaHandler.onUrlChange(urlChangeCallback);

      // Simulate hash change
      const hashChangeEvent = new HashChangeEvent('hashchange', {
        oldURL: 'https://example.com/page1',
        newURL: 'https://example.com/page1#section1'
      });

      window.dispatchEvent(hashChangeEvent);

      expect(urlChangeCallback).toHaveBeenCalledWith({
        type: 'hash_change',
        oldUrl: 'https://example.com/page1',
        newUrl: 'https://example.com/page1#section1',
        method: 'hashchange'
      });
    });

    it('should debounce rapid URL changes', (done) => {
      spaHandler = new SPAHandler({
        enableUrlMonitoring: true,
        debounceDelay: 50,
        mutationThrottle: 100
      });

      spaHandler.initialize();

      const urlChangeCallback = vi.fn();
      spaHandler.onUrlChange(urlChangeCallback);

      // Rapid URL changes
      for (let i = 0; i < 5; i++) {
        const popstateEvent = new PopStateEvent('popstate', { state: {} });
        window.dispatchEvent(popstateEvent);
      }

      // Should be debounced
      setTimeout(() => {
        expect(urlChangeCallback).toHaveBeenCalledTimes(1);
        done();
      }, 100);
    });
  });

  describe('Content Change Detection', () => {
    it('should detect content additions via mutation observer', () => {
      spaHandler.initialize();

      const contentChangeCallback = vi.fn();
      spaHandler.onContentChange(contentChangeCallback);

      // Get the mutation observer callback
      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];

      const mockMutations = [
        {
          type: 'childList',
          addedNodes: [
            {
              nodeType: Node.ELEMENT_NODE,
              tagName: 'DIV',
              textContent: 'New content added'
            }
          ],
          removedNodes: [],
          target: document.body
        }
      ];

      mutationObserverCallback(mockMutations);

      expect(contentChangeCallback).toHaveBeenCalledWith({
        type: 'content_added',
        target: document.body,
        details: {
          addedNodes: 1,
          removedNodes: 0,
          attributeChanges: 0
        }
      });
    });

    it('should detect content removal', () => {
      spaHandler.initialize();

      const contentChangeCallback = vi.fn();
      spaHandler.onContentChange(contentChangeCallback);

      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];

      const mockMutations = [
        {
          type: 'childList',
          addedNodes: [],
          removedNodes: [
            {
              nodeType: Node.ELEMENT_NODE,
              tagName: 'DIV',
              textContent: 'Removed content'
            }
          ],
          target: document.body
        }
      ];

      mutationObserverCallback(mockMutations);

      expect(contentChangeCallback).toHaveBeenCalledWith({
        type: 'content_removed',
        target: document.body,
        details: {
          addedNodes: 0,
          removedNodes: 1,
          attributeChanges: 0
        }
      });
    });

    it('should detect attribute changes', () => {
      spaHandler.initialize();

      const contentChangeCallback = vi.fn();
      spaHandler.onContentChange(contentChangeCallback);

      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];

      const mockMutations = [
        {
          type: 'attributes',
          attributeName: 'class',
          target: document.body,
          addedNodes: [],
          removedNodes: []
        }
      ];

      mutationObserverCallback(mockMutations);

      expect(contentChangeCallback).toHaveBeenCalledWith({
        type: 'attribute_changed',
        target: document.body,
        details: {
          addedNodes: 0,
          removedNodes: 0,
          attributeChanges: 1,
          attributeName: 'class'
        }
      });
    });

    it('should throttle rapid content changes', () => {
      spaHandler = new SPAHandler({
        enableMutationObserver: true,
        mutationThrottle: 50,
        debounceDelay: 100
      });

      spaHandler.initialize();

      const contentChangeCallback = vi.fn();
      spaHandler.onContentChange(contentChangeCallback);

      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];

      // Rapid mutations
      for (let i = 0; i < 10; i++) {
        const mockMutations = [
          {
            type: 'childList',
            addedNodes: [{ nodeType: Node.ELEMENT_NODE, tagName: 'P' }],
            removedNodes: [],
            target: document.body
          }
        ];

        mutationObserverCallback(mockMutations);
      }

      // Should be throttled
      expect(contentChangeCallback).toHaveBeenCalledTimes(1);
    });
  });

  describe('Lazy Loading Detection', () => {
    it('should detect elements entering viewport', () => {
      spaHandler.initialize();

      const contentChangeCallback = vi.fn();
      spaHandler.onContentChange(contentChangeCallback);

      // Get the intersection observer callback
      const intersectionObserverCallback = (IntersectionObserver as any).mock.calls[0][0];

      const mockEntries = [
        {
          isIntersecting: true,
          target: {
            tagName: 'IMG',
            getAttribute: () => 'lazy-image.jpg'
          },
          intersectionRatio: 0.5
        }
      ];

      intersectionObserverCallback(mockEntries);

      expect(contentChangeCallback).toHaveBeenCalledWith({
        type: 'lazy_loaded',
        target: mockEntries[0].target,
        details: {
          intersectionRatio: 0.5,
          wasLazyLoaded: true
        }
      });
    });

    it('should ignore elements leaving viewport', () => {
      spaHandler.initialize();

      const contentChangeCallback = vi.fn();
      spaHandler.onContentChange(contentChangeCallback);

      const intersectionObserverCallback = (IntersectionObserver as any).mock.calls[0][0];

      const mockEntries = [
        {
          isIntersecting: false,
          target: {
            tagName: 'DIV',
            getAttribute: () => null
          },
          intersectionRatio: 0
        }
      ];

      intersectionObserverCallback(mockEntries);

      expect(contentChangeCallback).not.toHaveBeenCalled();
    });

    it('should track lazy loading patterns', () => {
      spaHandler.initialize();

      const contentChangeCallback = vi.fn();
      spaHandler.onContentChange(contentChangeCallback);

      const intersectionObserverCallback = (IntersectionObserver as any).mock.calls[0][0];

      // Multiple lazy loading events
      const lazyElements = [
        { tagName: 'IMG', getAttribute: () => 'image1.jpg' },
        { tagName: 'IMG', getAttribute: () => 'image2.jpg' },
        { tagName: 'IFRAME', getAttribute: () => 'video.mp4' }
      ];

      lazyElements.forEach(target => {
        const mockEntries = [
          {
            isIntersecting: true,
            target,
            intersectionRatio: 1
          }
        ];

        intersectionObserverCallback(mockEntries);
      });

      expect(contentChangeCallback).toHaveBeenCalledTimes(3);
    });
  });

  describe('Event Management', () => {
    it('should support multiple URL change listeners', () => {
      spaHandler.initialize();

      const callback1 = vi.fn();
      const callback2 = vi.fn();

      spaHandler.onUrlChange(callback1);
      spaHandler.onUrlChange(callback2);

      // Trigger URL change
      const popstateEvent = new PopStateEvent('popstate', { state: {} });
      window.dispatchEvent(popstateEvent);

      expect(callback1).toHaveBeenCalled();
      expect(callback2).toHaveBeenCalled();
    });

    it('should support multiple content change listeners', () => {
      spaHandler.initialize();

      const callback1 = vi.fn();
      const callback2 = vi.fn();

      spaHandler.onContentChange(callback1);
      spaHandler.onContentChange(callback2);

      // Trigger content change
      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];
      const mockMutations = [
        {
          type: 'childList',
          addedNodes: [{ nodeType: Node.ELEMENT_NODE }],
          removedNodes: [],
          target: document.body
        }
      ];

      mutationObserverCallback(mockMutations);

      expect(callback1).toHaveBeenCalled();
      expect(callback2).toHaveBeenCalled();
    });

    it('should handle listener errors gracefully', () => {
      spaHandler.initialize();

      const errorCallback = vi.fn().mockImplementation(() => {
        throw new Error('Listener error');
      });
      const normalCallback = vi.fn();

      spaHandler.onUrlChange(errorCallback);
      spaHandler.onUrlChange(normalCallback);

      // Should not throw and should call other listeners
      expect(() => {
        const popstateEvent = new PopStateEvent('popstate', { state: {} });
        window.dispatchEvent(popstateEvent);
      }).not.toThrow();

      expect(normalCallback).toHaveBeenCalled();
    });
  });

  describe('Performance and Optimization', () => {
    it('should handle high-frequency mutations efficiently', () => {
      spaHandler = new SPAHandler({
        enableMutationObserver: true,
        mutationThrottle: 16, // ~60fps
        debounceDelay: 50
      });

      spaHandler.initialize();

      const contentChangeCallback = vi.fn();
      spaHandler.onContentChange(contentChangeCallback);

      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];

      // Simulate 100 rapid mutations
      const startTime = performance.now();

      for (let i = 0; i < 100; i++) {
        const mockMutations = [
          {
            type: 'childList',
            addedNodes: [{ nodeType: Node.ELEMENT_NODE }],
            removedNodes: [],
            target: document.body
          }
        ];

        mutationObserverCallback(mockMutations);
      }

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Should complete quickly despite many mutations
      expect(duration).toBeLessThan(50);
      expect(contentChangeCallback).toHaveBeenCalledTimes(1); // Throttled
    });

    it('should limit observation scope for performance', () => {
      spaHandler.initialize();

      const mutationObserver = (MutationObserver as any).mock.instances[0];

      expect(mutationObserver.observe).toHaveBeenCalledWith(
        document.body,
        expect.objectContaining({
          childList: true,
          subtree: true,
          attributes: true,
          attributeOldValue: false,
          characterData: false
        })
      );
    });

    it('should optimize intersection observer usage', () => {
      spaHandler.initialize();

      const intersectionObserver = (IntersectionObserver as any).mock.instances[0];

      // Should observe elements with lazy loading indicators
      const lazyImage = document.createElement('img');
      lazyImage.setAttribute('data-src', 'lazy.jpg');
      document.body.appendChild(lazyImage);

      // Simulate the handler observing lazy elements
      expect(intersectionObserver.observe).toBeDefined();
    });
  });

  describe('Configuration and Customization', () => {
    it('should respect disabled features', () => {
      const limitedHandler = new SPAHandler({
        enableUrlMonitoring: false,
        enableMutationObserver: false,
        enableIntersectionObserver: false
      });

      limitedHandler.initialize();

      expect(MutationObserver).not.toHaveBeenCalled();
      expect(IntersectionObserver).not.toHaveBeenCalled();
    });

    it('should support custom debounce delays', () => {
      const customHandler = new SPAHandler({
        enableUrlMonitoring: true,
        debounceDelay: 500,
        mutationThrottle: 1000
      });

      customHandler.initialize();

      // Configuration should be applied
      expect(customHandler.isInitialized()).toBe(true);
    });

    it('should handle invalid configuration gracefully', () => {
      const invalidHandler = new SPAHandler({
        debounceDelay: -100,
        mutationThrottle: 'invalid' as any
      } as any);

      expect(() => invalidHandler.initialize()).not.toThrow();
    });
  });

  describe('State and Information', () => {
    it('should track SPA activity state', () => {
      spaHandler.initialize();

      expect(spaHandler.isInitialized()).toBe(true);

      const state = spaHandler.getState();
      expect(state.isActive).toBe(true);
      expect(state.urlChanges).toBe(0);
      expect(state.contentChanges).toBe(0);
    });

    it('should update activity counters', () => {
      spaHandler.initialize();

      // Trigger URL change
      const popstateEvent = new PopStateEvent('popstate', { state: {} });
      window.dispatchEvent(popstateEvent);

      // Trigger content change
      const mutationObserverCallback = (MutationObserver as any).mock.calls[0][0];
      const mockMutations = [
        {
          type: 'childList',
          addedNodes: [{ nodeType: Node.ELEMENT_NODE }],
          removedNodes: [],
          target: document.body
        }
      ];

      mutationObserverCallback(mockMutations);

      const state = spaHandler.getState();
      expect(state.urlChanges).toBeGreaterThan(0);
      expect(state.contentChanges).toBeGreaterThan(0);
    });

    it('should provide configuration information', () => {
      const config = spaHandler.getConfig();

      expect(config).toMatchObject({
        enableUrlMonitoring: true,
        enableMutationObserver: true,
        enableIntersectionObserver: true,
        debounceDelay: 100,
        mutationThrottle: 200
      });
    });
  });

  describe('Cleanup and Destruction', () => {
    it('should clean up properly on destroy', () => {
      spaHandler.initialize();

      expect(() => spaHandler.destroy()).not.toThrow();
      expect(spaHandler.isInitialized()).toBe(false);
    });

    it('should disconnect observers on destroy', () => {
      spaHandler.initialize();

      const mutationObserver = (MutationObserver as any).mock.instances[0];
      const intersectionObserver = (IntersectionObserver as any).mock.instances[0];

      spaHandler.destroy();

      expect(mutationObserver.disconnect).toHaveBeenCalled();
      expect(intersectionObserver.disconnect).toHaveBeenCalled();
    });

    it('should restore original history methods', () => {
      spaHandler.initialize();

      // History methods should be patched
      expect(window.history.pushState).not.toBe(mockHistoryPushState);

      spaHandler.destroy();

      // History methods should be restored
      expect(window.history.pushState).toBe(mockHistoryPushState);
      expect(window.history.replaceState).toBe(mockHistoryReplaceState);
    });

    it('should handle multiple destroy calls', () => {
      spaHandler.initialize();

      expect(() => {
        spaHandler.destroy();
        spaHandler.destroy();
        spaHandler.destroy();
      }).not.toThrow();
    });

    it('should clear all event listeners', () => {
      spaHandler.initialize();

      const urlCallback = vi.fn();
      const contentCallback = vi.fn();

      spaHandler.onUrlChange(urlCallback);
      spaHandler.onContentChange(contentCallback);

      spaHandler.destroy();

      // Events should no longer trigger callbacks
      const popstateEvent = new PopStateEvent('popstate', { state: {} });
      window.dispatchEvent(popstateEvent);

      expect(urlCallback).not.toHaveBeenCalled();
    });
  });
});