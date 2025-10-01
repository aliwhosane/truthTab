/**
 * Response Time Optimizer
 * Optimizes API response times with intelligent caching and performance tracking
 */

import { Logger } from '@/shared/logger';
import { FactCheckRequest, FactCheckResponse, DetectedClaim, ConsensusResult, ClaimAnalysisResult } from '@/shared/types';

interface CacheEntry {
  data: any;
  timestamp: number;
  ttl: number;
  accessCount: number;
  lastAccess: number;
}

interface CacheStatistics {
  hits: number;
  misses: number;
  evictions: number;
  totalRequests: number;
  hitRate: number;
  averageResponseTime: number;
}

interface PerformanceMetrics {
  responseTime: number;
  cacheHit: boolean;
  confidenceLevel: number;
  timestamp: number;
  requestType: 'claim_detection' | 'consensus_verification' | 'breaking_news' | 'full_fact_check';
}

export class ResponseTimeOptimizer {
  private logger: Logger;
  private cache: Map<string, CacheEntry> = new Map();
  private maxCacheSize: number = 1000;
  private performanceHistory: PerformanceMetrics[] = [];
  private maxHistorySize: number = 10000;
  private cacheStats: CacheStatistics;

  constructor() {
    this.logger = new Logger('ResponseTimeOptimizer');
    this.cacheStats = {
      hits: 0,
      misses: 0,
      evictions: 0,
      totalRequests: 0,
      hitRate: 0,
      averageResponseTime: 0
    };

    // Start cache cleanup interval
    this.startCacheCleanup();
  }

