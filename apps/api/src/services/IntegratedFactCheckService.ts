/**
 * Integrated Fact Check Service for TruthTab
 * Combines claim detection with multi-query consensus verification (Story 2.4)
 */

import {
  ConsensusFactCheckRequest,
  ConsensusFactCheckResponse,
  VerifiedClaim,
  DetectedClaim,
  ClaimProcessingError
} from '../../../../packages/shared/types';
import { ClaimProcessor } from './ClaimProcessor';
import { ConsensusVerificationService, BatchVerificationRequest } from './ConsensusVerificationService';
import { Logger, PerformanceTracker } from '../utils/logging';
import { ValidationError, VerificationError } from '../utils/errors';

export class IntegratedFactCheckService {
  private claimProcessor: ClaimProcessor;
  private verificationService: ConsensusVerificationService;
  private logger: Logger;

  constructor(
    geminiApiKey: string,
    searchApiKey: string,
    searchEngineId: string
  ) {
    this.claimProcessor = new ClaimProcessor(geminiApiKey);
    this.verificationService = new ConsensusVerificationService(searchApiKey, searchEngineId);
    this.logger = new Logger('IntegratedFactCheckService');
  }

  /**
   * Main entry point for fact-checking with optional consensus verification
   * Implements Story 2.4 requirements for multi-query consensus verification
   */
  async factCheckWithConsensus(request: ConsensusFactCheckRequest): Promise<ConsensusFactCheckResponse> {
    const tracker = new PerformanceTracker(this.logger, 'factCheckWithConsensus', {
      requestId: request.requestId
    });

    let claimDetectionTime = 0;
    let verificationTime = 0;
    let verificationPerformed = false;

    try {
      this.logger.info('Starting integrated fact-check', {
        requestId: request.requestId,
        textLength: request.text.length,
        verifyDetectedClaims: request.verifyDetectedClaims ?? false,
        timeout: request.timeout
      });

      // Step 1: Detect claims using existing ClaimProcessor
      const detectionTracker = new PerformanceTracker(this.logger, 'claimDetection', {
        requestId: request.requestId
      });

      const claimProcessingRequest = {
        text: request.text,
        context: request.context,
        requestId: request.requestId
      };

      const claimResponse = await this.claimProcessor.detectClaims(claimProcessingRequest);
      claimDetectionTime = detectionTracker.end();

      if (claimResponse.error) {
        const totalProcessingTime = tracker.end();
        return {
          claims: [],
          hasVerifiableClaims: false,
          verificationPerformed: false,
          totalProcessingTime,
          claimDetectionTime,
          verificationTime: 0,
          error: claimResponse.error
        };
      }

      // Convert detected claims to verified claims format
      let verifiedClaims: VerifiedClaim[] = claimResponse.claims.map(claim => ({
        ...claim,
        verification: undefined // Will be populated if verification is performed
      }));

      // Step 2: Perform consensus verification if requested and claims exist
      if (request.verifyDetectedClaims && claimResponse.claims.length > 0) {
        try {
          const verificationTracker = new PerformanceTracker(this.logger, 'consensusVerification', {
            requestId: request.requestId
          });

          verifiedClaims = await this.performConsensusVerification(
            claimResponse.claims,
            request.requestId,
            request.timeout
          );

          verificationTime = verificationTracker.end();
          verificationPerformed = true;

          this.logger.info('Consensus verification completed', {
            requestId: request.requestId,
            claimsVerified: verifiedClaims.length,
            verificationTime
          });

        } catch (verificationError) {
          this.logger.warn('Consensus verification failed, returning claims without verification', {
            requestId: request.requestId,
            error: verificationError instanceof Error ? verificationError.message : String(verificationError)
          });

          // Don't fail the entire request if verification fails - return claims without verification
          verificationPerformed = false;
        }
      }

      const totalProcessingTime = tracker.end();

      this.logger.info('Integrated fact-check completed', {
        requestId: request.requestId,
        claimsDetected: claimResponse.claims.length,
        verificationPerformed,
        totalProcessingTime,
        claimDetectionTime,
        verificationTime
      });

      return {
        claims: verifiedClaims,
        hasVerifiableClaims: verifiedClaims.length > 0,
        verificationPerformed,
        totalProcessingTime,
        claimDetectionTime,
        verificationTime
      };

    } catch (error) {
      const totalProcessingTime = tracker.end();

      this.logger.error('Integrated fact-check failed', {
        requestId: request.requestId,
        error: error instanceof Error ? error.message : String(error),
        totalProcessingTime
      });

      return {
        claims: [],
        hasVerifiableClaims: false,
        verificationPerformed: false,
        totalProcessingTime,
        claimDetectionTime,
        verificationTime,
        error: this.handleFactCheckError(error)
      };
    }
  }

