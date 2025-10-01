/**
 * Google Custom Search API client for TruthTab
 * Handles search queries for fact verification and consensus analysis
 */

import { Logger, PerformanceTracker } from '@/utils/logging';
import { SearchApiError, NetworkError, RetryHandler } from '@/utils/errors';
import { RateLimiter, CircuitBreaker } from '@/utils/rate-limiting';
import { RequestValidator } from '@/utils/validation';

export interface SearchRequest {
  query: string;
  options?: {
    dateRestrict?: string; // e.g., 'd1' for last day, 'w1' for last week
    siteSearch?: string; // Limit to specific site
    excludeTerms?: string[]; // Terms to exclude
    language?: string; // Language code
    country?: string; // Country code
  };
  requestId?: string;
}

export interface SearchResult {
  title: string;
  link: string;
  snippet: string;
  displayLink: string;
  formattedUrl: string;
  publishedDate?: string;
  source: {
    domain: string;
    isNews: boolean;
    reliability?: 'high' | 'medium' | 'low';
  };
}

export interface SearchResponse {
  results: SearchResult[];
  totalResults: number;
  searchTime: number;
  queries: {
    request: string;
    nextPage?: string;
  };
  processingTime: number;
}

export interface ConsensusSearchRequest {
  baseQuery: string;
  variations?: string[];
  maxResults?: number;
  requestId?: string;
}

export interface ConsensusSearchResponse {
  queries: string[];
  allResults: SearchResult[];
  consensusIndicators: {
    commonSources: string[];
    conflictingInfo: boolean;
    reliabilityScore: number;
  };
  totalSearches: number;
  processingTime: number;
}

/**
 * Google Custom Search API client wrapper
 */
export class SearchClient {
  private apiKey: string;
  private searchEngineId: string;
  private baseUrl: string = 'https://www.googleapis.com/customsearch/v1';
  private logger: Logger;
  private rateLimiter: RateLimiter;
  private circuitBreaker: CircuitBreaker;

  constructor(apiKey: string, searchEngineId: string) {
    if (!RequestValidator.validateApiKey(apiKey, 'search')) {
      throw new SearchApiError('Invalid Search API key format');
    }

    if (!RequestValidator.validateSearchEngineId(searchEngineId)) {
      throw new SearchApiError('Invalid Search Engine ID format');
    }

    this.apiKey = apiKey;
    this.searchEngineId = searchEngineId;
    this.logger = new Logger('SearchClient');
    this.rateLimiter = RateLimiter.getInstance();
    this.circuitBreaker = new CircuitBreaker();
  }

  /**
   * Perform a single search query
   */
  async search(request: SearchRequest): Promise<SearchResponse> {
    const tracker = new PerformanceTracker(this.logger, 'search', {
      requestId: request.requestId
    });

    try {
      // Validate input
      if (!RequestValidator.validateSearchQuery(request.query)) {
        throw new SearchApiError('Invalid search query format');
      }

      const sanitizedQuery = RequestValidator.sanitizeText(request.query);

      // Check circuit breaker
      if (this.circuitBreaker.isOpen('search')) {
        throw new SearchApiError('Search service temporarily unavailable due to repeated failures');
      }

      // Check rate limits
      await this.rateLimiter.checkSearchQuota();

      this.logger.apiCall('search', 'customsearch/v1', 'GET', {
        requestId: request.requestId,
        query: sanitizedQuery,
        queryLength: sanitizedQuery.length
      });

      const url = this.buildSearchUrl(sanitizedQuery, request.options);

      const startTime = Date.now();
      const response = await RetryHandler.withRetry(
        () => fetch(url),
        3,
        request.requestId
      );

      if (!response.ok) {
        throw new SearchApiError(
          `Search API returned ${response.status}: ${response.statusText}`,
          { statusCode: response.status },
          request.requestId
        );
      }

      const data = await response.json();
      const searchTime = Date.now() - startTime;

      const parsedResponse = this.parseSearchResponse(data, sanitizedQuery, searchTime);

      // Record usage
      this.rateLimiter.recordSearchUsage();
      this.circuitBreaker.recordSuccess('search');

      const duration = tracker.end();
      this.logger.apiResponse('search', response.status, duration, {
        requestId: request.requestId,
        resultsCount: parsedResponse.results.length,
        totalResults: parsedResponse.totalResults
      });

      return {
        ...parsedResponse,
        processingTime: duration
      };

    } catch (error) {
      this.circuitBreaker.recordFailure('search');

      if (error instanceof SearchApiError) {
        throw error;
      }

      this.logger.error('Search failed', {
        requestId: request.requestId,
        query: request.query,
        error: error instanceof Error ? error.message : String(error)
      });

      if (error instanceof Error && error.message.includes('fetch')) {
        throw new NetworkError('Failed to connect to Search API', { originalError: error.message });
      }

      throw new SearchApiError(
        'Search request failed',
        { originalError: error instanceof Error ? error.message : String(error) },
        request.requestId
      );
    }
  }

