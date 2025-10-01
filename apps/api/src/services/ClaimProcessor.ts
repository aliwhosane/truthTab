/**
 * ClaimProcessor service for TruthTab
 * Handles claim detection and processing using Google Gemini 2.5 Pro
 */

import {
  DetectedClaim,
  ClaimType,
  ClaimProcessingRequest,
  ClaimProcessingResponse,
  ClaimProcessingError
} from '../../../../packages/shared/types';
import { GeminiClient, ClaimDetectionRequest, ClaimDetectionResponse } from '../clients/GeminiClient';
import { Logger } from '../utils/logging';
import { ValidationError } from '../utils/errors';

export class ClaimProcessor {
  private geminiClient: GeminiClient;
  private logger: Logger;

  constructor(geminiApiKey: string) {
    this.geminiClient = new GeminiClient(geminiApiKey);
    this.logger = new Logger('ClaimProcessor');
  }

  /**
   * Main entry point for claim detection and processing
   */
  async detectClaims(request: ClaimProcessingRequest): Promise<ClaimProcessingResponse> {
    const startTime = Date.now();

    try {
      // Validate input text
      this.validateInputText(request.text);

      // Preprocess text for optimal analysis
      const processedText = this.preprocessText(request.text);

      this.logger.info('Starting claim detection', {
        requestId: request.requestId,
        inputLength: request.text.length,
        processedLength: processedText.length
      });

      // Build Gemini client request
      const geminiRequest: ClaimDetectionRequest = {
        text: processedText,
        context: request.context && request.context.sourceUrl ? request.context : undefined,
        requestId: request.requestId
      };

      // Detect claims using Gemini API
      const geminiResponse = await this.geminiClient.detectClaims(geminiRequest);

      // Convert Gemini response to our format
      const detectedClaims = this.convertGeminiResponseToClaims(geminiResponse, request.text);

      // Validate and filter claims
      const validatedClaims = this.validateAndFilterClaims(detectedClaims, request.text);

      const processingTime = Date.now() - startTime;

      this.logger.info('Claim detection completed', {
        requestId: request.requestId,
        inputLength: request.text.length,
        claimsDetected: validatedClaims.length,
        processingTime
      });

      return {
        claims: validatedClaims,
        hasVerifiableClaims: validatedClaims.length > 0,
        processingTime
      };

    } catch (error) {
      const processingTime = Date.now() - startTime;

      this.logger.error('Claim detection failed', {
        requestId: request.requestId,
        error: error instanceof Error ? error.message : String(error),
        processingTime
      });

      return {
        claims: [],
        hasVerifiableClaims: false,
        processingTime,
        error: this.handleClaimProcessingError(error)
      };
    }
  }

  /**
   * Validate input text meets requirements with quality assessment
   */
  private validateInputText(text: string): void {
    if (!text || typeof text !== 'string') {
      throw new ValidationError('Text is required and must be a string');
    }

    const trimmedText = text.trim();

    // Length validation (AC: 4)
    if (trimmedText.length < 10) {
      throw new ValidationError('Selected text too short for claim detection (minimum 10 characters)');
    }

    if (trimmedText.length > 1000) {
      throw new ValidationError('Selected text too long for processing (maximum 1000 characters)');
    }

    // Basic content validation
    if (!/[a-zA-Z0-9]/.test(trimmedText)) {
      throw new ValidationError('Selected text must contain meaningful content');
    }

    // Text quality assessment for meaningful claim extraction
    const qualityScore = this.assessTextQuality(trimmedText);

    if (qualityScore < 0.3) {
      throw new ValidationError('Selected text does not contain sufficient content for meaningful claim detection');
    }

    this.logger.debug('Text validation passed', {
      length: trimmedText.length,
      qualityScore: qualityScore
    });
  }

  /**
   * Assess text quality for meaningful claim extraction
   */
  private assessTextQuality(text: string): number {
    let score = 0.5; // Base score

    // Word count (meaningful text should have multiple words)
    const wordCount = text.split(/\s+/).filter(word => word.length > 2).length;
    if (wordCount >= 5) score += 0.2;
    if (wordCount >= 10) score += 0.1;

    // Sentence structure (presence of punctuation)
    if (/[.!?]/.test(text)) score += 0.1;

    // Numbers or specific facts (good indicators for claims)
    if (/\d+/.test(text)) score += 0.1;

    // Proper nouns (names, places - good for factual content)
    if (/[A-Z][a-z]+/.test(text)) score += 0.1;

    // Penalize for spam-like content
    if (text.includes('!!!') || text.includes('???')) score -= 0.2;

    // Penalize for mostly symbols or special characters
    const alphanumericRatio = (text.match(/[a-zA-Z0-9]/g) || []).length / text.length;
    if (alphanumericRatio < 0.6) score -= 0.3;

    return Math.max(0, Math.min(1, score));
  }