  /**
   * Optimize fact-check request with caching and performance tracking
   */
  async optimizeFactCheckRequest(request: FactCheckRequest): Promise<FactCheckResponse> {
    const startTime = Date.now();
    this.cacheStats.totalRequests++;

    try {
      this.logger.info('Starting optimized fact-check request', {
        requestId: request.requestId,
        textLength: request.selectedText.length
      });

      // Normalize claim for consistent caching
      const normalizedClaim = this.normalizeClaimText(request.selectedText);
      const cacheKey = this.generateCacheKey(normalizedClaim, request.sourceUrl);

      // Check cache first
      const cachedResult = await this.getCachedResult(cacheKey);
      if (cachedResult) {
        const responseTime = Date.now() - startTime;
        this.recordPerformanceMetric({
          responseTime,
          cacheHit: true,
          confidenceLevel: cachedResult.confidenceLevel || 0,
          timestamp: Date.now(),
          requestType: 'full_fact_check'
        });

        this.logger.info('Cache hit for fact-check request', {
          requestId: request.requestId,
          responseTime,
          cacheKey
        });

        return this.enhanceCachedResult(cachedResult, request);
      }

      // Execute optimized fact-checking pipeline
      const result = await this.executeOptimizedPipeline(request, normalizedClaim);

      // Cache result with appropriate TTL
      const ttl = this.calculateCacheTTL(result);
      await this.setCachedResult(cacheKey, result, ttl);

      const responseTime = Date.now() - startTime;
      this.recordPerformanceMetric({
        responseTime,
        cacheHit: false,
        confidenceLevel: result.confidenceLevel || 0,
        timestamp: Date.now(),
        requestType: 'full_fact_check'
      });

      this.logger.info('Fact-check request completed', {
        requestId: request.requestId,
        responseTime,
        cached: false
      });

      return result;

    } catch (error) {
      const responseTime = Date.now() - startTime;
      this.logger.error('Fact-check request failed', {
        requestId: request.requestId,
        responseTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      this.recordPerformanceMetric({
        responseTime,
        cacheHit: false,
        confidenceLevel: 0,
        timestamp: Date.now(),
        requestType: 'full_fact_check'
      });

      throw error;
    }
  }

  /**
   * Execute optimized processing pipeline with parallel operations
   */
  private async executeOptimizedPipeline(
    request: FactCheckRequest,
    normalizedClaim: string
  ): Promise<FactCheckResponse> {
    try {
      // Parallel execution of independent operations
      const [claimAnalysis, breakingNewsAnalysis] = await Promise.all([
        this.optimizedClaimDetection(normalizedClaim),
        this.optimizedBreakingNewsDetection(request.sourceUrl)
      ]);

      // Early return if no claims detected
      if (!claimAnalysis.claims || claimAnalysis.claims.length === 0) {
        return this.createNoClaimsResponse(request, breakingNewsAnalysis);
      }

      // Optimized consensus verification with batching
      const verificationResult = await this.optimizedConsensusVerification(claimAnalysis.claims);

      // Build final response
      return this.buildOptimizedResponse(request, claimAnalysis, verificationResult, breakingNewsAnalysis);

    } catch (error) {
      this.logger.error('Pipeline execution failed', { error });
      throw error;
    }
  }

  /**
   * Optimized claim detection with caching
   */
  private async optimizedClaimDetection(normalizedClaim: string): Promise<ClaimAnalysisResult> {
    const startTime = Date.now();
    const cacheKey = `claim_detection:${this.hashText(normalizedClaim)}`;

    // Check cache
    const cached = await this.getCachedResult(cacheKey);
    if (cached) {
      this.recordPerformanceMetric({
        responseTime: Date.now() - startTime,
        cacheHit: true,
        confidenceLevel: cached.confidence || 0,
        timestamp: Date.now(),
        requestType: 'claim_detection'
      });
      return cached;
    }

    try {
      // Simulate claim detection (replace with actual implementation)
      const result: ClaimAnalysisResult = {
        claims: this.detectClaimsFromText(normalizedClaim),
        confidence: 0.85,
        processingTime: Date.now() - startTime,
        metadata: {
          textLength: normalizedClaim.length,
          processingMethod: 'optimized'
        }
      };

      // Cache with 1 hour TTL
      await this.setCachedResult(cacheKey, result, 3600);

      this.recordPerformanceMetric({
        responseTime: Date.now() - startTime,
        cacheHit: false,
        confidenceLevel: result.confidence,
        timestamp: Date.now(),
        requestType: 'claim_detection'
      });

      return result;

    } catch (error) {
      this.logger.error('Claim detection failed', { error });
      throw error;
    }
  }

  /**
   * Optimized consensus verification with parallel processing
   */
  private async optimizedConsensusVerification(claims: DetectedClaim[]): Promise<ConsensusResult> {
    const startTime = Date.now();

    try {
      // Process claims in parallel with limited concurrency
      const batchSize = 3; // Process 3 claims at a time
      const results: any[] = [];

      for (let i = 0; i < claims.length; i += batchSize) {
        const batch = claims.slice(i, i + batchSize);
        const batchPromises = batch.map(claim => this.verifySingleClaimOptimized(claim));
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);
      }

      const consensusResult: ConsensusResult = {
        overallVeracity: this.calculateOverallVeracity(results),
        claimResults: results,
        consensus: this.buildConsensus(results),
        processingTime: Date.now() - startTime,
        metadata: {
          claimsProcessed: claims.length,
          batchSize,
          method: 'parallel_batched'
        }
      };

      this.recordPerformanceMetric({
        responseTime: Date.now() - startTime,
        cacheHit: false,
        confidenceLevel: consensusResult.overallVeracity,
        timestamp: Date.now(),
        requestType: 'consensus_verification'
      });

      return consensusResult;

    } catch (error) {
      this.logger.error('Consensus verification failed', { error });
      throw error;
    }
  }

  /**
   * Verify single claim with caching
   */
  private async verifySingleClaimOptimized(claim: DetectedClaim): Promise<any> {
    const cacheKey = `claim_verification:${this.hashText(claim.text)}`;

    // Check cache
    const cached = await this.getCachedResult(cacheKey);
    if (cached) {
      return cached;
    }

    try {
      // Simulate claim verification (replace with actual implementation)
      const result = {
        claim: claim.text,
        veracity: Math.random() > 0.3 ? 'true' : 'false',
        confidence: 0.7 + Math.random() * 0.3,
        sources: this.generateMockSources(),
        evidence: 'Supporting evidence found in multiple sources'
      };

      // Cache with dynamic TTL based on confidence
      const ttl = result.confidence > 0.8 ? 7200 : 3600; // 2 hours for high confidence, 1 hour otherwise
      await this.setCachedResult(cacheKey, result, ttl);

      return result;

    } catch (error) {
      this.logger.error('Single claim verification failed', { error });
      throw error;
    }
  }

  /**
   * Optimized breaking news detection
   */
  private async optimizedBreakingNewsDetection(sourceUrl: string): Promise<any> {
    const startTime = Date.now();
    const cacheKey = `breaking_news:${this.hashText(sourceUrl)}`;

    // Check cache with shorter TTL for breaking news
    const cached = await this.getCachedResult(cacheKey);
    if (cached) {
      this.recordPerformanceMetric({
        responseTime: Date.now() - startTime,
        cacheHit: true,
        confidenceLevel: cached.confidence || 0,
        timestamp: Date.now(),
        requestType: 'breaking_news'
      });
      return cached;
    }

    try {
      // Simulate breaking news detection
      const result = {
        isBreakingNews: Math.random() > 0.8,
        isRapidlyUpdating: Math.random() > 0.6,
        confidence: 0.75,
        lastUpdated: new Date(),
        category: 'developing'
      };

      // Cache with short TTL for breaking news (5 minutes)
      await this.setCachedResult(cacheKey, result, 300);

      this.recordPerformanceMetric({
        responseTime: Date.now() - startTime,
        cacheHit: false,
        confidenceLevel: result.confidence,
        timestamp: Date.now(),
        requestType: 'breaking_news'
      });

      return result;

    } catch (error) {
      this.logger.error('Breaking news detection failed', { error });
      throw error;
    }
  }

  /**
   * Cache management methods
   */
  private async getCachedResult(key: string): Promise<any | null> {
    const entry = this.cache.get(key);

    if (!entry) {
      this.cacheStats.misses++;
      return null;
    }

    // Check if entry has expired
    if (Date.now() > entry.timestamp + (entry.ttl * 1000)) {
      this.cache.delete(key);
      this.cacheStats.misses++;
      return null;
    }

    // Update access information
    entry.accessCount++;
    entry.lastAccess = Date.now();

    this.cacheStats.hits++;
    this.updateCacheStatistics();

    return entry.data;
  }

  private async setCachedResult(key: string, data: any, ttlSeconds: number): Promise<void> {
    // Implement LRU eviction if cache is full
    if (this.cache.size >= this.maxCacheSize) {
      this.evictLeastRecentlyUsed();
    }

    const entry: CacheEntry = {
      data,
      timestamp: Date.now(),
      ttl: ttlSeconds,
      accessCount: 1,
      lastAccess: Date.now()
    };

    this.cache.set(key, entry);
  }

  private evictLeastRecentlyUsed(): void {
    let oldestKey = '';
    let oldestTime = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccess < oldestTime) {
        oldestTime = entry.lastAccess;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
      this.cacheStats.evictions++;
    }
  }