  /**
   * Perform consensus search with multiple query variations
   */
  async consensusSearch(request: ConsensusSearchRequest): Promise<ConsensusSearchResponse> {
    const tracker = new PerformanceTracker(this.logger, 'consensusSearch', {
      requestId: request.requestId
    });

    try {
      const queries = this.generateQueryVariations(request.baseQuery, request.variations);
      const maxResults = Math.min(request.maxResults || 30, 50); // Cap at 50 to manage quota
      const maxQueries = Math.min(queries.length, 5); // Limit to 5 queries to stay within quota

      this.logger.info(`Starting consensus search with ${maxQueries} queries`, {
        requestId: request.requestId,
        baseQuery: request.baseQuery,
        totalQueries: maxQueries
      });

      const searchPromises = queries.slice(0, maxQueries).map(async (query, index) => {
        try {
          // Add small delay between requests to avoid hitting rate limits
          if (index > 0) {
            await new Promise(resolve => setTimeout(resolve, 200 * index));
          }

          const searchRequest: SearchRequest = {
            query,
            options: {
              dateRestrict: 'y1', // Last year for recent information
              language: 'en',
              country: 'us'
            },
            requestId: request.requestId
          };

          return await this.search(searchRequest);
        } catch (error) {
          this.logger.warn(`Query failed in consensus search: ${query}`, {
            requestId: request.requestId,
            query,
            error: error instanceof Error ? error.message : String(error)
          });
          return null;
        }
      });

      const searchResults = await Promise.all(searchPromises);
      const validResults = searchResults.filter(result => result !== null) as SearchResponse[];

      if (validResults.length === 0) {
        throw new SearchApiError('All consensus search queries failed', {}, request.requestId);
      }

      // Combine and analyze results
      const allResults = validResults.flatMap(result => result.results);
      const consensusAnalysis = this.analyzeConsensus(allResults);

      const duration = tracker.end();

      return {
        queries: queries.slice(0, maxQueries),
        allResults: allResults.slice(0, maxResults),
        consensusIndicators: consensusAnalysis,
        totalSearches: validResults.length,
        processingTime: duration
      };

    } catch (error) {
      if (error instanceof SearchApiError) {
        throw error;
      }

      this.logger.error('Consensus search failed', {
        requestId: request.requestId,
        baseQuery: request.baseQuery,
        error: error instanceof Error ? error.message : String(error)
      });

      throw new SearchApiError(
        'Consensus search failed',
        { originalError: error instanceof Error ? error.message : String(error) },
        request.requestId
      );
    }
  }

