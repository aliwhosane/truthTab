/**
 * Google Gemini 2.5 Pro API client for TruthTab
 * Handles AI-powered claim detection and text analysis
 */

import { GoogleGenerativeAI, GenerativeModel, GenerateContentResult } from '@google/generative-ai';
import { Logger, PerformanceTracker } from '@/utils/logging';
import { GeminiApiError, NetworkError, RetryHandler } from '@/utils/errors';
import { RateLimiter, CircuitBreaker } from '@/utils/rate-limiting';
import { RequestValidator } from '@/utils/validation';

export interface ClaimDetectionRequest {
  text: string;
  context?: {
    sourceUrl?: string;
    title?: string;
    domain?: string;
  };
  requestId?: string;
}

export interface DetectedClaim {
  claimText: string;
  confidence: number;
  claimType: 'factual' | 'statistical' | 'historical' | 'scientific' | 'geographical';
  context: string;
  reasoning: string;
}

export interface ClaimDetectionResponse {
  claims: DetectedClaim[];
  summary: string;
  totalClaims: number;
  processingTime: number;
  tokensUsed: number;
}

export interface FactVerificationRequest {
  claim: string;
  context?: string;
  requestId?: string;
}

export interface FactVerificationResponse {
  analysis: string;
  confidence: number;
  needsMoreEvidence: boolean;
  suggestedQueries: string[];
  reasoning: string;
  tokensUsed: number;
}

/**
 * Google Gemini API client wrapper
 */
export class GeminiClient {
  private genAI: GoogleGenerativeAI;
  private model: GenerativeModel;
  private logger: Logger;
  private rateLimiter: RateLimiter;
  private circuitBreaker: CircuitBreaker;

  constructor(apiKey: string) {
    if (!RequestValidator.validateApiKey(apiKey, 'gemini')) {
      throw new GeminiApiError('Invalid Gemini API key format');
    }

    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({
      model: 'gemini-1.5-pro',
      generationConfig: {
        temperature: 0.1, // Low temperature for factual analysis
        topP: 0.8,
        topK: 40,
        maxOutputTokens: 2048
      }
    });

    this.logger = new Logger('GeminiClient');
    this.rateLimiter = RateLimiter.getInstance();
    this.circuitBreaker = new CircuitBreaker();
  }