  /**
   * Cache TTL calculation based on content type and confidence
   */
  private calculateCacheTTL(result: FactCheckResponse): number {
    // Breaking news has shorter cache time
    if (result.isBreakingNews) {
      return 300; // 5 minutes
    }

    // High confidence results can be cached longer
    if (result.confidenceLevel && result.confidenceLevel > 0.8) {
      return 7200; // 2 hours
    }

    // Standard cache time
    return 3600; // 1 hour
  }

  /**
   * Text normalization for consistent caching
   */
  private normalizeClaimText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Remove punctuation
      .replace(/\s+/g, ' ')     // Normalize whitespace
      .trim();
  }

  /**
   * Generate cache key for claim and source URL
   */
  private generateCacheKey(normalizedClaim: string, sourceUrl: string): string {
    const claimHash = this.hashText(normalizedClaim);
    const domainHash = this.hashText(new URL(sourceUrl).hostname);
    return `fact_check:${claimHash}:${domainHash}`;
  }

  /**
   * Simple hash function for text
   */
  private hashText(text: string): string {
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Performance tracking
   */
  private recordPerformanceMetric(metric: PerformanceMetrics): void {
    this.performanceHistory.push(metric);

    // Keep history size manageable
    if (this.performanceHistory.length > this.maxHistorySize) {
      this.performanceHistory.shift();
    }

    this.updateCacheStatistics();
  }

  private updateCacheStatistics(): void {
    this.cacheStats.hitRate = this.cacheStats.totalRequests > 0
      ? this.cacheStats.hits / this.cacheStats.totalRequests
      : 0;

    const recentMetrics = this.performanceHistory.slice(-100);
    this.cacheStats.averageResponseTime = recentMetrics.length > 0
      ? recentMetrics.reduce((sum, m) => sum + m.responseTime, 0) / recentMetrics.length
      : 0;
  }

  /**
   * Get performance statistics
   */
  getPerformanceStatistics(): {
    cache: CacheStatistics;
    performance: {
      averageResponseTime: number;
      cacheHitRate: number;
      totalRequests: number;
      recentPerformance: PerformanceMetrics[];
    };
  } {
    const recentMetrics = this.performanceHistory.slice(-20);

    return {
      cache: { ...this.cacheStats },
      performance: {
        averageResponseTime: this.cacheStats.averageResponseTime,
        cacheHitRate: this.cacheStats.hitRate,
        totalRequests: this.cacheStats.totalRequests,
        recentPerformance: recentMetrics
      }
    };
  }

  /**
   * Cache cleanup and maintenance
   */
  private startCacheCleanup(): void {
    // Clean expired entries every 5 minutes
    setInterval(() => {
      this.cleanupExpiredEntries();
    }, 5 * 60 * 1000);
  }

  private cleanupExpiredEntries(): void {
    const now = Date.now();
    let removedCount = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.timestamp + (entry.ttl * 1000)) {
        this.cache.delete(key);
        removedCount++;
      }
    }

    if (removedCount > 0) {
      this.logger.debug(`Cleaned up ${removedCount} expired cache entries`);
    }
  }

  /**
   * Helper methods for building responses
   */
  private enhanceCachedResult(cachedResult: any, request: FactCheckRequest): FactCheckResponse {
    return {
      ...cachedResult,
      requestId: request.requestId,
      timestamp: new Date(),
      cached: true,
      processingTime: 0 // Cached response
    };
  }

  private createNoClaimsResponse(request: FactCheckRequest, breakingNewsAnalysis: any): FactCheckResponse {
    return {
      requestId: request.requestId,
      verificationStatus: 'no_claims_detected',
      timestamp: new Date(),
      isBreakingNews: breakingNewsAnalysis?.isBreakingNews || false,
      processingTime: 0,
      message: 'No verifiable claims detected in the selected text.'
    };
  }

  private buildOptimizedResponse(
    request: FactCheckRequest,
    claimAnalysis: ClaimAnalysisResult,
    verificationResult: ConsensusResult,
    breakingNewsAnalysis: any
  ): FactCheckResponse {
    return {
      requestId: request.requestId,
      verificationStatus: 'completed',
      timestamp: new Date(),
      claims: claimAnalysis.claims,
      consensus: verificationResult.consensus,
      confidenceLevel: verificationResult.overallVeracity,
      isBreakingNews: breakingNewsAnalysis?.isBreakingNews || false,
      processingTime: claimAnalysis.processingTime + verificationResult.processingTime,
      sources: this.extractSources(verificationResult),
      cached: false
    };
  }

  // Mock helper methods (replace with actual implementations)
  private detectClaimsFromText(text: string): DetectedClaim[] {
    // Simulate claim detection
    return [
      {
        text: text.slice(0, Math.min(100, text.length)),
        confidence: 0.8,
        type: 'factual',
        startPosition: 0,
        endPosition: Math.min(100, text.length)
      }
    ];
  }

  private generateMockSources(): any[] {
    return [
      { name: 'Reuters', url: 'https://reuters.com', bias: 'center' },
      { name: 'AP News', url: 'https://apnews.com', bias: 'center' }
    ];
  }

  private calculateOverallVeracity(results: any[]): number {
    if (results.length === 0) return 0;
    return results.reduce((sum, r) => sum + r.confidence, 0) / results.length;
  }

  private buildConsensus(results: any[]): any {
    return {
      agreement: results.filter(r => r.veracity === 'true').length / results.length,
      sources: results.length,
      methodology: 'consensus_verification'
    };
  }

  private extractSources(verificationResult: ConsensusResult): any[] {
    return verificationResult.claimResults
      .flatMap(r => r.sources || [])
      .slice(0, 10); // Limit to 10 sources
  }
}

// Export singleton instance
export const responseTimeOptimizer = new ResponseTimeOptimizer();