/**
 * Unit tests for ClaimProcessor service
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClaimProcessor } from '../../../src/services/ClaimProcessor';
import { ClaimType } from '../../../../../packages/shared/types';
import { ValidationError } from '../../../src/utils/errors';

// Mock GeminiClient
const mockDetectClaims = vi.fn();
const mockHealthCheck = vi.fn();

vi.mock('../../../src/clients/GeminiClient', () => ({
  GeminiClient: vi.fn().mockImplementation(() => ({
    detectClaims: mockDetectClaims,
    healthCheck: mockHealthCheck
  }))
}));

vi.mock('../../../src/utils/logging', () => ({
  Logger: vi.fn().mockImplementation(() => ({
    info: vi.fn(),
    error: vi.fn(),
    debug: vi.fn()
  }))
}));

describe('ClaimProcessor', () => {
  let claimProcessor: ClaimProcessor;

  beforeEach(() => {
    vi.clearAllMocks();
    claimProcessor = new ClaimProcessor('test-api-key');
  });

  describe('detectClaims', () => {
    it('should successfully detect claims from valid text', async () => {
      const mockGeminiResponse = {
        claims: [
          {
            claimText: 'The Earth is round',
            confidence: 95,
            claimType: 'factual',
            context: 'Scientific fact about Earth shape',
            reasoning: 'Well-established scientific fact'
          }
        ],
        summary: 'Found 1 verifiable claim',
        totalClaims: 1,
        processingTime: 100,
        tokensUsed: 50
      };

      mockDetectClaims.mockResolvedValue(mockGeminiResponse);

      const request = {
        text: 'The Earth is round and water is wet.',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims).toHaveLength(1);
      expect(result.claims[0].claimText).toBe('The Earth is round');
      expect(result.claims[0].confidence).toBe(0.95); // Converted from 95 to 0.95
      expect(result.claims[0].claimType).toBe(ClaimType.FACTUAL);
      expect(result.hasVerifiableClaims).toBe(true);
      expect(result.processingTime).toBeGreaterThanOrEqual(0);
    });

    it('should return no claims when no verifiable claims found', async () => {
      const mockGeminiResponse = {
        claims: [],
        summary: 'No verifiable claims found',
        totalClaims: 0,
        processingTime: 50,
        tokensUsed: 30
      };

      mockDetectClaims.mockResolvedValue(mockGeminiResponse);

      const request = {
        text: 'I think pizza is delicious and everyone should agree.',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims).toHaveLength(0);
      expect(result.hasVerifiableClaims).toBe(false);
      expect(result.error).toBeUndefined();
    });

    it('should filter out low confidence claims', async () => {
      const mockGeminiResponse = {
        claims: [
          {
            claimText: 'High confidence claim',
            confidence: 85,
            claimType: 'factual',
            context: 'Context',
            reasoning: 'Good reasoning'
          },
          {
            claimText: 'Low confidence claim',
            confidence: 20,
            claimType: 'factual',
            context: 'Context',
            reasoning: 'Poor reasoning'
          }
        ],
        summary: 'Found 2 claims',
        totalClaims: 2,
        processingTime: 100,
        tokensUsed: 60
      };

      mockDetectClaims.mockResolvedValue(mockGeminiResponse);

      const request = {
        text: 'Some text with mixed quality claims.',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims).toHaveLength(1);
      expect(result.claims[0].claimText).toBe('High confidence claim');
      expect(result.claims[0].confidence).toBe(0.85);
    });

    it('should handle text that is too short', async () => {
      const request = {
        text: 'Short',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims).toHaveLength(0);
      expect(result.hasVerifiableClaims).toBe(false);
      expect(result.error?.type).toBe('invalid_content');
      expect(result.error?.userMessage).toBe('Please select text that contains factual claims.');
    });

    it('should handle text that is too long', async () => {
      const longText = 'A'.repeat(1001);
      const request = {
        text: longText,
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims).toHaveLength(0);
      expect(result.hasVerifiableClaims).toBe(false);
      expect(result.error?.type).toBe('invalid_content');
    });

    it('should handle empty or invalid text', async () => {
      const testCases = ['', '   ', null, undefined];

      for (const text of testCases) {
        const request = {
          text: text as any,
          requestId: 'test-123'
        };

        const result = await claimProcessor.detectClaims(request);

        expect(result.claims).toHaveLength(0);
        expect(result.hasVerifiableClaims).toBe(false);
        expect(result.error?.type).toBe('invalid_content');
      }
    });

    it('should handle API quota exceeded error', async () => {
      const quotaError = new Error('quota exceeded');
      mockDetectClaims.mockRejectedValue(quotaError);

      const request = {
        text: 'Valid text for testing quota limits.',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims).toHaveLength(0);
      expect(result.hasVerifiableClaims).toBe(false);
      expect(result.error?.type).toBe('quota_exceeded');
      expect(result.error?.retryable).toBe(true);
      expect(result.error?.userMessage).toBe('Service temporarily busy. Please try again in a moment.');
    });

    it('should handle service unavailable error', async () => {
      const serviceError = new Error('service unavailable');
      mockDetectClaims.mockRejectedValue(serviceError);

      const request = {
        text: 'Valid text for testing service errors.',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims).toHaveLength(0);
      expect(result.hasVerifiableClaims).toBe(false);
      expect(result.error?.type).toBe('service_unavailable');
      expect(result.error?.retryable).toBe(true);
      expect(result.error?.userMessage).toBe('Fact-checking service is temporarily unavailable.');
    });

    it('should preprocess text correctly', async () => {
      const mockGeminiResponse = {
        claims: [],
        summary: 'No claims',
        totalClaims: 0,
        processingTime: 50,
        tokensUsed: 20
      };

      mockDetectClaims.mockResolvedValue(mockGeminiResponse);

      const request = {
        text: '  Multiple   spaces   and  "smart quotes"  \n\n\n  ',
        requestId: 'test-123'
      };

      await claimProcessor.detectClaims(request);

      const processedText = mockDetectClaims.mock.calls[0][0].text;
      expect(processedText).toBe('Multiple spaces and "smart quotes"');
    });

    it('should map claim types correctly', async () => {
      const mockGeminiResponse = {
        claims: [
          {
            claimText: 'Statistical claim',
            confidence: 80,
            claimType: 'statistical',
            context: 'Context',
            reasoning: 'Statistical data'
          }
        ],
        summary: 'Found statistical claim',
        totalClaims: 1,
        processingTime: 100,
        tokensUsed: 40
      };

      mockDetectClaims.mockResolvedValue(mockGeminiResponse);

      const request = {
        text: 'The unemployment rate is 5.2% according to recent statistics.',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims[0].claimType).toBe(ClaimType.STATISTICAL);
    });

    it('should extract context when not provided by Gemini', async () => {
      const originalText = 'This is a long piece of text. The Earth is round according to science. This continues with more information.';

      const mockGeminiResponse = {
        claims: [
          {
            claimText: 'The Earth is round',
            confidence: 90,
            claimType: 'factual',
            context: '', // Empty context from Gemini
            reasoning: 'Scientific fact'
          }
        ],
        summary: 'Found 1 claim',
        totalClaims: 1,
        processingTime: 100,
        tokensUsed: 50
      };

      mockDetectClaims.mockResolvedValue(mockGeminiResponse);

      const request = {
        text: originalText,
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims[0].originalText).toContain('The Earth is round');
      expect(result.claims[0].originalText).toContain('according to science');
    });
  });

  describe('healthCheck', () => {
    it('should return healthy status when Gemini is healthy', async () => {
      mockHealthCheck.mockResolvedValue({
        status: 'healthy',
        responseTime: 150
      });

      const result = await claimProcessor.healthCheck();

      expect(result.status).toBe('healthy');
      expect(result.details).toContain('ClaimProcessor operational');
      expect(result.details).toContain('150ms');
    });

    it('should return unhealthy status when Gemini is unhealthy', async () => {
      mockHealthCheck.mockResolvedValue({
        status: 'unhealthy',
        responseTime: 5000
      });

      const result = await claimProcessor.healthCheck();

      expect(result.status).toBe('unhealthy');
      expect(result.details).toBe('Gemini API is unhealthy');
    });

    it('should handle health check errors gracefully', async () => {
      mockHealthCheck.mockRejectedValue(new Error('Network error'));

      const result = await claimProcessor.healthCheck();

      expect(result.status).toBe('unhealthy');
      expect(result.details).toContain('Health check failed');
      expect(result.details).toContain('Network error');
    });
  });

  describe('claim validation and filtering', () => {
    it('should filter out very short claims', async () => {
      const mockGeminiResponse = {
        claims: [
          {
            claimText: 'No', // Very short claim
            confidence: 85,
            claimType: 'factual',
            context: 'Context',
            reasoning: 'Reasoning'
          },
          {
            claimText: 'This is a proper length claim',
            confidence: 80,
            claimType: 'factual',
            context: 'Context',
            reasoning: 'Reasoning'
          }
        ],
        summary: 'Found 2 claims',
        totalClaims: 2,
        processingTime: 100,
        tokensUsed: 50
      };

      mockDetectClaims.mockResolvedValue(mockGeminiResponse);

      const request = {
        text: 'Some text with mixed claim lengths and this is a longer example to ensure proper filtering works correctly.',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims).toHaveLength(1);
      expect(result.claims[0].claimText).toBe('This is a proper length claim');
    });

    it('should sort claims by confidence descending', async () => {
      const mockGeminiResponse = {
        claims: [
          {
            claimText: 'Lower confidence claim',
            confidence: 60,
            claimType: 'factual',
            context: 'Context',
            reasoning: 'Reasoning'
          },
          {
            claimText: 'Higher confidence claim',
            confidence: 90,
            claimType: 'factual',
            context: 'Context',
            reasoning: 'Reasoning'
          }
        ],
        summary: 'Found 2 claims',
        totalClaims: 2,
        processingTime: 100,
        tokensUsed: 50
      };

      mockDetectClaims.mockResolvedValue(mockGeminiResponse);

      const request = {
        text: 'Text with multiple claims of different confidence.',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims).toHaveLength(2);
      expect(result.claims[0].claimText).toBe('Higher confidence claim');
      expect(result.claims[0].confidence).toBe(0.9);
      expect(result.claims[1].claimText).toBe('Lower confidence claim');
      expect(result.claims[1].confidence).toBe(0.6);
    });

    it('should cap confidence values at 1.0', async () => {
      const mockGeminiResponse = {
        claims: [
          {
            claimText: 'Over-confident claim',
            confidence: 150, // Over 100
            claimType: 'factual',
            context: 'Context',
            reasoning: 'Reasoning'
          }
        ],
        summary: 'Found 1 claim',
        totalClaims: 1,
        processingTime: 100,
        tokensUsed: 50
      };

      mockDetectClaims.mockResolvedValue(mockGeminiResponse);

      const request = {
        text: 'Text with over-confident claim detection.',
        requestId: 'test-123'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.claims[0].confidence).toBe(1.0);
    });
  });
});