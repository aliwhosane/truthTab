/**
 * Consensus Verification Service for TruthTab
 * Implements multi-query consensus verification as per Story 2.4
 */

import { SearchClient, ConsensusSearchRequest, SearchResult } from '../clients/SearchClient';
import { DetectedClaim, VerificationSource } from '../../../../packages/shared/types';
import { Logger, PerformanceTracker } from '../utils/logging';
import { ValidationError, VerificationError } from '../utils/errors';
import { BiasEvaluationService, BiasEvaluationRequest } from './BiasEvaluationService';

export interface VerificationQuery {
  query: string;
  type: 'direct' | 'negative' | 'context' | 'evidence' | 'counterpoint';
  weight: number; // 0-1, importance of this query in consensus
}

export interface VerificationResult {
  claim: DetectedClaim;
  confidence: 'high' | 'uncertain' | 'potentially_false';
  confidenceScore: number; // 0-1
  queries: VerificationQuery[];
  searchResults: SearchResult[];
  consensus: {
    supportingResults: SearchResult[];
    contradictingResults: SearchResult[];
    neutralResults: SearchResult[];
    reliabilityScore: number;
    sourceCount: number;
    conflictDetected: boolean;
    enrichedSources?: VerificationSource[]; // Story 2.5: Bias-enriched sources
  };
  reasoning: string;
  processingTime: number;
}

export interface BatchVerificationRequest {
  claims: DetectedClaim[];
  requestId?: string;
  timeout?: number; // Maximum time in milliseconds
}

export interface BatchVerificationResponse {
  results: VerificationResult[];
  totalProcessingTime: number;
  successCount: number;
  failureCount: number;
  requestId?: string;
}

export class ConsensusVerificationService {
  private searchClient: SearchClient;
  private biasEvaluationService: BiasEvaluationService;
  private logger: Logger;
  private readonly DEFAULT_TIMEOUT = 5000; // 5 seconds as per AC 5

  constructor(searchApiKey: string, searchEngineId: string) {
    this.searchClient = new SearchClient(searchApiKey, searchEngineId);
    this.biasEvaluationService = new BiasEvaluationService();
    this.logger = new Logger('ConsensusVerificationService');
  }

  /**
   * Verify multiple claims using consensus algorithm - Main entry point for Story 2.4
   */
  async verifyClaimsBatch(request: BatchVerificationRequest): Promise<BatchVerificationResponse> {
    const tracker = new PerformanceTracker(this.logger, 'verifyClaimsBatch', {
      requestId: request.requestId
    });

    const timeout = request.timeout || this.DEFAULT_TIMEOUT;
    let successCount = 0;
    let failureCount = 0;

    try {
      this.logger.info('Starting batch claim verification', {
        requestId: request.requestId,
        claimCount: request.claims.length,
        timeout
      });

      // Validate input
      if (!request.claims || request.claims.length === 0) {
        throw new ValidationError('No claims provided for verification');
      }

      if (request.claims.length > 10) {
        throw new ValidationError('Maximum 10 claims can be verified per batch');
      }

      // Process claims with timeout protection
      const verificationPromises = request.claims.map(async (claim, index) => {
        try {
          // Add staggered delay to avoid overwhelming APIs
          if (index > 0) {
            await new Promise(resolve => setTimeout(resolve, 300 * index));
          }

          const result = await Promise.race([
            this.verifySingleClaim(claim, request.requestId),
            this.createTimeoutPromise(timeout, claim)
          ]);

          successCount++;
          return result;
        } catch (error) {
          failureCount++;
          this.logger.warn('Claim verification failed', {
            requestId: request.requestId,
            claim: claim.claimText.substring(0, 50),
            error: error instanceof Error ? error.message : String(error)
          });

          return this.createFailedVerificationResult(claim, error);
        }
      });

      const results = await Promise.all(verificationPromises);
      const totalProcessingTime = tracker.end();

      this.logger.info('Batch verification completed', {
        requestId: request.requestId,
        successCount,
        failureCount,
        totalProcessingTime
      });

      return {
        results,
        totalProcessingTime,
        successCount,
        failureCount,
        requestId: request.requestId
      };

    } catch (error) {
      const totalProcessingTime = tracker.end();

      this.logger.error('Batch verification failed', {
        requestId: request.requestId,
        error: error instanceof Error ? error.message : String(error),
        totalProcessingTime
      });

      throw new VerificationError(
        'Batch verification failed',
        { originalError: error instanceof Error ? error.message : String(error) },
        request.requestId
      );
    }
  }