  /**
   * Perform consensus verification on detected claims
   */
  private async performConsensusVerification(
    detectedClaims: DetectedClaim[],
    requestId?: string,
    timeout?: number
  ): Promise<VerifiedClaim[]> {

    if (detectedClaims.length === 0) {
      return [];
    }

    // Prepare batch verification request
    const batchRequest: BatchVerificationRequest = {
      claims: detectedClaims,
      requestId,
      timeout
    };

    const batchResponse = await this.verificationService.verifyClaimsBatch(batchRequest);

    // Convert verification results to VerifiedClaim format
    const verifiedClaims: VerifiedClaim[] = batchResponse.results.map(result => ({
      ...result.claim,
      verification: {
        confidence: result.confidence,
        confidenceScore: result.confidenceScore,
        supportingSources: result.consensus.supportingResults.length,
        contradictingSources: result.consensus.contradictingResults.length,
        totalSources: result.consensus.sourceCount,
        reasoning: result.reasoning,
        searchQueries: result.queries.map(q => q.query),
        conflictDetected: result.consensus.conflictDetected,
        reliabilityScore: result.consensus.reliabilityScore,
        verificationTime: result.processingTime,
        sources: result.consensus.enrichedSources // Include bias-enriched sources (Story 2.5)
      }
    }));

    this.logger.debug('Verification results processed', {
      requestId,
      totalClaims: detectedClaims.length,
      successfulVerifications: batchResponse.successCount,
      failedVerifications: batchResponse.failureCount
    });

    return verifiedClaims;
  }

  /**
   * Handle errors from the integrated fact-checking process
   */
  private handleFactCheckError(error: unknown): ClaimProcessingError {
    if (error instanceof ValidationError) {
      return {
        type: 'invalid_content',
        message: error.message,
        userMessage: 'Please select text that contains factual claims.',
        retryable: false,
        fallbackAvailable: false
      };
    }

    if (error instanceof VerificationError) {
      return {
        type: 'processing_error',
        message: error.message,
        userMessage: 'Verification failed, but claims were detected successfully.',
        retryable: true,
        fallbackAvailable: true // Claims are available without verification
      };
    }

    if (error instanceof Error) {
      if (error.message.includes('quota') || error.message.includes('rate limit')) {
        return {
          type: 'quota_exceeded',
          message: error.message,
          userMessage: 'Service temporarily busy. Please try again in a moment.',
          retryable: true,
          fallbackAvailable: false
        };
      }

      if (error.message.includes('unavailable') || error.message.includes('network')) {
        return {
          type: 'service_unavailable',
          message: error.message,
          userMessage: 'Fact-checking service is temporarily unavailable.',
          retryable: true,
          fallbackAvailable: false
        };
      }
    }

    return {
      type: 'processing_error',
      message: error instanceof Error ? error.message : 'Unknown error',
      userMessage: 'An unexpected error occurred during fact-checking.',
      retryable: true,
      fallbackAvailable: false
    };
  }

  /**
   * Get service statistics for monitoring
   */
  async getServiceStats(): Promise<{
    claimProcessor: { status: 'healthy' | 'unhealthy'; details: string };
    verificationService: { status: 'healthy' | 'unhealthy'; details: string };
    overallStatus: 'healthy' | 'degraded' | 'unhealthy';
  }> {
    const claimProcessorHealth = await this.claimProcessor.healthCheck();
    const verificationServiceHealth = await this.verificationService.healthCheck();

    let overallStatus: 'healthy' | 'degraded' | 'unhealthy';

    if (claimProcessorHealth.status === 'healthy' && verificationServiceHealth.status === 'healthy') {
      overallStatus = 'healthy';
    } else if (claimProcessorHealth.status === 'healthy') {
      overallStatus = 'degraded'; // Can still detect claims but not verify
    } else {
      overallStatus = 'unhealthy';
    }

    return {
      claimProcessor: claimProcessorHealth,
      verificationService: verificationServiceHealth,
      overallStatus
    };
  }

  /**
   * Fact-check without verification (backward compatibility)
   */
  async factCheckOnly(request: ConsensusFactCheckRequest): Promise<ConsensusFactCheckResponse> {
    return this.factCheckWithConsensus({
      ...request,
      verifyDetectedClaims: false
    });
  }

  /**
   * Get verification statistics for a set of verified claims
   */
  getVerificationStats(verifiedClaims: VerifiedClaim[]): {
    totalClaims: number;
    verifiedClaims: number;
    highConfidenceClaims: number;
    uncertainClaims: number;
    potentiallyFalseClaims: number;
    averageConfidenceScore: number;
    averageSourceCount: number;
    conflictDetectedCount: number;
  } {
    const verifiedClaimsWithVerification = verifiedClaims.filter(claim => claim.verification);

    if (verifiedClaimsWithVerification.length === 0) {
      return {
        totalClaims: verifiedClaims.length,
        verifiedClaims: 0,
        highConfidenceClaims: 0,
        uncertainClaims: 0,
        potentiallyFalseClaims: 0,
        averageConfidenceScore: 0,
        averageSourceCount: 0,
        conflictDetectedCount: 0
      };
    }

    const confidenceScoreSum = verifiedClaimsWithVerification
      .reduce((sum, claim) => sum + (claim.verification?.confidenceScore ?? 0), 0);

    const sourceCountSum = verifiedClaimsWithVerification
      .reduce((sum, claim) => sum + (claim.verification?.totalSources ?? 0), 0);

    return {
      totalClaims: verifiedClaims.length,
      verifiedClaims: verifiedClaimsWithVerification.length,
      highConfidenceClaims: verifiedClaimsWithVerification.filter(c => c.verification?.confidence === 'high').length,
      uncertainClaims: verifiedClaimsWithVerification.filter(c => c.verification?.confidence === 'uncertain').length,
      potentiallyFalseClaims: verifiedClaimsWithVerification.filter(c => c.verification?.confidence === 'potentially_false').length,
      averageConfidenceScore: confidenceScoreSum / verifiedClaimsWithVerification.length,
      averageSourceCount: sourceCountSum / verifiedClaimsWithVerification.length,
      conflictDetectedCount: verifiedClaimsWithVerification.filter(c => c.verification?.conflictDetected).length
    };
  }
}