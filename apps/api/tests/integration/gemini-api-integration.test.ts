/**
 * Integration tests for Google Gemini API connectivity and response handling
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { GeminiClient } from '../../src/clients/GeminiClient';

// Skip integration tests in CI unless INTEGRATION_TESTS=true
const runIntegrationTests = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!runIntegrationTests)('Gemini API Integration', () => {
  let geminiClient: GeminiClient;

  beforeEach(() => {
    const apiKey = process.env.GEMINI_API_KEY || 'test-key';
    geminiClient = new GeminiClient(apiKey);
  });

  describe('API connectivity', () => {
    it('should successfully connect to Gemini API', async () => {
      const healthResult = await geminiClient.healthCheck();

      expect(healthResult.status).toBe('healthy');
      expect(healthResult.responseTime).toBeGreaterThan(0);
    }, 10000);

    it('should handle basic claim detection request', async () => {
      const request = {
        text: 'The Earth has a diameter of approximately 12,742 kilometers.',
        requestId: 'gemini-test-1'
      };

      const result = await geminiClient.detectClaims(request);

      expect(result.claims).toBeDefined();
      expect(result.summary).toBeDefined();
      expect(result.tokensUsed).toBeGreaterThan(0);
      expect(result.processingTime).toBeGreaterThan(0);
    }, 10000);

    it('should handle context information properly', async () => {
      const request = {
        text: 'Scientists at MIT announced breakthrough in quantum computing.',
        context: {
          sourceUrl: 'https://news.mit.edu/quantum',
          title: 'MIT Quantum Breakthrough',
          domain: 'mit.edu'
        },
        requestId: 'gemini-test-2'
      };

      const result = await geminiClient.detectClaims(request);

      expect(result.claims).toBeDefined();
      expect(result.processingTime).toBeGreaterThan(0);
    }, 10000);
  });

  describe('Response format validation', () => {
    it('should return valid claim structure', async () => {
      const request = {
        text: 'Bitcoin was created in 2009 by an unknown person using the pseudonym Satoshi Nakamoto.',
        requestId: 'gemini-test-3'
      };

      const result = await geminiClient.detectClaims(request);

      // Validate overall response structure
      expect(result).toHaveProperty('claims');
      expect(result).toHaveProperty('summary');
      expect(result).toHaveProperty('totalClaims');
      expect(result).toHaveProperty('tokensUsed');

      // Validate claims array
      expect(Array.isArray(result.claims)).toBe(true);

      if (result.claims.length > 0) {
        const claim = result.claims[0];
        expect(claim).toHaveProperty('claimText');
        expect(claim).toHaveProperty('confidence');
        expect(claim).toHaveProperty('claimType');
        expect(claim).toHaveProperty('context');
        expect(claim).toHaveProperty('reasoning');

        // Validate data types
        expect(typeof claim.claimText).toBe('string');
        expect(typeof claim.confidence).toBe('number');
        expect(typeof claim.claimType).toBe('string');
        expect(typeof claim.context).toBe('string');
        expect(typeof claim.reasoning).toBe('string');

        // Validate confidence range
        expect(claim.confidence).toBeGreaterThanOrEqual(0);
        expect(claim.confidence).toBeLessThanOrEqual(100);

        // Validate claim type
        const validTypes = ['factual', 'statistical', 'historical', 'scientific', 'geographical'];
        expect(validTypes).toContain(claim.claimType);
      }
    }, 10000);

    it('should handle text with no verifiable claims', async () => {
      const request = {
        text: 'This is purely subjective opinion with no facts.',
        requestId: 'gemini-test-4'
      };

      const result = await geminiClient.detectClaims(request);

      expect(result.claims).toBeDefined();
      expect(Array.isArray(result.claims)).toBe(true);
      expect(result.totalClaims).toBe(result.claims.length);
    }, 10000);
  });

  describe('Content style detection', () => {
    it('should handle news content style', async () => {
      const request = {
        text: 'According to sources, the Federal Reserve announced a 0.25% interest rate increase yesterday.',
        requestId: 'gemini-test-5'
      };

      const result = await geminiClient.detectClaims(request);

      expect(result.claims).toBeDefined();
      // News content should likely produce factual or statistical claims
      if (result.claims.length > 0) {
        const hasFactualClaim = result.claims.some(claim =>
          claim.claimType === 'factual' || claim.claimType === 'statistical'
        );
        expect(hasFactualClaim).toBe(true);
      }
    }, 10000);

    it('should handle academic content style', async () => {
      const request = {
        text: 'Research published in the Journal of Climate indicates that global temperatures have risen by 1.1°C since pre-industrial times.',
        requestId: 'gemini-test-6'
      };

      const result = await geminiClient.detectClaims(request);

      expect(result.claims).toBeDefined();
      // Academic content should produce scientific claims
      if (result.claims.length > 0) {
        const hasScientificClaim = result.claims.some(claim =>
          claim.claimType === 'scientific' || claim.claimType === 'statistical'
        );
        expect(hasScientificClaim).toBe(true);
      }
    }, 10000);

    it('should handle technical content style', async () => {
      const request = {
        text: 'The new processor supports DDR5 memory with speeds up to 4800 MHz and includes 16 cores.',
        requestId: 'gemini-test-7'
      };

      const result = await geminiClient.detectClaims(request);

      expect(result.claims).toBeDefined();
      // Technical content should produce factual claims about specifications
      if (result.claims.length > 0) {
        const hasSpecClaim = result.claims.some(claim =>
          claim.claimText.includes('4800') || claim.claimText.includes('16 cores')
        );
        expect(hasSpecClaim).toBe(true);
      }
    }, 10000);
  });

  describe('Multilingual support', () => {
    it('should handle Spanish content', async () => {
      const request = {
        text: 'El río Amazonas tiene una longitud de aproximadamente 6,400 kilómetros.',
        requestId: 'gemini-test-8'
      };

      const result = await geminiClient.detectClaims(request);

      expect(result.claims).toBeDefined();
      // Should detect the geographical claim about Amazon River
      if (result.claims.length > 0) {
        const geoClaim = result.claims.some(claim =>
          claim.claimType === 'geographical' &&
          (claim.claimText.includes('6,400') || claim.claimText.includes('Amazonas'))
        );
        expect(geoClaim).toBe(true);
      }
    }, 10000);

    it('should handle French content', async () => {
      const request = {
        text: 'La Tour Eiffel mesure 330 mètres de hauteur et a été construite en 1889.',
        requestId: 'gemini-test-9'
      };

      const result = await geminiClient.detectClaims(request);

      expect(result.claims).toBeDefined();
      // Should detect historical and geographical claims
      if (result.claims.length > 0) {
        const hasValidClaim = result.claims.some(claim =>
          claim.claimText.includes('330') || claim.claimText.includes('1889')
        );
        expect(hasValidClaim).toBe(true);
      }
    }, 10000);
  });

  describe('Error handling', () => {
    it('should handle malformed requests gracefully', async () => {
      const request = {
        text: '', // Empty text
        requestId: 'gemini-test-error-1'
      };

      await expect(geminiClient.detectClaims(request)).rejects.toThrow();
    });

    it('should handle extremely long text', async () => {
      const longText = 'This is a very long text. '.repeat(200); // About 5400 characters
      const request = {
        text: longText,
        requestId: 'gemini-test-error-2'
      };

      // Should either succeed or fail gracefully
      try {
        const result = await geminiClient.detectClaims(request);
        expect(result).toBeDefined();
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
      }
    }, 15000);
  });

  describe('Performance validation', () => {
    it('should meet response time requirements', async () => {
      const request = {
        text: 'NASA\'s Perseverance rover landed on Mars on February 18, 2021.',
        requestId: 'gemini-test-perf-1'
      };

      const startTime = Date.now();
      const result = await geminiClient.detectClaims(request);
      const duration = Date.now() - startTime;

      // Should complete within 3 seconds per story requirements
      expect(duration).toBeLessThan(3000);
      expect(result.processingTime).toBeLessThan(3000);
    }, 5000);

    it('should handle concurrent requests', async () => {
      const requests = Array.from({ length: 3 }, (_, i) => ({
        text: `Test claim ${i + 1}: The speed of light is approximately 299,792,458 meters per second.`,
        requestId: `gemini-test-concurrent-${i + 1}`
      }));

      const startTime = Date.now();
      const results = await Promise.all(
        requests.map(request => geminiClient.detectClaims(request))
      );
      const duration = Date.now() - startTime;

      expect(results).toHaveLength(3);
      results.forEach(result => {
        expect(result.claims).toBeDefined();
      });

      // Concurrent requests should complete within reasonable time
      expect(duration).toBeLessThan(10000);
    }, 12000);
  });
});