import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SearchClient } from '@/clients/SearchClient';
import { SearchApiError, NetworkError } from '@/utils/errors';

// Mock global fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock dependencies
vi.mock('@/utils/rate-limiting');
vi.mock('@/utils/logging');

describe('SearchClient', () => {
  let searchClient: SearchClient;
  let mockRateLimiter: any;

  beforeEach(() => {
    // Mock rate limiter
    mockRateLimiter = {
      checkSearchQuota: vi.fn().mockResolvedValue(undefined),
      recordSearchUsage: vi.fn()
    };

    vi.doMock('@/utils/rate-limiting', () => ({
      RateLimiter: {
        getInstance: () => mockRateLimiter
      },
      CircuitBreaker: vi.fn().mockImplementation(() => ({
        isOpen: vi.fn().mockReturnValue(false),
        recordSuccess: vi.fn(),
        recordFailure: vi.fn()
      }))
    }));

    searchClient = new SearchClient(
      'valid_search_api_key_for_testing',
      'valid_search_engine_id_123'
    );

    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Constructor', () => {
    it('should create client with valid credentials', () => {
      expect(() => new SearchClient(
        'valid_search_api_key_for_testing',
        'valid_search_engine_id_123'
      )).not.toThrow();
    });

    it('should throw error with invalid API key', () => {
      expect(() => new SearchClient('invalid', 'valid_search_engine_id_123'))
        .toThrow(SearchApiError);
    });

    it('should throw error with invalid search engine ID', () => {
      expect(() => new SearchClient('valid_search_api_key_for_testing', 'invalid'))
        .toThrow(SearchApiError);
    });
  });

  describe('search', () => {
    const validRequest = {
      query: 'Earth age 4.5 billion years',
      requestId: 'test-search-123'
    };

    const mockSearchResponse = {
      items: [
        {
          title: 'Age of the Earth - Wikipedia',
          link: 'https://en.wikipedia.org/wiki/Age_of_the_Earth',
          snippet: 'The age of Earth is estimated to be 4.54 ± 0.05 billion years.',
          displayLink: 'en.wikipedia.org',
          formattedUrl: 'https://en.wikipedia.org › wiki › Age_of_the_Earth'
        },
        {
          title: 'How Old Is Earth? - NASA',
          link: 'https://www.nasa.gov/audience/forstudents/k-4/stories/nasa-knows/what-is-earth-k4.html',
          snippet: 'Earth is about 4.5 billion years old.',
          displayLink: 'nasa.gov',
          formattedUrl: 'https://www.nasa.gov › audience › forstudents'
        }
      ],
      searchInformation: {
        totalResults: '12345'
      }
    };

    beforeEach(() => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockSearchResponse)
      });
    });

    it('should perform search successfully', async () => {
      const result = await searchClient.search(validRequest);

      expect(result).toMatchObject({
        results: expect.arrayContaining([
          expect.objectContaining({
            title: expect.any(String),
            link: expect.any(String),
            snippet: expect.any(String),
            source: expect.objectContaining({
              domain: expect.any(String),
              isNews: expect.any(Boolean),
              reliability: expect.stringMatching(/^(high|medium|low)$/)
            })
          })
        ]),
        totalResults: expect.any(Number),
        searchTime: expect.any(Number),
        processingTime: expect.any(Number)
      });

      expect(mockRateLimiter.checkSearchQuota).toHaveBeenCalled();
      expect(mockRateLimiter.recordSearchUsage).toHaveBeenCalled();
    });

    it('should throw error for invalid query', async () => {
      const invalidRequest = {
        query: 'ab', // Too short
        requestId: 'test-search-123'
      };

      await expect(searchClient.search(invalidRequest))
        .rejects.toThrow(SearchApiError);
    });

    it('should handle API error responses', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request'
      });

      await expect(searchClient.search(validRequest))
        .rejects.toThrow(SearchApiError);
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      await expect(searchClient.search(validRequest))
        .rejects.toThrow(NetworkError);
    });

    it('should build correct search URL', async () => {
      await searchClient.search(validRequest);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('https://www.googleapis.com/customsearch/v1')
      );

      const callUrl = mockFetch.mock.calls[0][0];
      expect(callUrl).toContain('q=Earth+age+4.5+billion+years');
      expect(callUrl).toContain('key=valid_search_api_key_for_testing');
      expect(callUrl).toContain('cx=valid_search_engine_id_123');
    });
  });

  describe('consensusSearch', () => {
    const validRequest = {
      baseQuery: 'Earth age 4.5 billion years',
      maxResults: 20,
      requestId: 'test-consensus-123'
    };

    beforeEach(() => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          items: [
            {
              title: 'Test Result',
              link: 'https://example.com',
              snippet: 'Test snippet',
              displayLink: 'example.com',
              formattedUrl: 'https://example.com'
            }
          ],
          searchInformation: { totalResults: '100' }
        })
      });
    });

    it('should perform consensus search successfully', async () => {
      const result = await searchClient.consensusSearch(validRequest);

      expect(result).toMatchObject({
        queries: expect.arrayContaining([expect.any(String)]),
        allResults: expect.arrayContaining([
          expect.objectContaining({
            title: expect.any(String),
            link: expect.any(String)
          })
        ]),
        consensusIndicators: expect.objectContaining({
          commonSources: expect.any(Array),
          conflictingInfo: expect.any(Boolean),
          reliabilityScore: expect.any(Number)
        }),
        totalSearches: expect.any(Number),
        processingTime: expect.any(Number)
      });
    });

    it('should handle partial failures in consensus search', async () => {
      // Mock some searches to fail
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            items: [{ title: 'Result 1', link: 'https://example1.com', snippet: 'Test', displayLink: 'example1.com', formattedUrl: 'https://example1.com' }],
            searchInformation: { totalResults: '50' }
          })
        })
        .mockRejectedValueOnce(new Error('Search failed'))
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            items: [{ title: 'Result 2', link: 'https://example2.com', snippet: 'Test', displayLink: 'example2.com', formattedUrl: 'https://example2.com' }],
            searchInformation: { totalResults: '75' }
          })
        });

      const result = await searchClient.consensusSearch(validRequest);

      expect(result.totalSearches).toBeGreaterThan(0);
      expect(result.allResults.length).toBeGreaterThan(0);
    });

    it('should throw error if all searches fail', async () => {
      mockFetch.mockRejectedValue(new Error('All searches failed'));

      await expect(searchClient.consensusSearch(validRequest))
        .rejects.toThrow(SearchApiError);
    });
  });

  describe('healthCheck', () => {
    it('should return healthy status for successful check', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ items: [] })
      });

      const result = await searchClient.healthCheck();

      expect(result).toEqual({
        status: 'healthy',
        responseTime: expect.any(Number)
      });
    });

    it('should return unhealthy status for failed check', async () => {
      mockFetch.mockRejectedValue(new Error('API down'));

      const result = await searchClient.healthCheck();

      expect(result).toEqual({
        status: 'unhealthy',
        responseTime: expect.any(Number)
      });
    });
  });

  describe('Source Reliability Assessment', () => {
    it('should correctly identify high reliability sources', async () => {
      const highReliabilityResponse = {
        items: [
          {
            title: 'Test from Reuters',
            link: 'https://reuters.com/test',
            snippet: 'Test snippet',
            displayLink: 'reuters.com',
            formattedUrl: 'https://reuters.com/test'
          }
        ],
        searchInformation: { totalResults: '1' }
      };

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(highReliabilityResponse)
      });

      const result = await searchClient.search({
        query: 'test query',
        requestId: 'test-reliability'
      });

      expect(result.results[0].source.reliability).toBe('high');
    });

    it('should correctly identify news sources', async () => {
      const newsResponse = {
        items: [
          {
            title: 'Breaking News',
            link: 'https://cnn.com/news',
            snippet: 'News snippet',
            displayLink: 'cnn.com',
            formattedUrl: 'https://cnn.com/news'
          }
        ],
        searchInformation: { totalResults: '1' }
      };

      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(newsResponse)
      });

      const result = await searchClient.search({
        query: 'test news query',
        requestId: 'test-news'
      });

      expect(result.results[0].source.isNews).toBe(true);
    });
  });

  describe('Rate Limiting Integration', () => {
    it('should check quota before search calls', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ items: [], searchInformation: { totalResults: '0' } })
      });

      await searchClient.search({
        query: 'test quota check',
        requestId: 'test-quota'
      });

      expect(mockRateLimiter.checkSearchQuota).toHaveBeenCalled();
    });

    it('should record usage after successful search calls', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ items: [], searchInformation: { totalResults: '0' } })
      });

      await searchClient.search({
        query: 'test usage recording',
        requestId: 'test-usage'
      });

      expect(mockRateLimiter.recordSearchUsage).toHaveBeenCalled();
    });
  });
});