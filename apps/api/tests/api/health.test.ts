import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/handlers/health';

// Mock all dependencies
vi.mock('@/utils/validation');
vi.mock('@/clients/GeminiClient');
vi.mock('@/clients/SearchClient');
vi.mock('@/utils/rate-limiting');

describe('Health Check API', () => {
  let mockEnvironmentValidator: any;
  let mockGeminiClient: any;
  let mockSearchClient: any;
  let mockRateLimiter: any;

  beforeEach(() => {
    // Mock EnvironmentValidator
    mockEnvironmentValidator = {
      validateEnvironment: vi.fn().mockReturnValue({
        isValid: true,
        errors: []
      }),
      getConfig: vi.fn().mockReturnValue({
        geminiApiKey: 'test-gemini-key',
        searchApiKey: 'test-search-key',
        searchEngineId: 'test-engine-id',
        nodeEnv: 'test',
        logLevel: 'INFO'
      })
    };

    // Mock GeminiClient
    mockGeminiClient = {
      healthCheck: vi.fn().mockResolvedValue({
        status: 'healthy',
        responseTime: 150
      })
    };

    // Mock SearchClient
    mockSearchClient = {
      healthCheck: vi.fn().mockResolvedValue({
        status: 'healthy',
        responseTime: 200
      })
    };

    // Mock RateLimiter
    mockRateLimiter = {
      getInstance: vi.fn().mockReturnValue({
        getQuotaStats: vi.fn().mockReturnValue({
          gemini: {
            requestsToday: 100,
            tokensToday: 50000
          },
          search: {
            requestsToday: 25,
            tokensToday: 0
          }
        }),
        isApproachingLimits: vi.fn().mockReturnValue({
          gemini: false,
          search: false
        })
      })
    };

    // Apply mocks
    vi.doMock('@/utils/validation', () => ({
      EnvironmentValidator: mockEnvironmentValidator
    }));

    vi.doMock('@/clients/GeminiClient', () => ({
      GeminiClient: vi.fn().mockImplementation(() => mockGeminiClient)
    }));

    vi.doMock('@/clients/SearchClient', () => ({
      SearchClient: vi.fn().mockImplementation(() => mockSearchClient)
    }));

    vi.doMock('@/utils/rate-limiting', () => ({
      RateLimiter: mockRateLimiter
    }));
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/health', () => {
    it('should return healthy status when all checks pass', async () => {
      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toMatchObject({
        status: 'healthy',
        timestamp: expect.any(String),
        version: expect.any(String),
        uptime: expect.any(Number),
        requestId: expect.any(String),
        checks: {
          environment: { status: 'pass' },
          geminiApi: {
            status: 'pass',
            responseTime: expect.any(Number)
          },
          searchApi: {
            status: 'pass',
            responseTime: expect.any(Number)
          },
          quotaLimits: {
            status: expect.stringMatching(/^(pass|warn|fail)$/),
            gemini: {
              dailyUsage: expect.any(Number),
              percentUsed: expect.any(Number)
            },
            search: {
              dailyUsage: expect.any(Number),
              percentUsed: expect.any(Number)
            }
          }
        },
        responseTime: expect.any(Number)
      });
    });

    it('should return degraded status when quota is approaching limits', async () => {
      mockRateLimiter.getInstance().isApproachingLimits.mockReturnValue({
        gemini: true,
        search: false
      });

      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('degraded');
      expect(data.checks.quotaLimits.status).toBe('warn');
    });

    it('should return unhealthy status when environment validation fails', async () => {
      mockEnvironmentValidator.validateEnvironment.mockReturnValue({
        isValid: false,
        errors: ['Missing API key']
      });

      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('unhealthy');
      expect(data.checks.environment.status).toBe('fail');
      expect(data.checks.environment.message).toContain('Missing API key');
    });

    it('should return unhealthy status when Gemini API is down', async () => {
      mockGeminiClient.healthCheck.mockResolvedValue({
        status: 'unhealthy',
        responseTime: 5000
      });

      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('unhealthy');
      expect(data.checks.geminiApi.status).toBe('fail');
    });

    it('should return unhealthy status when Search API is down', async () => {
      mockSearchClient.healthCheck.mockResolvedValue({
        status: 'unhealthy',
        responseTime: 10000
      });

      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('unhealthy');
      expect(data.checks.searchApi.status).toBe('fail');
    });

    it('should handle quota limits at critical levels', async () => {
      mockRateLimiter.getInstance().getQuotaStats.mockReturnValue({
        gemini: {
          requestsToday: 49000, // 98% of 50000 limit
          tokensToday: 48000000
        },
        search: {
          requestsToday: 98, // 98% of 100 limit
          tokensToday: 0
        }
      });

      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.checks.quotaLimits.status).toBe('fail');
    });

    it('should handle API client errors gracefully', async () => {
      mockGeminiClient.healthCheck.mockRejectedValue(new Error('Connection failed'));

      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('unhealthy');
      expect(data.checks.geminiApi.status).toBe('fail');
      expect(data.checks.geminiApi.message).toContain('connectivity check failed');
    });

    it('should include performance metrics in response', async () => {
      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const startTime = Date.now();
      const response = await GET(request);
      const endTime = Date.now();
      const data = await response.json();

      expect(data.responseTime).toBeGreaterThan(0);
      expect(data.responseTime).toBeLessThanOrEqual(endTime - startTime + 10); // Allow small margin
      expect(data.uptime).toBeGreaterThan(0);
      expect(data.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/); // ISO format
    });

    it('should generate unique request IDs', async () => {
      const request1 = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });
      const request2 = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response1 = await GET(request1);
      const response2 = await GET(request2);

      const data1 = await response1.json();
      const data2 = await response2.json();

      expect(data1.requestId).toBeDefined();
      expect(data2.requestId).toBeDefined();
      expect(data1.requestId).not.toBe(data2.requestId);
    });
  });

  describe('Error Handling', () => {
    it('should handle unexpected errors in health check', async () => {
      mockEnvironmentValidator.validateEnvironment.mockImplementation(() => {
        throw new Error('Unexpected validation error');
      });

      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBeGreaterThanOrEqual(500);
      expect(data.status).toBe('unhealthy');
      expect(data.error).toBeDefined();
    });

    it('should handle timeout scenarios', async () => {
      // Mock a very slow API response
      mockGeminiClient.healthCheck.mockImplementation(() =>
        new Promise(resolve => setTimeout(() => resolve({
          status: 'healthy',
          responseTime: 30000
        }), 100))
      );

      const request = new NextRequest('http://localhost:3000/api/health', {
        method: 'GET'
      });

      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.checks.geminiApi.responseTime).toBeGreaterThan(0);
    });
  });
});