  /**
   * Verify a single claim using multi-query consensus approach
   */
  private async verifySingleClaim(claim: DetectedClaim, requestId?: string): Promise<VerificationResult> {
    const tracker = new PerformanceTracker(this.logger, 'verifySingleClaim', { requestId });

    try {
      // Step 1: Generate multiple search queries (AC 1)
      const queries = this.generateVerificationQueries(claim);

      this.logger.debug('Generated verification queries', {
        requestId,
        claim: claim.claimText.substring(0, 50),
        queryCount: queries.length
      });

      // Step 2: Execute searches using consensus search (AC 2)
      const searchResults = await this.executeConsensusSearch(queries, requestId);

      // Step 3: Enrich search results with bias evaluation (Story 2.5)
      const enrichedSources = await this.enrichSourcesWithBiasEvaluation(searchResults, claim, requestId);

      // Step 4: Analyze results for consensus (AC 3)
      const consensus = this.analyzeConsensus(searchResults, claim);

      // Step 5: Determine confidence level (AC 4)
      const { confidence, confidenceScore, reasoning } = this.determineConfidenceLevel(consensus, claim);

      const processingTime = tracker.end();

      return {
        claim,
        confidence,
        confidenceScore,
        queries,
        searchResults,
        consensus: {
          ...consensus,
          enrichedSources // Add bias-enriched sources to consensus
        },
        reasoning,
        processingTime
      };

    } catch (error) {
      const processingTime = tracker.end();

      this.logger.error('Single claim verification failed', {
        requestId,
        claim: claim.claimText.substring(0, 50),
        error: error instanceof Error ? error.message : String(error),
        processingTime
      });

      throw error;
    }
  }

  /**
   * Generate 3-5 search queries per claim using different formulations (AC 1)
   */
  private generateVerificationQueries(claim: DetectedClaim): VerificationQuery[] {
    const baseQuery = claim.claimText;
    const queries: VerificationQuery[] = [];

    // 1. Direct query - exact claim
    queries.push({
      query: `"${baseQuery}"`,
      type: 'direct',
      weight: 0.3
    });

    // 2. Evidence-seeking query
    queries.push({
      query: `${baseQuery} evidence facts verification`,
      type: 'evidence',
      weight: 0.25
    });

    // 3. Context query - broader search
    queries.push({
      query: this.extractKeyTerms(baseQuery),
      type: 'context',
      weight: 0.2
    });

    // 4. Counterpoint query - look for opposing views
    queries.push({
      query: `${baseQuery} false debunked myth`,
      type: 'counterpoint',
      weight: 0.15
    });

    // 5. Fact-check specific query
    queries.push({
      query: `fact check ${baseQuery}`,
      type: 'evidence',
      weight: 0.1
    });

    return queries.slice(0, 5); // Limit to 5 queries as per AC
  }

  /**
   * Extract key terms from claim for broader search
   */
  private extractKeyTerms(claimText: string): string {
    // Remove common words and extract meaningful terms
    const stopWords = new Set([
      'the', 'is', 'at', 'which', 'on', 'and', 'a', 'to', 'are', 'as', 'was', 'were',
      'been', 'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
      'should', 'may', 'might', 'can', 'of', 'in', 'for', 'with', 'by', 'from', 'up',
      'about', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to',
      'under', 'again', 'further', 'then', 'once'
    ]);

    const words = claimText.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.has(word));

    // Take the most significant words (prioritize longer words and numbers)
    const significantWords = words
      .sort((a, b) => {
        // Prioritize numbers and longer words
        const aScore = (/\d/.test(a) ? 2 : 0) + a.length;
        const bScore = (/\d/.test(b) ? 2 : 0) + b.length;
        return bScore - aScore;
      })
      .slice(0, 5);