  /**
   * Preprocess text for optimal claim analysis
   */
  private preprocessText(text: string): string {
    return text
      .trim()
      // Normalize whitespace
      .replace(/\s+/g, ' ')
      // Normalize quotes
      .replace(/[""]/g, '"')
      .replace(/['']/g, "'")
      // Remove excessive punctuation
      .replace(/\.{3,}/g, '...')
      // Clean up line breaks
      .replace(/\n\s*\n/g, '\n\n');
  }

  /**
   * Convert Gemini API response to our DetectedClaim format
   */
  private convertGeminiResponseToClaims(
    geminiResponse: ClaimDetectionResponse,
    originalText: string
  ): DetectedClaim[] {
    return geminiResponse.claims.map(geminiClaim => ({
      claimText: geminiClaim.claimText,
      confidence: geminiClaim.confidence / 100, // Convert 0-100 to 0-1
      claimType: this.mapClaimType(geminiClaim.claimType),
      extractionReason: geminiClaim.reasoning,
      originalText: geminiClaim.context || this.extractClaimContext(geminiClaim.claimText, originalText)
    }));
  }

  /**
   * Map Gemini claim types to our ClaimType enum
   */
  private mapClaimType(geminiClaimType: string): ClaimType {
    switch (geminiClaimType.toLowerCase()) {
      case 'factual':
        return ClaimType.FACTUAL;
      case 'statistical':
        return ClaimType.STATISTICAL;
      case 'prediction':
        // Map predictions to factual for now
        return ClaimType.FACTUAL;
      case 'opinion':
        // This shouldn't happen if Gemini is working correctly
        return ClaimType.FACTUAL;
      default:
        return ClaimType.FACTUAL;
    }
  }

  /**
   * Extract context around a claim from the original text
   */
  private extractClaimContext(claimText: string, originalText: string): string {
    const claimIndex = originalText.indexOf(claimText);

    if (claimIndex === -1) {
      // If exact match not found, return the claim itself
      return claimText;
    }

    // Extract context around the claim (50 characters before and after)
    const contextStart = Math.max(0, claimIndex - 50);
    const contextEnd = Math.min(originalText.length, claimIndex + claimText.length + 50);

    let context = originalText.substring(contextStart, contextEnd);

    // Add ellipsis if we truncated
    if (contextStart > 0) {
      context = '...' + context;
    }
    if (contextEnd < originalText.length) {
      context = context + '...';
    }

    return context;
  }

  /**
   * Validate and filter detected claims
   */
  private validateAndFilterClaims(claims: DetectedClaim[], originalText: string): DetectedClaim[] {
    return claims.filter(claim => {
      // Filter out claims with very low confidence
      if (claim.confidence < 0.3) {
        this.logger.debug('Filtered out low confidence claim', {
          claim: claim.claimText,
          confidence: claim.confidence
        });
        return false;
      }

      // Filter out very short claims
      if (claim.claimText.length < 5) {
        this.logger.debug('Filtered out short claim', {
          claim: claim.claimText,
          length: claim.claimText.length
        });
        return false;
      }

      // Filter out claims that are just the entire original text
      if (claim.claimText.length > originalText.length * 0.8) {
        this.logger.debug('Filtered out overly broad claim', {
          claim: claim.claimText.substring(0, 50) + '...',
          claimLength: claim.claimText.length,
          originalLength: originalText.length
        });
        return false;
      }

      return true;
    })
    .map(claim => ({
      ...claim,
      // Ensure confidence is between 0 and 1
      confidence: Math.max(0, Math.min(1, claim.confidence))
    }))
    .sort((a, b) => b.confidence - a.confidence); // Sort by confidence descending
  }

  /**
   * Handle claim processing errors and convert to user-friendly format
   */
  private handleClaimProcessingError(error: unknown): ClaimProcessingError {
    if (error instanceof ValidationError) {
      return {
        type: 'invalid_content',
        message: error.message,
        userMessage: 'Please select text that contains factual claims.',
        retryable: false,
        fallbackAvailable: false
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
      userMessage: 'An unexpected error occurred during analysis.',
      retryable: true,
      fallbackAvailable: false
    };
  }

  /**
   * Health check for the claim processor
   */
  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; details: string }> {
    try {
      const geminiHealth = await this.geminiClient.healthCheck();

      if (geminiHealth.status === 'healthy') {
        return {
          status: 'healthy',
          details: `ClaimProcessor operational (Gemini response time: ${geminiHealth.responseTime}ms)`
        };
      } else {
        return {
          status: 'unhealthy',
          details: 'Gemini API is unhealthy'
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