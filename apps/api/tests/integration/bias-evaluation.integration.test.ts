/**
 * Integration tests for source bias evaluation (Story 2.5)
 * Tests bias integration and evaluation across mainstream and alternative media sources
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { BiasEvaluationService, BiasEvaluationRequest } from '../../src/services/BiasEvaluationService';
import { IntegratedFactCheckService } from '../../src/services/IntegratedFactCheckService';
import { ConsensusVerificationService } from '../../src/services/ConsensusVerificationService';
import { BiasLabel } from '../../../../packages/shared/types';

// Mock API keys for testing
const MOCK_GEMINI_API_KEY = 'AIzaSyBOTI96dL_Abc123Def456_Mock-Gemini-Key-For-Testing-Only';
const MOCK_SEARCH_API_KEY = 'AIzaSyBOTI96dL_Xyz789Uvw123_Mock-Search-Key-For-Testing-Only';
const MOCK_SEARCH_ENGINE_ID = 'abcdef1234567890abcdef1234567890';

describe('Bias Evaluation Integration Tests (Story 2.5)', () => {
  let biasService: BiasEvaluationService;
  let integratedService: IntegratedFactCheckService;

  beforeAll(() => {
    biasService = new BiasEvaluationService();
    integratedService = new IntegratedFactCheckService(
      MOCK_GEMINI_API_KEY,
      MOCK_SEARCH_API_KEY,
      MOCK_SEARCH_ENGINE_ID
    );
  });

  describe('Descriptive Bias Labels (AC 2)', () => {
    test('should provide Left-Leaning, Center, Right-Leaning, Mixed labels', async () => {
      const testSources = [
        'cnn.com',      // Expected: left-leaning
        'reuters.com',  // Expected: center
        'foxnews.com',  // Expected: right-leaning
        'wsj.com'       // Expected: right-leaning but high credibility
      ];

      const requests: BiasEvaluationRequest[] = testSources.map(domain => ({
        domain,
        requestId: 'test-bias-labels'
      }));

      const evaluations = await biasService.evaluateSourcesBatch(requests);

      expect(evaluations).toHaveLength(4);

      // Verify CNN is labeled as left-leaning
      const cnnEval = evaluations.find(e => e.domain === 'cnn.com');
      expect(cnnEval?.biasLabel).toBe('left-leaning');
      expect(cnnEval?.biasScore).toBeLessThan(0);

      // Verify Reuters is labeled as center
      const reutersEval = evaluations.find(e => e.domain === 'reuters.com');
      expect(reutersEval?.biasLabel).toBe('center');
      expect(reutersEval?.biasScore).toBe(0);

      // Verify Fox News is labeled as right-leaning
      const foxEval = evaluations.find(e => e.domain === 'foxnews.com');
      expect(foxEval?.biasLabel).toBe('right-leaning');
      expect(foxEval?.biasScore).toBeGreaterThan(0);

      // All should have valid bias labels
      evaluations.forEach(evaluation => {
        expect(['left-leaning', 'center', 'right-leaning', 'mixed', 'unknown']).toContain(evaluation.biasLabel);
      });
    });
  });

  describe('Unknown Bias Handling (AC 4)', () => {
    test('should handle sources not found in databases with Unknown Bias indicator', async () => {
      const unknownSources = [
        'completely-unknown-site.com',
        'fake-news-blog.net',
        'random-domain-12345.org'
      ];

      const requests: BiasEvaluationRequest[] = unknownSources.map(domain => ({
        domain,
        requestId: 'test-unknown-bias'
      }));

      const evaluations = await biasService.evaluateSourcesBatch(requests);

      expect(evaluations).toHaveLength(3);

      evaluations.forEach(evaluation => {
        // Unknown sources should have unknown bias or be assessed heuristically
        expect(['unknown', 'center']).toContain(evaluation.biasLabel);
        expect(evaluation.confidence).toBeLessThanOrEqual(0.5); // Lower confidence for unknown sources
        expect(evaluation.reasoning).toContain('Heuristic evaluation');
      });
    });
  });

  describe('Credibility Factors Beyond Bias (AC 5)', () => {
    test('should evaluate domain authority, publication date, and source type', async () => {
      const testDate = new Date('2024-01-15');
      const oldDate = new Date('2020-01-15');

      const requests: BiasEvaluationRequest[] = [
        {
          domain: 'reuters.com',
          publishedDate: testDate,
          title: 'Recent Breaking News',
          requestId: 'test-credibility-recent'
        },
        {
          domain: 'reuters.com',
          publishedDate: oldDate,
          title: 'Old Article',
          requestId: 'test-credibility-old'
        },
        {
          domain: 'nih.gov',
          publishedDate: testDate,
          title: 'Government Health Report',
          requestId: 'test-credibility-gov'
        }
      ];

      const evaluations = await biasService.evaluateSourcesBatch(requests);

      expect(evaluations).toHaveLength(3);

      const recentEval = evaluations[0];
      const oldEval = evaluations[1];
      const govEval = evaluations[2];

      // Domain authority should be assessed
      expect(recentEval.factors.domainAuthority).toBeGreaterThan(0.8); // Reuters has high authority
      expect(govEval.factors.domainAuthority).toBeGreaterThan(0.9); // Government sites have very high authority

      // Publication recency should be calculated
      expect(recentEval.factors.publicationRecency).toBeLessThan(oldEval.factors.publicationRecency);

      // Source type should be identified
      expect(recentEval.factors.sourceType).toBe('mainstream');
      expect(govEval.factors.sourceType).toBe('government');

      // News organization detection
      expect(recentEval.factors.isNewsOrganization).toBe(true);
      expect(govEval.factors.isNewsOrganization).toBe(false);
    });
  });

  describe('Mainstream and Alternative Media Support (AC 6)', () => {
    test('should work for both mainstream and alternative media sources', async () => {
      const mainstreamerSources = [
        'nytimes.com',
        'washingtonpost.com',
        'bbc.com',
        'bloomberg.com'
      ];

      const alternativeSources = [
        'breitbart.com',
        'motherjones.com',
        'reason.com',
        'dailywire.com'
      ];

      const allSources = [...mainstreamerSources, ...alternativeSources];
      const requests: BiasEvaluationRequest[] = allSources.map(domain => ({
        domain,
        requestId: 'test-mainstream-alternative'
      }));

      const evaluations = await biasService.evaluateSourcesBatch(requests);

      expect(evaluations).toHaveLength(8);

      // Mainstream sources should generally have higher credibility
      const mainstreamEvals = evaluations.slice(0, 4);
      const alternativeEvals = evaluations.slice(4);

      mainstreamEvals.forEach(evaluation => {
        expect(evaluation.factors.sourceType).toBe('mainstream');
        expect(['high', 'medium']).toContain(evaluation.credibilityLevel);
      });

      // Alternative sources should be properly classified
      alternativeEvals.forEach(evaluation => {
        expect(['mainstream', 'alternative']).toContain(evaluation.factors.sourceType);
        // Should have bias assessment regardless of credibility
        expect(['left-leaning', 'center', 'right-leaning', 'mixed', 'unknown']).toContain(evaluation.biasLabel);
      });
    });
  });

  describe('Bias Information Display Format (AC 3)', () => {
    test('should display bias information in clear, non-judgmental format', async () => {
      const testSources = ['cnn.com', 'foxnews.com', 'reuters.com'];
      const requests: BiasEvaluationRequest[] = testSources.map(domain => ({
        domain,
        requestId: 'test-display-format'
      }));

      const evaluations = await biasService.evaluateSourcesBatch(requests);

      evaluations.forEach(evaluation => {
        // Bias labels should be descriptive and non-judgmental
        expect(['left-leaning', 'center', 'right-leaning', 'mixed', 'unknown']).toContain(evaluation.biasLabel);

        // Reasoning should be clear and informative
        expect(evaluation.reasoning).toBeTruthy();
        expect(evaluation.reasoning.length).toBeGreaterThan(10);

        // Should not contain judgmental language
        const judgmentalWords = ['bad', 'good', 'terrible', 'excellent', 'propaganda', 'fake'];
        const hasJudgmentalLanguage = judgmentalWords.some(word =>
          evaluation.reasoning.toLowerCase().includes(word)
        );
        expect(hasJudgmentalLanguage).toBe(false);

        // Confidence should be provided
        expect(evaluation.confidence).toBeGreaterThanOrEqual(0);
        expect(evaluation.confidence).toBeLessThanOrEqual(1);
      });
    });
  });

  describe('Service Statistics and Health', () => {
    test('should provide bias statistics', () => {
      const stats = biasService.getBiasStatistics();

      expect(stats.totalSources).toBeGreaterThan(0);
      expect(stats.byBias).toHaveProperty('left-leaning');
      expect(stats.byBias).toHaveProperty('center');
      expect(stats.byBias).toHaveProperty('right-leaning');
      expect(stats.byCredibility).toHaveProperty('high');
      expect(stats.byCredibility).toHaveProperty('medium');
      expect(stats.byCredibility).toHaveProperty('low');

      // Should have sources in each category
      const totalBiasCount = Object.values(stats.byBias).reduce((a, b) => a + b, 0);
      expect(totalBiasCount).toBe(stats.totalSources);
    });

    test('should report healthy status', async () => {
      const health = await biasService.healthCheck();

      expect(health.status).toBe('healthy');
      expect(health.details).toContain('BiasEvaluationService operational');
    });
  });

  describe('Batch Evaluation Performance', () => {
    test('should efficiently handle batch evaluations', async () => {
      const largeBatch = [
        'cnn.com', 'foxnews.com', 'reuters.com', 'bbc.com', 'nytimes.com',
        'washingtonpost.com', 'wsj.com', 'bloomberg.com', 'npr.org', 'pbs.org'
      ];

      const requests: BiasEvaluationRequest[] = largeBatch.map(domain => ({
        domain,
        requestId: 'test-batch-performance'
      }));

      const startTime = Date.now();
      const evaluations = await biasService.evaluateSourcesBatch(requests);
      const endTime = Date.now();

      expect(evaluations).toHaveLength(largeBatch.length);
      expect(endTime - startTime).toBeLessThan(1000); // Should complete within 1 second

      // All evaluations should be valid
      evaluations.forEach(evaluation => {
        expect(evaluation.domain).toBeTruthy();
        expect(evaluation.biasLabel).toBeTruthy();
        expect(evaluation.credibilityLevel).toBeTruthy();
        expect(evaluation.confidence).toBeGreaterThanOrEqual(0);
      });
    });
  });

  describe('Error Handling and Fallbacks', () => {
    test('should handle invalid domains gracefully', async () => {
      const invalidRequests: BiasEvaluationRequest[] = [
        { domain: '' },
        { domain: 'not-a-valid-domain' },
        { domain: 'http://malformed..domain..com' }
      ];

      const evaluations = await biasService.evaluateSourcesBatch(invalidRequests);

      expect(evaluations).toHaveLength(3);

      evaluations.forEach(evaluation => {
        // Should return unknown evaluation as fallback
        expect(evaluation.biasLabel).toBe('unknown');
        expect(evaluation.credibilityLevel).toBe('unknown');
        expect(evaluation.confidence).toBeLessThanOrEqual(0.5);
      });
    });
  });

  describe('Bias Score Consistency', () => {
    test('should provide consistent bias scores aligned with labels', async () => {
      const testSources = [
        'cnn.com',      // Left-leaning: score should be < 0
        'reuters.com',  // Center: score should be 0
        'foxnews.com'   // Right-leaning: score should be > 0
      ];

      const requests: BiasEvaluationRequest[] = testSources.map(domain => ({
        domain,
        requestId: 'test-bias-consistency'
      }));

      const evaluations = await biasService.evaluateSourcesBatch(requests);

      evaluations.forEach(evaluation => {
        const { biasLabel, biasScore } = evaluation;

        if (biasLabel === 'left-leaning') {
          expect(biasScore).toBeLessThan(0);
        } else if (biasLabel === 'center') {
          expect(biasScore).toBe(0);
        } else if (biasLabel === 'right-leaning') {
          expect(biasScore).toBeGreaterThan(0);
        } else if (biasLabel === 'mixed') {
          expect(biasScore).toBeGreaterThanOrEqual(-1);
          expect(biasScore).toBeLessThanOrEqual(1);
        }

        // All bias scores should be within valid range
        expect(biasScore).toBeGreaterThanOrEqual(-1);
        expect(biasScore).toBeLessThanOrEqual(1);
      });
    });
  });

  afterAll(() => {
    // Cleanup if needed
  });
});