    return significantWords.join(' ');
  }

  /**
   * Execute consensus search using multiple queries
   */
  private async executeConsensusSearch(queries: VerificationQuery[], requestId?: string): Promise<SearchResult[]> {
    const baseQuery = queries[0].query;
    const variations = queries.slice(1).map(q => q.query);

    const consensusRequest: ConsensusSearchRequest = {
      baseQuery,
      variations,
      maxResults: 30,
      requestId
    };

    const consensusResponse = await this.searchClient.consensusSearch(consensusRequest);
    return consensusResponse.allResults;
  }

  /**
   * Analyze search results to build consensus information (AC 3)
   */
  private analyzeConsensus(searchResults: SearchResult[], claim: DetectedClaim): VerificationResult['consensus'] {
    const supportingResults: SearchResult[] = [];
    const contradictingResults: SearchResult[] = [];
    const neutralResults: SearchResult[] = [];

    // Analyze each result for supporting/contradicting evidence
    searchResults.forEach(result => {
      const relevanceScore = this.calculateRelevanceScore(result, claim);

      if (relevanceScore > 0.6) {
        const sentiment = this.analyzeSentiment(result, claim);

        if (sentiment > 0.3) {
          supportingResults.push(result);
        } else if (sentiment < -0.3) {
          contradictingResults.push(result);
        } else {
          neutralResults.push(result);
        }
      } else {
        neutralResults.push(result);
      }
    });

    // Calculate reliability score based on sources
    const uniqueDomains = new Set(searchResults.map(r => r.source.domain));
    const highReliabilityCount = searchResults.filter(r => r.source.reliability === 'high').length;
    const newsSourceCount = searchResults.filter(r => r.source.isNews).length;

    const reliabilityScore = Math.min(100, Math.round(
      (uniqueDomains.size * 8) + // Source diversity
      (highReliabilityCount * 15) + // High reliability sources
      (newsSourceCount * 5) + // News source bonus
      (supportingResults.length * 3) // Supporting evidence bonus
    )) / 100;

    // Detect conflicts (AC 6)
    const conflictDetected = contradictingResults.length > 0 &&
                            supportingResults.length > 0 &&
                            contradictingResults.length >= supportingResults.length * 0.3;

    return {
      supportingResults,
      contradictingResults,
      neutralResults,
      reliabilityScore,
      sourceCount: uniqueDomains.size,
      conflictDetected
    };
  }

  /**
   * Calculate relevance of search result to claim
   */
  private calculateRelevanceScore(result: SearchResult, claim: DetectedClaim): number {
    const claimWords = new Set(claim.claimText.toLowerCase().split(/\s+/));
    const resultText = (result.title + ' ' + result.snippet).toLowerCase();
    const resultWords = new Set(resultText.split(/\s+/));

    // Calculate word overlap
    const intersection = new Set([...claimWords].filter(word => resultWords.has(word)));
    const overlap = intersection.size / claimWords.size;

    // Boost score for exact phrase matches
    const phraseBoost = result.snippet.toLowerCase().includes(claim.claimText.toLowerCase()) ? 0.3 : 0;

    return Math.min(1, overlap + phraseBoost);
  }

  /**
   * Analyze sentiment of search result toward claim
   */
  private analyzeSentiment(result: SearchResult, claim: DetectedClaim): number {
    const text = (result.title + ' ' + result.snippet).toLowerCase();

    // Simple keyword-based sentiment analysis
    const positiveWords = ['confirmed', 'verified', 'true', 'accurate', 'correct', 'factual', 'established'];
    const negativeWords = ['false', 'incorrect', 'debunked', 'myth', 'fake', 'misleading', 'disputed'];

    let score = 0;

    positiveWords.forEach(word => {
      if (text.includes(word)) score += 0.2;
    });

    negativeWords.forEach(word => {
      if (text.includes(word)) score -= 0.2;
    });

    return Math.max(-1, Math.min(1, score));
  }

  /**
   * Determine confidence level based on consensus analysis (AC 4)
   */
  private determineConfidenceLevel(
    consensus: VerificationResult['consensus'],
    claim: DetectedClaim
  ): { confidence: 'high' | 'uncertain' | 'potentially_false'; confidenceScore: number; reasoning: string } {

    const { supportingResults, contradictingResults, reliabilityScore, sourceCount, conflictDetected } = consensus;

    let confidenceScore = 0.5; // Start neutral
    let reasoning = '';

    // Factor in supporting evidence
    if (supportingResults.length > 0) {
      confidenceScore += Math.min(0.3, supportingResults.length * 0.1);
      reasoning += `${supportingResults.length} sources support this claim. `;
    }

    // Factor in contradicting evidence
    if (contradictingResults.length > 0) {
      confidenceScore -= Math.min(0.4, contradictingResults.length * 0.15);
      reasoning += `${contradictingResults.length} sources contradict this claim. `;
    }

    // Factor in source reliability
    confidenceScore += reliabilityScore * 0.2;
    reasoning += `Source reliability score: ${Math.round(reliabilityScore * 100)}%. `;

    // Factor in source diversity
    if (sourceCount >= 5) {
      confidenceScore += 0.1;
      reasoning += `Good source diversity (${sourceCount} unique sources). `;
    }

    // Handle conflicts (AC 6)
    if (conflictDetected) {
      confidenceScore = Math.min(confidenceScore, 0.5); // Cap at uncertain when conflicted
      reasoning += 'Conflicting information detected. ';
    }

    // Normalize confidence score
    confidenceScore = Math.max(0, Math.min(1, confidenceScore));

    // Categorize confidence (AC 4)
    let confidence: 'high' | 'uncertain' | 'potentially_false';

    if (confidenceScore >= 0.7 && !conflictDetected) {
      confidence = 'high';
    } else if (confidenceScore <= 0.3 && contradictingResults.length > supportingResults.length) {
      confidence = 'potentially_false';
    } else {
      confidence = 'uncertain';
    }

    return { confidence, confidenceScore, reasoning: reasoning.trim() };
  }

  /**
   * Create timeout promise for graceful degradation (AC 7)
   */
  private createTimeoutPromise(timeout: number, claim: DetectedClaim): Promise<VerificationResult> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Verification timeout after ${timeout}ms`));
      }, timeout);
    });
  }

  /**
   * Create failed verification result for graceful error handling
   */
  private createFailedVerificationResult(claim: DetectedClaim, error: unknown): VerificationResult {
    return {
      claim,
      confidence: 'uncertain',
      confidenceScore: 0.5,
      queries: [],
      searchResults: [],
      consensus: {
        supportingResults: [],
        contradictingResults: [],
        neutralResults: [],
        reliabilityScore: 0,
        sourceCount: 0,
        conflictDetected: false
      },
      reasoning: `Verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      processingTime: 0
    };
  }

  /**
   * Enrich search results with bias evaluation (Story 2.5)
   */
  private async enrichSourcesWithBiasEvaluation(
    searchResults: SearchResult[],
    claim: DetectedClaim,
    requestId?: string
  ): Promise<VerificationSource[]> {
    try {
      // Prepare bias evaluation requests for all sources
      const biasRequests: BiasEvaluationRequest[] = searchResults.map(result => ({
        domain: result.source.domain,
        url: result.link,
        publishedDate: result.publishedDate ? new Date(result.publishedDate) : undefined,
        title: result.title,
        requestId
      }));

      // Batch evaluate bias for all sources
      const biasEvaluations = await this.biasEvaluationService.evaluateSourcesBatch(biasRequests);

      // Convert to VerificationSource format with bias information
      const enrichedSources: VerificationSource[] = searchResults.map((result, index) => {
        const biasEval = biasEvaluations[index];
        const relevanceScore = this.calculateRelevanceScore(result, claim);
        const supportType = this.determineSupportType(result, claim);

        return {
          title: result.title,
          url: result.link,
          domain: result.source.domain,
          snippet: result.snippet,
          publishedDate: result.publishedDate,
          bias: {
            label: biasEval.biasLabel,
            score: biasEval.biasScore,
            confidence: biasEval.confidence
          },
          credibility: {
            level: biasEval.credibilityLevel,
            score: biasEval.credibilityScore,
            factors: {
              domainAuthority: biasEval.factors.domainAuthority,
              sourceType: biasEval.factors.sourceType,
              isNewsOrganization: biasEval.factors.isNewsOrganization,
              hasFactCheckingPartnership: biasEval.factors.hasFactCheckingPartnership
            }
          },
          supportType,
          relevanceScore
        };
      });

      this.logger.debug('Sources enriched with bias evaluation', {
        requestId,
        sourceCount: enrichedSources.length,
        biasDistribution: this.getBiasDistribution(enrichedSources)
      });

      return enrichedSources;

    } catch (error) {
      this.logger.warn('Failed to enrich sources with bias evaluation', {
        requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      // Return basic VerificationSource objects without bias info as fallback
      return searchResults.map(result => ({
        title: result.title,
        url: result.link,
        domain: result.source.domain,
        snippet: result.snippet,
        publishedDate: result.publishedDate,
        bias: {
          label: 'unknown' as const,
          score: 0,
          confidence: 0
        },
        credibility: {
          level: result.source.reliability || 'unknown' as const,
          score: 0.5,
          factors: {
            domainAuthority: 0.5,
            sourceType: 'unknown' as const,
            isNewsOrganization: result.source.isNews,
            hasFactCheckingPartnership: false
          }
        },
        supportType: this.determineSupportType(result, claim),
        relevanceScore: this.calculateRelevanceScore(result, claim)
      }));
    }
  }

  /**
   * Determine support type for a search result
   */
  private determineSupportType(result: SearchResult, claim: DetectedClaim): 'supporting' | 'contradicting' | 'neutral' {
    const sentiment = this.analyzeSentiment(result, claim);

    if (sentiment > 0.3) return 'supporting';
    if (sentiment < -0.3) return 'contradicting';
    return 'neutral';
  }

  /**
   * Get bias distribution for logging
   */
  private getBiasDistribution(sources: VerificationSource[]): Record<string, number> {
    const distribution: Record<string, number> = {};

    sources.forEach(source => {
      const bias = source.bias.label;
      distribution[bias] = (distribution[bias] || 0) + 1;
    });

    return distribution;
  }

  /**
   * Health check for the verification service
   */
  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; details: string }> {
    try {
      const searchHealth = await this.searchClient.healthCheck();

      if (searchHealth.status === 'healthy') {
        return {
          status: 'healthy',
          details: `ConsensusVerificationService operational (Search response time: ${searchHealth.responseTime}ms)`
        };
      } else {
        return {
          status: 'unhealthy',
          details: 'Search API is unhealthy'
        };
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        details: `Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }
}