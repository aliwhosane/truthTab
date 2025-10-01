/**
 * Integration tests for claim detection flow
 * Tests the full end-to-end flow from ClaimProcessor through GeminiClient
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ClaimProcessor } from '../../src/services/ClaimProcessor';
import { ClaimType } from '../../../../packages/shared/types';

// Skip integration tests in CI unless INTEGRATION_TESTS=true
const runIntegrationTests = process.env.INTEGRATION_TESTS === 'true';
const skipReason = 'Integration tests skipped (set INTEGRATION_TESTS=true to enable)';

describe.skipIf(!runIntegrationTests)('Claim Detection Integration', () => {
  let claimProcessor: ClaimProcessor;

  beforeEach(() => {
    // Use test API key or mock
    const apiKey = process.env.GEMINI_API_KEY || 'test-key';
    claimProcessor = new ClaimProcessor(apiKey);
  });

  describe('End-to-end claim detection', () => {
    it('should detect factual claims in news content', async () => {
      const request = {
        text: 'NASA announced that the James Webb Space Telescope captured images of exoplanet K2-18b, which is located 124 light-years away from Earth.',
        context: {
          sourceUrl: 'https://example.com/news',
          title: 'NASA Space Discovery',
          domain: 'example.com'
        },
        requestId: 'integration-test-1'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.hasVerifiableClaims).toBe(true);
      expect(result.claims.length).toBeGreaterThan(0);
      expect(result.processingTime).toBeGreaterThan(0);

      // Check that at least one claim was detected
      const firstClaim = result.claims[0];
      expect(firstClaim.claimText).toBeTruthy();
      expect(firstClaim.confidence).toBeGreaterThan(0.3);
      expect(Object.values(ClaimType)).toContain(firstClaim.claimType);
      expect(firstClaim.extractionReason).toBeTruthy();
    }, 10000); // 10 second timeout for API call

    it('should handle multilingual content', async () => {
      const request = {
        text: 'La Torre Eiffel fue construida en 1889 y mide 330 metros de altura.',
        requestId: 'integration-test-2'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.hasVerifiableClaims).toBe(true);
      expect(result.claims.length).toBeGreaterThan(0);

      // Should detect the factual claims about Eiffel Tower
      const heightClaim = result.claims.find(claim =>
        claim.claimText.includes('330') || claim.claimText.includes('metros')
      );
      const dateClaim = result.claims.find(claim =>
        claim.claimText.includes('1889')
      );

      expect(heightClaim || dateClaim).toBeTruthy();
    }, 10000);

    it('should detect statistical claims', async () => {
      const request = {
        text: 'According to recent studies, global CO2 levels reached 421 parts per million in 2023, representing a 2.4% increase from the previous year.',
        requestId: 'integration-test-3'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.hasVerifiableClaims).toBe(true);

      // Should detect statistical claims
      const statisticalClaim = result.claims.find(claim =>
        claim.claimType === ClaimType.STATISTICAL
      );

      expect(statisticalClaim).toBeTruthy();
      if (statisticalClaim) {
        expect(statisticalClaim.claimText).toMatch(/421|2\.4%/);
      }
    }, 10000);

    it('should return no claims for opinion text', async () => {
      const request = {
        text: 'I think pizza is delicious and everyone should enjoy it more often. This is just my personal opinion.',
        requestId: 'integration-test-4'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.hasVerifiableClaims).toBe(false);
      expect(result.claims.length).toBe(0);
    }, 10000);

    it('should handle mixed factual and opinion content', async () => {
      const request = {
        text: 'I believe that Apple Inc. was founded in 1976 by Steve Jobs and Steve Wozniak, which makes it an amazing company in my opinion.',
        requestId: 'integration-test-5'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.hasVerifiableClaims).toBe(true);

      // Should extract the factual claim about Apple's founding
      const factualClaim = result.claims.find(claim =>
        claim.claimText.includes('1976') ||
        claim.claimText.includes('Steve Jobs') ||
        claim.claimText.includes('Apple')
      );

      expect(factualClaim).toBeTruthy();

      // Should not include opinion parts
      const opinionClaim = result.claims.find(claim =>
        claim.claimText.includes('amazing') ||
        claim.claimText.includes('I believe')
      );

      expect(opinionClaim).toBeFalsy();
    }, 10000);

    it('should handle different content styles', async () => {
      const academicText = 'A recent study published in Nature showed that 73% of marine species exhibit temperature-dependent behavioral changes.';

      const request = {
        text: academicText,
        requestId: 'integration-test-6'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.hasVerifiableClaims).toBe(true);

      // Should detect the statistical and scientific claims
      const scientificClaim = result.claims.find(claim =>
        claim.claimType === ClaimType.SCIENTIFIC ||
        claim.claimType === ClaimType.STATISTICAL
      );

      expect(scientificClaim).toBeTruthy();
    }, 10000);
  });

  describe('Error handling integration', () => {
    it('should handle text that is too short', async () => {
      const request = {
        text: 'Short',
        requestId: 'integration-test-error-1'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.hasVerifiableClaims).toBe(false);
      expect(result.error?.type).toBe('invalid_content');
    });

    it('should handle text that is too long', async () => {
      const longText = 'A'.repeat(1001);
      const request = {
        text: longText,
        requestId: 'integration-test-error-2'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.hasVerifiableClaims).toBe(false);
      expect(result.error?.type).toBe('invalid_content');
    });

    it('should handle low quality text', async () => {
      const request = {
        text: '!@#$%^&*()_+',
        requestId: 'integration-test-error-3'
      };

      const result = await claimProcessor.detectClaims(request);

      expect(result.hasVerifiableClaims).toBe(false);
      expect(result.error?.type).toBe('invalid_content');
    });
  });

  describe('Performance integration', () => {
    it('should complete claim detection within time limits', async () => {
      const request = {
        text: 'The International Space Station orbits Earth at an average altitude of 408 kilometers and completes an orbit approximately every 93 minutes.',
        requestId: 'integration-test-perf-1'
      };

      const startTime = Date.now();
      const result = await claimProcessor.detectClaims(request);
      const duration = Date.now() - startTime;

      // Should complete within 5 seconds for integration test
      expect(duration).toBeLessThan(5000);
      expect(result.processingTime).toBeLessThan(5000);
      expect(result.hasVerifiableClaims).toBe(true);
    }, 6000);
  });

  describe('Health check integration', () => {
    it('should verify API connectivity', async () => {
      const result = await claimProcessor.healthCheck();

      expect(result.status).toBe('healthy');
      expect(result.details).toContain('ClaimProcessor operational');
    }, 5000);
  });
});