  /**
   * Check API health
   */
  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; responseTime: number }> {
    const tracker = new PerformanceTracker(this.logger, 'healthCheck');

    try {
      const testQuery = 'test';
      const url = this.buildSearchUrl(testQuery, { dateRestrict: 'd1' });

      const response = await RetryHandler.withRetry(
        () => fetch(url),
        1 // Only one retry for health check
      );

      const responseTime = tracker.end();

      if (response.ok) {
        this.circuitBreaker.recordSuccess('search');
        return { status: 'healthy', responseTime };
      } else {
        throw new Error(`API returned ${response.status}`);
      }

    } catch (error) {
      this.circuitBreaker.recordFailure('search');
      const responseTime = tracker.end();

      this.logger.error('Search health check failed', {
        error: error instanceof Error ? error.message : String(error),
        responseTime
      });

      return { status: 'unhealthy', responseTime };
    }
  }

  /**
   * Build search URL with parameters
   */
  private buildSearchUrl(query: string, options?: SearchRequest['options']): string {
    const params = new URLSearchParams({
      key: this.apiKey,
      cx: this.searchEngineId,
      q: query,
      num: '10', // Number of results per page
      safe: 'active', // Safe search
      fields: 'items(title,link,snippet,displayLink,formattedUrl),searchInformation'
    });

    if (options?.dateRestrict) {
      params.append('dateRestrict', options.dateRestrict);
    }

    if (options?.siteSearch) {
      params.append('siteSearch', options.siteSearch);
    }

    if (options?.language) {
      params.append('lr', `lang_${options.language}`);
    }

    if (options?.country) {
      params.append('gl', options.country);
    }

    if (options?.excludeTerms?.length) {
      const excludeString = options.excludeTerms.map(term => `-${term}`).join(' ');
      params.set('q', `${query} ${excludeString}`);
    }

    return `${this.baseUrl}?${params.toString()}`;
  }

  /**
   * Parse search API response
   */
  private parseSearchResponse(data: any, query: string, searchTime: number): Omit<SearchResponse, 'processingTime'> {
    const items = data.items || [];
    const searchInfo = data.searchInformation || {};

    const results: SearchResult[] = items.map((item: any) => ({
      title: item.title || '',
      link: item.link || '',
      snippet: item.snippet || '',
      displayLink: item.displayLink || '',
      formattedUrl: item.formattedUrl || '',
      publishedDate: this.extractPublishedDate(item),
      source: {
        domain: item.displayLink || '',
        isNews: this.isNewsSource(item.displayLink || ''),
        reliability: this.assessSourceReliability(item.displayLink || '')
      }
    }));

    return {
      results,
      totalResults: parseInt(searchInfo.totalResults || '0'),
      searchTime,
      queries: {
        request: query,
        nextPage: data.queries?.nextPage?.[0]?.inputEncoding
      }
    };
  }

  /**
   * Generate query variations for consensus analysis
   */
  private generateQueryVariations(baseQuery: string, customVariations?: string[]): string[] {
    const variations = [baseQuery];

    if (customVariations) {
      variations.push(...customVariations);
    }

    // Add common variations
    const baseWords = baseQuery.split(' ');
    if (baseWords.length > 2) {
      // Try different word orders
      variations.push(`"${baseQuery}"`); // Exact phrase
      variations.push(`${baseQuery} facts`);
      variations.push(`${baseQuery} verification`);
      variations.push(`${baseQuery} evidence`);
    }

    // Remove duplicates and limit
    return [...new Set(variations)].slice(0, 5);
  }

  /**
   * Analyze consensus from multiple search results
   */
  private analyzeConsensus(allResults: SearchResult[]): ConsensusSearchResponse['consensusIndicators'] {
    const domains = allResults.map(result => result.source.domain);
    const uniqueDomains = [...new Set(domains)];

    // Find common sources (domains that appear in multiple results)
    const domainCounts = domains.reduce((acc, domain) => {
      acc[domain] = (acc[domain] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const commonSources = Object.entries(domainCounts)
      .filter(([_, count]) => count > 1)
      .map(([domain, _]) => domain)
      .slice(0, 5);

    // Assess reliability based on source diversity and quality
    const newsSourceCount = allResults.filter(result => result.source.isNews).length;
    const highReliabilityCount = allResults.filter(result => result.source.reliability === 'high').length;

    const reliabilityScore = Math.min(100, Math.round(
      (uniqueDomains.length * 10) + // Source diversity
      (newsSourceCount * 5) + // News source bonus
      (highReliabilityCount * 15) // High reliability bonus
    ));

    // Simple conflict detection based on result similarity
    const snippets = allResults.map(result => result.snippet.toLowerCase());
    const conflictingInfo = this.detectConflicts(snippets);

    return {
      commonSources,
      conflictingInfo,
      reliabilityScore
    };
  }

  /**
   * Extract published date from search result
   */
  private extractPublishedDate(item: any): string | undefined {
    // Try to extract date from various fields
    if (item.pagemap?.metatags) {
      for (const meta of item.pagemap.metatags) {
        if (meta['article:published_time']) {
          return meta['article:published_time'];
        }
        if (meta['datePublished']) {
          return meta['datePublished'];
        }
      }
    }
    return undefined;
  }

  /**
   * Determine if source is a news outlet
   */
  private isNewsSource(domain: string): boolean {
    const newsKeywords = [
      'news', 'post', 'times', 'herald', 'tribune', 'journal', 'gazette',
      'cnn', 'bbc', 'reuters', 'ap', 'bloomberg', 'npr', 'pbs'
    ];

    const lowerDomain = domain.toLowerCase();
    return newsKeywords.some(keyword => lowerDomain.includes(keyword));
  }

  /**
   * Assess source reliability (basic heuristic)
   */
  private assessSourceReliability(domain: string): 'high' | 'medium' | 'low' {
    const highReliability = [
      'reuters.com', 'ap.org', 'bbc.com', 'npr.org', 'pbs.org',
      'gov', 'edu', 'nih.gov', 'cdc.gov', 'who.int'
    ];

    const mediumReliability = [
      'nytimes.com', 'washingtonpost.com', 'wsj.com', 'economist.com',
      'bloomberg.com', 'cnn.com', 'news'
    ];

    const lowerDomain = domain.toLowerCase();

    if (highReliability.some(trusted => lowerDomain.includes(trusted))) {
      return 'high';
    }

    if (mediumReliability.some(medium => lowerDomain.includes(medium))) {
      return 'medium';
    }

    return 'low';
  }

  /**
   * Simple conflict detection in snippets
   */
  private detectConflicts(snippets: string[]): boolean {
    const conflictKeywords = [
      ['true', 'false'], ['confirmed', 'denied'], ['accurate', 'inaccurate'],
      ['yes', 'no'], ['correct', 'incorrect'], ['factual', 'misleading']
    ];

    for (const [positive, negative] of conflictKeywords) {
      const hasPositive = snippets.some(snippet => snippet.includes(positive));
      const hasNegative = snippets.some(snippet => snippet.includes(negative));

      if (hasPositive && hasNegative) {
        return true;
      }
    }

    return false;
  }
}