  /**
   * Detect verifiable claims in text
   */
  async detectClaims(request: ClaimDetectionRequest): Promise<ClaimDetectionResponse> {
    const tracker = new PerformanceTracker(this.logger, 'detectClaims', {
      requestId: request.requestId
    });

    try {
      // Validate input
      if (!request.text || request.text.trim().length < 10) {
        throw new GeminiApiError('Text must be at least 10 characters long');
      }

      const sanitizedText = RequestValidator.sanitizeText(request.text);

      // Check circuit breaker
      if (this.circuitBreaker.isOpen('gemini')) {
        throw new GeminiApiError('Gemini service temporarily unavailable due to repeated failures');
      }

      // Check rate limits (estimate tokens based on text length)
      const estimatedTokens = Math.ceil(sanitizedText.length / 4) + 500; // Input + output estimate
      await this.rateLimiter.checkGeminiQuota(estimatedTokens);

      this.logger.apiCall('gemini', 'detectClaims', 'POST', {
        requestId: request.requestId,
        textLength: sanitizedText.length,
        estimatedTokens
      });

      const prompt = this.buildClaimDetectionPrompt(sanitizedText, request.context);

      const result = await RetryHandler.withRetry(
        () => this.model.generateContent(prompt),
        3,
        request.requestId
      );

      const response = this.parseClaimDetectionResponse(result);

      // Record usage
      this.rateLimiter.recordGeminiUsage(response.tokensUsed);
      this.circuitBreaker.recordSuccess('gemini');

      const duration = tracker.end();
      this.logger.apiResponse('gemini', 200, duration, {
        requestId: request.requestId,
        claimsFound: response.totalClaims,
        tokensUsed: response.tokensUsed
      });

      return {
        ...response,
        processingTime: duration
      };

    } catch (error) {
      this.circuitBreaker.recordFailure('gemini');

      if (error instanceof GeminiApiError) {
        throw error;
      }

      this.logger.error('Claim detection failed', {
        requestId: request.requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      // Enhanced error handling for specific Gemini API scenarios
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Content policy violations
      if (errorMessage.includes('content policy') || errorMessage.includes('safety') ||
          errorMessage.includes('blocked') || errorMessage.includes('inappropriate')) {
        throw new GeminiApiError(
          'Content policy violation - text may contain inappropriate content',
          {
            originalError: errorMessage,
            errorType: 'content_policy',
            userMessage: 'The selected text cannot be analyzed due to content policy restrictions. Please select different text.'
          },
          request.requestId
        );
      }

      // Quota and rate limiting
      if (errorMessage.includes('quota') || errorMessage.includes('rate limit') ||
          errorMessage.includes('429') || errorMessage.includes('limit exceeded')) {
        throw new GeminiApiError(
          'API quota exceeded - too many requests',
          {
            originalError: errorMessage,
            errorType: 'quota_exceeded',
            userMessage: 'Service is temporarily busy. Please try again in a moment.'
          },
          request.requestId
        );
      }

      // Network connectivity issues
      if (errorMessage.includes('fetch') || errorMessage.includes('network') ||
          errorMessage.includes('connection') || errorMessage.includes('timeout')) {
        throw new NetworkError('Failed to connect to Gemini API', { originalError: errorMessage });
      }

      // Service unavailable
      if (errorMessage.includes('503') || errorMessage.includes('502') ||
          errorMessage.includes('unavailable') || errorMessage.includes('maintenance')) {
        throw new GeminiApiError(
          'Gemini API service temporarily unavailable',
          {
            originalError: errorMessage,
            errorType: 'service_unavailable',
            userMessage: 'Fact-checking service is temporarily unavailable. Please try again later.'
          },
          request.requestId
        );
      }

      // Authentication issues
      if (errorMessage.includes('401') || errorMessage.includes('unauthorized') ||
          errorMessage.includes('api key') || errorMessage.includes('authentication')) {
        throw new GeminiApiError(
          'API authentication failed',
          {
            originalError: errorMessage,
            errorType: 'authentication_error',
            userMessage: 'Service configuration error. Please contact support.'
          },
          request.requestId
        );
      }

      // Generic error
      throw new GeminiApiError(
        'Claim detection failed',
        {
          originalError: errorMessage,
          errorType: 'processing_error',
          userMessage: 'An unexpected error occurred during analysis. Please try again.'
        },
        request.requestId
      );
    }
  }

  /**
   * Verify a specific claim
   */
  async verifyClaim(request: FactVerificationRequest): Promise<FactVerificationResponse> {
    const tracker = new PerformanceTracker(this.logger, 'verifyClaim', {
      requestId: request.requestId
    });

    try {
      // Validate input
      if (!request.claim || request.claim.trim().length < 5) {
        throw new GeminiApiError('Claim must be at least 5 characters long');
      }

      const sanitizedClaim = RequestValidator.sanitizeText(request.claim);

      // Check circuit breaker
      if (this.circuitBreaker.isOpen('gemini')) {
        throw new GeminiApiError('Gemini service temporarily unavailable due to repeated failures');
      }

      // Check rate limits
      const estimatedTokens = Math.ceil(sanitizedClaim.length / 4) + 800;
      await this.rateLimiter.checkGeminiQuota(estimatedTokens);

      this.logger.apiCall('gemini', 'verifyClaim', 'POST', {
        requestId: request.requestId,
        claimLength: sanitizedClaim.length,
        estimatedTokens
      });

      const prompt = this.buildFactVerificationPrompt(sanitizedClaim, request.context);

      const result = await RetryHandler.withRetry(
        () => this.model.generateContent(prompt),
        3,
        request.requestId
      );

      const response = this.parseFactVerificationResponse(result);

      // Record usage
      this.rateLimiter.recordGeminiUsage(response.tokensUsed);
      this.circuitBreaker.recordSuccess('gemini');

      const duration = tracker.end();
      this.logger.apiResponse('gemini', 200, duration, {
        requestId: request.requestId,
        confidence: response.confidence,
        tokensUsed: response.tokensUsed
      });

      return response;

    } catch (error) {
      this.circuitBreaker.recordFailure('gemini');

      if (error instanceof GeminiApiError) {
        throw error;
      }

      this.logger.error('Fact verification failed', {
        requestId: request.requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      if (error instanceof Error && error.message.includes('fetch')) {
        throw new NetworkError('Failed to connect to Gemini API', { originalError: error.message });
      }

      throw new GeminiApiError(
        'Fact verification failed',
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
      const testPrompt = 'Respond with exactly "OK" if you can process this request.';

      const result = await RetryHandler.withRetry(
        () => this.model.generateContent(testPrompt),
        1 // Only one retry for health check
      );

      const responseTime = tracker.end();
      const response = result.response.text().trim();

      if (response.includes('OK')) {
        this.circuitBreaker.recordSuccess('gemini');
        return { status: 'healthy', responseTime };
      } else {
        throw new Error('Unexpected health check response');
      }

    } catch (error) {
      this.circuitBreaker.recordFailure('gemini');
      const responseTime = tracker.end();

      this.logger.error('Gemini health check failed', {
        error: error instanceof Error ? error.message : String(error),
        responseTime
      });

      return { status: 'unhealthy', responseTime };
    }
  }

  /**
   * Build claim detection prompt with enhanced multilingual support
   */
  private buildClaimDetectionPrompt(text: string, context?: ClaimDetectionRequest['context']): string {
    const contextInfo = context ? `
Source URL: ${context.sourceUrl}
${context.title ? `Title: ${context.title}` : ''}
${context.domain ? `Domain: ${context.domain}` : ''}
` : '';

    // Detect text style and language characteristics
    const textStyle = this.detectTextStyle(text);
    const styleInstructions = this.getStyleSpecificInstructions(textStyle);

    return `You are an expert fact-checking analyst specializing in claim detection across multiple languages and content types. Analyze the following text and identify verifiable factual claims that can be objectively verified against reliable sources.

${contextInfo}

Content Type: ${textStyle}
Text to analyze:
"${text}"

CRITICAL INSTRUCTIONS:
1. Extract ONLY verifiable factual claims - statements that can be objectively checked against reliable sources
2. EXCLUDE: opinions, subjective statements, predictions, obvious facts, emotional expressions
3. INCLUDE: specific facts, statistics, historical events, scientific claims, geographical information
4. For each claim, provide exact text boundaries and surrounding context
5. Consider cultural and linguistic nuances for non-English content

${styleInstructions}

Classification Types:
- "factual": General factual statements about events, people, places
- "statistical": Numbers, percentages, data, measurements
- "historical": Historical events, dates, timelines
- "scientific": Scientific facts, research findings, technical information
- "geographical": Geographic information, locations, territories

Return your response in this exact JSON format (maintain this structure regardless of input language):
{
  "claims": [
    {
      "claimText": "exact claim extracted from text",
      "confidence": 85,
      "claimType": "factual|statistical|historical|scientific|geographical",
      "context": "surrounding context from original text",
      "reasoning": "explanation of why this claim is verifiable"
    }
  ],
  "summary": "Brief analysis summary",
  "totalClaims": 1,
  "language": "detected language code",
  "contentStyle": "${textStyle}"
}`;
  }

  /**
   * Detect the writing style and content type of the text
   */
  private detectTextStyle(text: string): string {
    const lowerText = text.toLowerCase();

    // News/journalism indicators
    if (lowerText.includes('according to') || lowerText.includes('sources say') ||
        lowerText.includes('reported') || lowerText.includes('spokesperson')) {
      return 'news';
    }

    // Academic/research indicators
    if (lowerText.includes('study') || lowerText.includes('research') ||
        lowerText.includes('university') || lowerText.includes('journal')) {
      return 'academic';
    }

    // Social media indicators
    if (lowerText.includes('@') || lowerText.includes('#') || lowerText.length < 280) {
      return 'social_media';
    }

    // Blog/opinion indicators
    if (lowerText.includes('i think') || lowerText.includes('in my opinion') ||
        lowerText.includes('personally')) {
      return 'blog';
    }

    // Technical/documentation indicators
    if (lowerText.includes('implementation') || lowerText.includes('system') ||
        lowerText.includes('specification')) {
      return 'technical';
    }

    return 'general';
  }

  /**
   * Get style-specific instructions for claim detection
   */
  private getStyleSpecificInstructions(style: string): string {
    switch (style) {
      case 'news':
        return `NEWS CONTENT: Focus on quoted statements, attributed facts, and specific events. Pay attention to who/what/when/where elements.`;

      case 'academic':
        return `ACADEMIC CONTENT: Prioritize research findings, statistical data, study results, and methodological claims. Look for citations and empirical statements.`;

      case 'social_media':
        return `SOCIAL MEDIA: Extract factual claims while filtering out personal opinions and emotional reactions. Focus on shared information and stated facts.`;

      case 'blog':
        return `BLOG/OPINION: Distinguish between personal opinions and factual statements. Extract only objectively verifiable claims.`;

      case 'technical':
        return `TECHNICAL CONTENT: Focus on specifications, capabilities, performance metrics, and factual system descriptions.`;

      default:
        return `GENERAL CONTENT: Apply standard fact-checking criteria to identify verifiable statements.`;
    }
  }

  /**
   * Build fact verification prompt
   */
  private buildFactVerificationPrompt(claim: string, context?: string): string {
    const contextInfo = context ? `\nContext: ${context}` : '';

    return `You are a fact-checking expert. Analyze this claim for verifiability and provide guidance for fact-checking.

Claim to analyze: "${claim}"${contextInfo}

Provide:
1. Analysis of the claim's verifiability
2. Confidence score (0-100) for how verifiable this claim is
3. Whether more evidence is needed for verification
4. 3-5 specific search queries that would help verify this claim
5. Reasoning for your assessment

Return your response in this exact JSON format:
{
  "analysis": "Detailed analysis of the claim",
  "confidence": 75,
  "needsMoreEvidence": true,
  "suggestedQueries": [
    "specific search query 1",
    "specific search query 2",
    "specific search query 3"
  ],
  "reasoning": "Explanation of your assessment"
}`;
  }

  /**
   * Parse claim detection response with enhanced validation
   */
  private parseClaimDetectionResponse(result: GenerateContentResult): Omit<ClaimDetectionResponse, 'processingTime'> {
    try {
      const text = result.response.text();
      const jsonMatch = text.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        this.logger.warn('No JSON found in Gemini response', { responseText: text.substring(0, 200) });
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      // Validate required fields
      if (!Array.isArray(parsed.claims)) {
        this.logger.warn('Invalid claims array in response', { claims: parsed.claims });
        parsed.claims = [];
      }

      // Validate and normalize each claim
      const normalizedClaims = (parsed.claims || []).map((claim: any) => {
        return {
          claimText: String(claim.claimText || ''),
          confidence: Math.max(0, Math.min(100, Number(claim.confidence) || 0)),
          claimType: this.validateClaimType(claim.claimType),
          context: String(claim.context || ''),
          reasoning: String(claim.reasoning || '')
        };
      }).filter((claim: any) => claim.claimText.length > 0);

      // Estimate tokens used (approximate)
      const tokensUsed = Math.ceil(text.length / 4);

      // Log detected language and content style for monitoring
      if (parsed.language || parsed.contentStyle) {
        this.logger.info('Multilingual claim detection', {
          language: parsed.language,
          contentStyle: parsed.contentStyle,
          claimsFound: normalizedClaims.length
        });
      }

      return {
        claims: normalizedClaims,
        summary: String(parsed.summary || 'No summary provided'),
        totalClaims: normalizedClaims.length,
        tokensUsed
      };

    } catch (error) {
      this.logger.error('Failed to parse claim detection response', {
        error: error instanceof Error ? error.message : String(error)
      });

      throw new GeminiApiError('Failed to parse claim detection response');
    }
  }

  /**
   * Validate and normalize claim type
   */
  private validateClaimType(claimType: string): string {
    const validTypes = ['factual', 'statistical', 'historical', 'scientific', 'geographical'];
    const normalized = String(claimType || '').toLowerCase();

    if (validTypes.includes(normalized)) {
      return normalized;
    }

    // Map common variations
    if (normalized.includes('stat') || normalized.includes('number') || normalized.includes('data')) {
      return 'statistical';
    }
    if (normalized.includes('hist') || normalized.includes('date') || normalized.includes('event')) {
      return 'historical';
    }
    if (normalized.includes('sci') || normalized.includes('research') || normalized.includes('study')) {
      return 'scientific';
    }
    if (normalized.includes('geo') || normalized.includes('location') || normalized.includes('place')) {
      return 'geographical';
    }

    // Default to factual
    return 'factual';
  }

  /**
   * Parse fact verification response
   */
  private parseFactVerificationResponse(result: GenerateContentResult): FactVerificationResponse {
    try {
      const text = result.response.text();
      const jsonMatch = text.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      // Estimate tokens used (approximate)
      const tokensUsed = Math.ceil(text.length / 4);

      return {
        analysis: parsed.analysis || 'No analysis provided',
        confidence: parsed.confidence || 0,
        needsMoreEvidence: parsed.needsMoreEvidence !== false,
        suggestedQueries: parsed.suggestedQueries || [],
        reasoning: parsed.reasoning || 'No reasoning provided',
        tokensUsed
      };

    } catch (error) {
      this.logger.error('Failed to parse fact verification response', {
        error: error instanceof Error ? error.message : String(error)
      });

      throw new GeminiApiError('Failed to parse fact verification response');
    }
  }
}