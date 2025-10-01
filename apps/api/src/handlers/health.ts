/**
 * Health check endpoint for TruthTab API
 * Verifies API connectivity and system health
 */

import { NextRequest, NextResponse } from 'next/server';
import { Logger, RequestTracker, PerformanceTracker } from '@/utils/logging';
import { EnvironmentValidator } from '@/utils/validation';
import { ErrorHandler, TruthTabError } from '@/utils/errors';
import { RateLimiter } from '@/utils/rate-limiting';
import { GeminiClient } from '@/clients/GeminiClient';
import { SearchClient } from '@/clients/SearchClient';

export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  uptime: number;
  requestId: string;
  checks: {
    environment: {
      status: 'pass' | 'fail';
      message?: string;
    };
    geminiApi: {
      status: 'pass' | 'fail';
      responseTime?: number;
      message?: string;
    };
    searchApi: {
      status: 'pass' | 'fail';
      responseTime?: number;
      message?: string;
    };
    quotaLimits: {
      status: 'pass' | 'warn' | 'fail';
      gemini: {
        dailyUsage: number;
        percentUsed: number;
      };
      search: {
        dailyUsage: number;
        percentUsed: number;
      };
    };
  };
  responseTime: number;
}

const logger = new Logger('HealthHandler');
const startTime = Date.now();

/**
 * GET /api/health
 * System health check endpoint
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestId = RequestTracker.generateRequestId();
  const tracker = new PerformanceTracker(logger, 'healthCheck', { requestId });

  logger.requestStart('GET', '/api/health', { requestId });

  try {
    const healthResponse = await performHealthCheck(requestId);
    const duration = tracker.end();

    logger.requestEnd('GET', '/api/health', 200, duration, {
      requestId,
      overallStatus: healthResponse.status
    });

    return NextResponse.json(healthResponse, { status: 200 });

  } catch (error) {
    const truthTabError = ErrorHandler.handleUnknownError(error, requestId);
    const duration = tracker.end();

    logger.requestEnd('GET', '/api/health', truthTabError.statusCode, duration, {
      requestId,
      error: truthTabError.code
    });

    const errorResponse = {
      status: 'unhealthy' as const,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      uptime: Date.now() - startTime,
      requestId,
      error: {
        code: truthTabError.code,
        message: ErrorHandler.getUserFriendlyMessage(truthTabError)
      },
      responseTime: duration
    };

    return NextResponse.json(errorResponse, { status: truthTabError.statusCode });
  }
}

/**
 * Perform comprehensive health check
 */
async function performHealthCheck(requestId: string): Promise<HealthCheckResponse> {
  const checks = {
    environment: await checkEnvironment(),
    geminiApi: await checkGeminiApi(),
    searchApi: await checkSearchApi(),
    quotaLimits: await checkQuotaLimits()
  };

  // Determine overall status
  let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';

  // Check for any failures
  const hasFailures = Object.values(checks).some(check =>
    check.status === 'fail' || (check as any).status === 'fail'
  );

  if (hasFailures) {
    overallStatus = 'unhealthy';
  } else {
    // Check for warnings
    const hasWarnings = checks.quotaLimits.status === 'warn';
    if (hasWarnings) {
      overallStatus = 'degraded';
    }
  }

  return {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    uptime: Date.now() - startTime,
    requestId,
    checks,
    responseTime: 0 // Will be set by caller
  };
}

/**
 * Check environment configuration
 */
async function checkEnvironment(): Promise<HealthCheckResponse['checks']['environment']> {
  try {
    const validation = EnvironmentValidator.validateEnvironment();

    if (validation.isValid) {
      return { status: 'pass' };
    } else {
      return {
        status: 'fail',
        message: `Environment validation failed: ${validation.errors.join(', ')}`
      };
    }
  } catch (error) {
    return {
      status: 'fail',
      message: error instanceof Error ? error.message : 'Environment check failed'
    };
  }
}

/**
 * Check Gemini API connectivity
 */
async function checkGeminiApi(): Promise<HealthCheckResponse['checks']['geminiApi']> {
  try {
    const config = EnvironmentValidator.getConfig();
    const geminiClient = new GeminiClient(config.geminiApiKey);

    const result = await geminiClient.healthCheck();

    if (result.status === 'healthy') {
      return {
        status: 'pass',
        responseTime: result.responseTime
      };
    } else {
      return {
        status: 'fail',
        responseTime: result.responseTime,
        message: 'Gemini API health check failed'
      };
    }
  } catch (error) {
    logger.warn('Gemini API health check failed', {
      error: error instanceof Error ? error.message : String(error)
    });

    return {
      status: 'fail',
      message: 'Gemini API connectivity check failed'
    };
  }
}

/**
 * Check Search API connectivity
 */
async function checkSearchApi(): Promise<HealthCheckResponse['checks']['searchApi']> {
  try {
    const config = EnvironmentValidator.getConfig();
    const searchClient = new SearchClient(config.searchApiKey, config.searchEngineId);

    const result = await searchClient.healthCheck();

    if (result.status === 'healthy') {
      return {
        status: 'pass',
        responseTime: result.responseTime
      };
    } else {
      return {
        status: 'fail',
        responseTime: result.responseTime,
        message: 'Search API health check failed'
      };
    }
  } catch (error) {
    logger.warn('Search API health check failed', {
      error: error instanceof Error ? error.message : String(error)
    });

    return {
      status: 'fail',
      message: 'Search API connectivity check failed'
    };
  }
}

/**
 * Check quota usage and limits
 */
async function checkQuotaLimits(): Promise<HealthCheckResponse['checks']['quotaLimits']> {
  try {
    const rateLimiter = RateLimiter.getInstance();
    const stats = rateLimiter.getQuotaStats();
    const approaching = rateLimiter.isApproachingLimits();

    // Calculate usage percentages (using conservative daily limits)
    const geminiDailyLimit = 50000; // Conservative estimate
    const searchDailyLimit = 100; // Free tier limit

    const geminiUsage = {
      dailyUsage: stats.gemini.requestsToday,
      percentUsed: Math.round((stats.gemini.requestsToday / geminiDailyLimit) * 100)
    };

    const searchUsage = {
      dailyUsage: stats.search.requestsToday,
      percentUsed: Math.round((stats.search.requestsToday / searchDailyLimit) * 100)
    };

    // Determine status based on usage
    let status: 'pass' | 'warn' | 'fail' = 'pass';

    if (searchUsage.percentUsed >= 95 || geminiUsage.percentUsed >= 95) {
      status = 'fail';
    } else if (approaching.gemini || approaching.search) {
      status = 'warn';
    }

    return {
      status,
      gemini: geminiUsage,
      search: searchUsage
    };
  } catch (error) {
    logger.warn('Quota limits check failed', {
      error: error instanceof Error ? error.message : String(error)
    });

    return {
      status: 'fail',
      gemini: { dailyUsage: -1, percentUsed: -1 },
      search: { dailyUsage: -1, percentUsed: -1 }
    };
  }
}

/**
 * OPTIONS /api/health
 * Handle CORS preflight for health check endpoint
 */
export async function OPTIONS(request: NextRequest): Promise<NextResponse> {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  });
}