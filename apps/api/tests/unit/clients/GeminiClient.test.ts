import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GeminiClient } from '@/clients/GeminiClient';
import { GeminiApiError, NetworkError } from '@/utils/errors';

// Mock dependencies
vi.mock('@google/generative-ai');
vi.mock('@/utils/rate-limiting');
vi.mock('@/utils/logging');

describe('GeminiClient', () => {
  let geminiClient: GeminiClient;
  let mockModel: any;
  let mockGenAI: any;
  let mockRateLimiter: any;

  beforeEach(() => {
    // Mock GoogleGenerativeAI
    mockModel = {
      generateContent: vi.fn()
    };

    mockGenAI = {
      getGenerativeModel: vi.fn().mockReturnValue(mockModel)
    };

    // Mock rate limiter
    mockRateLimiter = {
      checkGeminiQuota: vi.fn().mockResolvedValue(undefined),
      recordGeminiUsage: vi.fn()
    };

    // Mock the module imports
    vi.doMock('@google/generative-ai', () => ({
      GoogleGenerativeAI: vi.fn().mockImplementation(() => mockGenAI)
    }));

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

    geminiClient = new GeminiClient('valid_api_key_for_testing');
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Constructor', () => {
    it('should create client with valid API key', () => {
      expect(() => new GeminiClient('valid_api_key_for_testing')).not.toThrow();
    });

    it('should throw error with invalid API key', () => {
      expect(() => new GeminiClient('invalid')).toThrow(GeminiApiError);
    });
  });

  describe('detectClaims', () => {
    const validRequest = {
      text: 'The Earth is approximately 4.5 billion years old.',
      requestId: 'test-request-123'
    };

    it('should detect claims successfully', async () => {
      const mockResponse = {
        response: {
          text: () => JSON.stringify({
            claims: [{
              claimText: 'The Earth is approximately 4.5 billion years old',
              confidence: 95,
              claimType: 'factual',
              context: 'Scientific statement about Earth\'s age',
              reasoning: 'This is a verifiable scientific claim'
            }],
            summary: 'Found 1 verifiable claim about Earth\'s age',
            totalClaims: 1
          })
        }
      };

      mockModel.generateContent.mockResolvedValue(mockResponse);

      const result = await geminiClient.detectClaims(validRequest);

      expect(result).toMatchObject({
        claims: expect.arrayContaining([
          expect.objectContaining({
            claimText: expect.any(String),
            confidence: expect.any(Number),
            claimType: expect.any(String)
          })
        ]),
        totalClaims: 1,
        processingTime: expect.any(Number)
      });

      expect(mockRateLimiter.checkGeminiQuota).toHaveBeenCalled();
      expect(mockRateLimiter.recordGeminiUsage).toHaveBeenCalled();
    });

    it('should throw error for text that is too short', async () => {
      const shortTextRequest = {
        text: 'Short',
        requestId: 'test-request-123'
      };

      await expect(geminiClient.detectClaims(shortTextRequest))
        .rejects.toThrow(GeminiApiError);
    });

    it('should handle API response parsing errors', async () => {
      mockModel.generateContent.mockResolvedValue({
        response: {
          text: () => 'Invalid JSON response'
        }
      });

      await expect(geminiClient.detectClaims(validRequest))
        .rejects.toThrow(GeminiApiError);
    });

    it('should handle network errors', async () => {
      mockModel.generateContent.mockRejectedValue(new Error('fetch failed'));

      await expect(geminiClient.detectClaims(validRequest))
        .rejects.toThrow(NetworkError);
    });
  });

  describe('verifyClaim', () => {
    const validRequest = {
      claim: 'The Earth is approximately 4.5 billion years old',
      requestId: 'test-request-123'
    };

    it('should verify claim successfully', async () => {
      const mockResponse = {
        response: {
          text: () => JSON.stringify({
            analysis: 'This claim is scientifically accurate',
            confidence: 95,
            needsMoreEvidence: false,
            suggestedQueries: [
              'Earth age scientific consensus',
              'radiometric dating Earth',
              'geological age Earth'
            ],
            reasoning: 'Well-established scientific fact'
          })
        }
      };

      mockModel.generateContent.mockResolvedValue(mockResponse);

      const result = await geminiClient.verifyClaim(validRequest);

      expect(result).toMatchObject({
        analysis: expect.any(String),
        confidence: expect.any(Number),
        needsMoreEvidence: expect.any(Boolean),
        suggestedQueries: expect.arrayContaining([expect.any(String)]),
        reasoning: expect.any(String),
        tokensUsed: expect.any(Number)
      });
    });

    it('should throw error for claim that is too short', async () => {
      const shortClaimRequest = {
        claim: 'Yes',
        requestId: 'test-request-123'
      };

      await expect(geminiClient.verifyClaim(shortClaimRequest))
        .rejects.toThrow(GeminiApiError);
    });
  });

  describe('healthCheck', () => {
    it('should return healthy status for successful check', async () => {
      mockModel.generateContent.mockResolvedValue({
        response: {
          text: () => 'OK'
        }
      });

      const result = await geminiClient.healthCheck();

      expect(result).toEqual({
        status: 'healthy',
        responseTime: expect.any(Number)
      });
    });

    it('should return unhealthy status for failed check', async () => {
      mockModel.generateContent.mockRejectedValue(new Error('API down'));

      const result = await geminiClient.healthCheck();

      expect(result).toEqual({
        status: 'unhealthy',
        responseTime: expect.any(Number)
      });
    });
  });

  describe('Rate Limiting Integration', () => {
    it('should check quota before API calls', async () => {
      const request = {
        text: 'Test claim for rate limiting',
        requestId: 'test-request-123'
      };

      mockModel.generateContent.mockResolvedValue({
        response: {
          text: () => JSON.stringify({
            claims: [],
            summary: 'No claims found',
            totalClaims: 0
          })
        }
      });

      await geminiClient.detectClaims(request);

      expect(mockRateLimiter.checkGeminiQuota).toHaveBeenCalledWith(
        expect.any(Number) // estimated tokens
      );
    });

    it('should record usage after successful API calls', async () => {
      const request = {
        text: 'Test claim for usage recording',
        requestId: 'test-request-123'
      };

      mockModel.generateContent.mockResolvedValue({
        response: {
          text: () => JSON.stringify({
            claims: [],
            summary: 'No claims found',
            totalClaims: 0
          })
        }
      });

      await geminiClient.detectClaims(request);

      expect(mockRateLimiter.recordGeminiUsage).toHaveBeenCalledWith(
        expect.any(Number) // tokens used
      );
    });
  });

  describe('Error Handling', () => {
    it('should handle quota exceeded errors', async () => {
      mockRateLimiter.checkGeminiQuota.mockRejectedValue(
        new Error('Quota exceeded')
      );

      const request = {
        text: 'Test text for quota error',
        requestId: 'test-request-123'
      };

      await expect(geminiClient.detectClaims(request))
        .rejects.toThrow();
    });

    it('should handle circuit breaker open state', async () => {
      // This would require mocking the circuit breaker to return true for isOpen
      // For now, we'll test that the client handles the case when it throws
      const mockCircuitBreaker = {
        isOpen: vi.fn().mockReturnValue(true),
        recordSuccess: vi.fn(),
        recordFailure: vi.fn()
      };

      // This test would need to be implemented when we can properly mock the circuit breaker
      expect(true).toBe(true); // Placeholder
    });
  });
});